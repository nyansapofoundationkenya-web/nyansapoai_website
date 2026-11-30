// app/api/contact/route.ts
import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'
import { z } from 'zod'
import {
  formsDisabledResponse,
  escapeHtml,
  oneLine,
  getClientIp,
  rateLimit,
  verifyTurnstile,
} from '@/lib/formSecurity'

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
  website: z.string().optional().default(''), 
  turnstileToken: z.string().min(1),
})

// Created once and reused
let transporter: nodemailer.Transporter | null = null
function getTransporter() {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error('SMTP credentials are not configured')
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    })
  }
  return transporter
}

export async function POST(request: NextRequest) {
  // 1. Kill switch
  const blocked = formsDisabledResponse()
  if (blocked) return blocked

  try {
    const ip = getClientIp(request)

    // 2. Rate limit per IP: 3 submissions per hour
    if (!rateLimit(`contact:ip:${ip}`, 3, 60 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many requests. Try again later.' }, { status: 429 })
    }

    const body = await request.json()

    // 3. Honeypot: bots fill the hidden field, people never see it.
    //    Pretend it worked so the bot does not adapt.
    if (body?.website) {
      return NextResponse.json({ success: true }, { status: 200 })
    }

    // 4. Human check
    const human = await verifyTurnstile(body?.turnstileToken, ip)
    if (!human) {
      return NextResponse.json({ error: 'Verification failed. Please try again.' }, { status: 400 })
    }

    // 5. Validate
    const parsed = contactFormSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Please check your details and try again.' }, { status: 400 })
    }
    const { firstName, lastName, email, companyName, companyUrl, message } = parsed.data

    // 6. Limit per email address: 2 per day
    if (!rateLimit(`contact:email:${email.toLowerCase()}`, 2, 24 * 60 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many requests. Try again later.' }, { status: 429 })
    }

    const fullName = `${firstName} ${lastName}`
    const mailer = getTransporter()

    // 7. Email to your team (the only email sent by default)
    await mailer.sendMail({
      from: `"Nyansapo AI" <${process.env.SMTP_USER}>`,
      to: process.env.SMTP_USER,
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
    })

    // 8. Confirmation email to the visitor is OFF by default because it can be
    //    abused to email strangers. Turn on with SEND_CONFIRMATION_EMAILS=true.
    //    Even then: one per address per day, and the visitor's message is never echoed.
    if (
      process.env.SEND_CONFIRMATION_EMAILS === 'true' &&
      rateLimit(`contact:confirm:${email.toLowerCase()}`, 1, 24 * 60 * 60 * 1000)
    ) {
      await mailer.sendMail({
        from: `"Nyansapo AI" <${process.env.SMTP_USER}>`,
        to: email,
        subject: 'Thank You for Contacting Nyansapo AI',
        text: `Dear ${firstName},

Thank you for reaching out to Nyansapo AI. We received your message and a team member will get back to you within 24-48 hours.

If you did not submit this request, you can ignore this email.

Best regards,
The Nyansapo AI Team

Nyansapo Foundation Kenya
Contact: info@nyansapoaiapp.com`,
        html: `
<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
  <h2 style="color:#1f2937;">Thank you for reaching out!</h2>
  <p>Dear <strong>${escapeHtml(firstName)}</strong>,</p>
  <p>We received your message and a team member will get back to you within <strong>24-48 hours</strong>.</p>
  <p style="color:#6b7280;font-size:13px;">If you did not submit this request, you can ignore this email.</p>
  <p>Best regards,<br><strong>The Nyansapo AI Team</strong></p>
  <hr style="border:none;border-top:1px solid #e5e7eb;margin:30px 0;">
  <p style="font-size:12px;color:#6b7280;">Nyansapo Foundation Kenya<br>
  <a href="mailto:info@nyansapoaiapp.com" style="color:#2563eb;">info@nyansapoaiapp.com</a></p>
</div>`,
      })
    }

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
