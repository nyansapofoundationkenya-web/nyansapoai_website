// app/api/contact/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import {
  escapeHtml,
  oneLine,
  guardForm,
  rateLimit,
  isDisposableEmail,
  looksLikeSpam,
  hasLink,
  DAY,
} from '@/lib/formSecurity'
import { sendTeamEmail } from '@/lib/mailer'

// Only allow http(s) links. Plain .url() also accepts schemes like javascript:
const safeUrl = z
  .string()
  .trim()
  .max(200)
  .url()
  .refine((u) => /^https?:\/\//i.test(u), 'URL must start with http:// or https://')

const contactFormSchema = z.object({
  firstName: z.string().trim().min(2).max(50),
  lastName: z.string().trim().min(2).max(50),
  email: z.string().trim().email().max(100),
  companyName: z.string().trim().min(2).max(100),
  companyUrl: safeUrl.or(z.literal('')).optional().default(''),
  message: z.string().trim().max(1000).optional().default(''),
})

export async function POST(request: NextRequest) {
  try {
    // 1-6. Kill switch, IP limit, honeypot, form token, Turnstile (hostname + action)
    const guard = await guardForm(request, 'contact', 'contact')
    if (!guard.ok) return guard.response

    // 7. Validate
    const parsed = contactFormSchema.safeParse(guard.body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Please check your details and try again.' }, { status: 400 })
    }
    const { firstName, lastName, email, companyName, companyUrl, message } = parsed.data

    // 7b. No links in the message. Real visitors can use the website field, and
    //     phishing lures need a link to work. Visible error so honest people are not lost.
    if (hasLink(message)) {
      return NextResponse.json(
        {
          error:
            'Please remove links from your message. You can add your website in the Organization Website field.',
        },
        { status: 400 }
      )
    }

    // 8. Limit per email address: 2 per day
    if (!rateLimit(`contact:email:${email.toLowerCase()}`, 2, DAY)) {
      return NextResponse.json({ error: 'Too many requests. Try again later.' }, { status: 429 })
    }

    // 9. Content filters: silently pretend it worked so bots do not adapt
    if (
      isDisposableEmail(email) ||
      looksLikeSpam([firstName, lastName, companyName], [message])
    ) {
      return NextResponse.json({ success: true }, { status: 200 })
    }

    const fullName = `${firstName} ${lastName}`

    // 10. Email to your team
    await sendTeamEmail(
      {
        replyTo: email,
        subject: `New Contact: ${oneLine(fullName)} from ${oneLine(companyName)}`,
        text: [
          'New Contact Form Submission',
          '',
          `Name: ${fullName}`,
          `Email: ${email}`,
          `Company: ${companyName}`,
          companyUrl ? `Company URL: ${companyUrl}` : '',
          '',
          'Message:',
          message || 'No message provided',
          '',
          '---',
          'Submitted through Nyansapo AI Contact Form',
        ]
          .filter((line, i, arr) => !(line === '' && arr[i - 1] === ''))
          .join('\n'),
        html: `
<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
  <h2 style="color:#2563eb;">New Contact Form Submission</h2>
  <p><strong>Name:</strong> ${escapeHtml(fullName)}</p>
  <p><strong>Email:</strong> <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></p>
  <p><strong>Company:</strong> ${escapeHtml(companyName)}</p>
  ${companyUrl ? `<p><strong>Company URL:</strong> <a href="${escapeHtml(companyUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(companyUrl)}</a></p>` : ''}
  <h3 style="color:#4b5563;">Message:</h3>
  <p style="background-color:#f3f4f6;padding:15px;border-radius:6px;white-space:pre-wrap;">${escapeHtml(message || 'No message provided')}</p>
  <hr style="border:1px solid #e5e7eb;margin:20px 0;">
  <p style="color:#6b7280;font-size:12px;">Submitted through Nyansapo AI Contact Form</p>
</div>`,
      }
    )

    // Visitor confirmation emails are removed on purpose: they let anyone make your
    // Gmail send mail to strangers. The success screen on the page confirms receipt.
    return NextResponse.json(
      { success: true, message: 'Contact form submitted successfully.' },
      { status: 200 }
    )
  } catch (error: unknown) {
    // Log only the message. Never log the form body or full error objects.
    console.error('Contact form error:', error instanceof Error ? error.message : String(error))
    return NextResponse.json({ error: 'Failed to submit contact form.' }, { status: 500 })
  }
}