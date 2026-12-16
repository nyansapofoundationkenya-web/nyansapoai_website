// app/api/getstarted/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import {
  escapeHtml,
  oneLine,
  guardForm,
  rateLimit,
  isDisposableEmail,
  looksLikeSpam,
  DAY,
} from '@/lib/formSecurity'
import { sendTeamEmail } from '@/lib/mailer'

// ─── Brand tokens ─────────────────────────────────────────────────────────────
const BRAND = {
  dark: '#182c49',
  blue: '#5aa2ce',
  yellow: '#f7cc1c',
  surface: '#fafaf5',
  surfaceMuted: '#f1f5f9',
  textMuted: '#4a5568',
  border: '#e2e8f0',
}

const ENTITY_TYPE_LABELS: Record<string, string> = {
  'School Network': 'School / School Network',
  NGO: 'NGO / Education Program',
  Government: 'Government',
  Parent: 'Parent / Caregiver',
  Other: 'Other',
}

// Allowed option values. These must match the lists in the request-demo form.
const COUNTRIES = ['Kenya', 'Ghana', 'Nigeria', 'South Africa', 'Other'] as const
const NEEDS = [
  'Early identification',
  'Assessments',
  'Tracking',
  'Home learning',
  'Monitoring',
  'Falling behind',
] as const
const SOLUTIONS = ['NAO', 'Hekima', 'Not sure'] as const

// Nothing free-form can reach the outgoing email except the name, phone and email.
const demoRequestSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  country: z.enum(COUNTRIES),
  email: z.string().trim().email('Invalid email address').max(100),
  phone: z
    .string()
    .trim()
    .min(5, 'Phone number must be at least 5 characters')
    .max(25)
    .regex(/^[+\d\s()\-.]+$/, 'Invalid phone number'),
  entityType: z.enum(Object.keys(ENTITY_TYPE_LABELS) as [string, ...string[]]),
  needs: z.array(z.enum(NEEDS)).min(1).max(NEEDS.length),
  solutions: z.array(z.enum(SOLUTIONS)).min(1).max(SOLUTIONS.length),
  consent: z.literal(true, {
    errorMap: () => ({ message: 'Consent is required to submit this request' }),
  }),
})

function row(label: string, value: string) {
  // `value` must already be escaped or trusted HTML
  return `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid ${BRAND.border};font-family:Arial,sans-serif;font-size:13px;color:${BRAND.textMuted};width:180px;vertical-align:top;">${escapeHtml(label)}</td>
      <td style="padding:10px 0;border-bottom:1px solid ${BRAND.border};font-family:Arial,sans-serif;font-size:14px;color:${BRAND.dark};font-weight:600;vertical-align:top;">${value}</td>
    </tr>`
}

function sectionTitle(label: string) {
  return `
    <tr>
      <td colspan="2" style="padding:28px 0 8px 0;font-family:Arial,sans-serif;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${BRAND.blue};">
        ${escapeHtml(label)}
      </td>
    </tr>`
}

export async function POST(request: NextRequest) {
  try {
    // 1-6. Kill switch, IP limit, honeypot, form token, Turnstile (hostname + action)
    const guard = await guardForm(request, 'getstarted', 'getstarted')
    if (!guard.ok) return guard.response

    // 7. Validate
    const parsed = demoRequestSchema.safeParse(guard.body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Please check your details and try again.' }, { status: 400 })
    }
    const data = parsed.data

    // 8. Limit per email address: 2 per day
    if (!rateLimit(`getstarted:email:${data.email.toLowerCase()}`, 2, DAY)) {
      return NextResponse.json({ error: 'Too many requests. Try again later.' }, { status: 429 })
    }

    // 9. Content filters: silently pretend it worked so bots do not adapt
    if (
      isDisposableEmail(data.email) ||
      looksLikeSpam([data.name, data.country, ...data.needs, ...data.solutions])
    ) {
      return NextResponse.json({ success: true }, { status: 200 })
    }

    const entityTypeDisplay = ENTITY_TYPE_LABELS[data.entityType] || data.entityType
    const safeName = oneLine(data.name)

    const text = `
New Demo Request Received!

Contact Information:
--------------------
Full Name: ${safeName}
Country: ${data.country}
Email: ${data.email}
Phone: ${data.phone}
Best Described As: ${entityTypeDisplay}

Needs & Solutions:
------------------
Needs: ${data.needs.join(', ')}
Interested Solutions: ${data.solutions.join(', ')}

---
This request was submitted through the Nyansapo AI demo request form.
`

    const html = `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background-color:${BRAND.surface};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${BRAND.surface};padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid ${BRAND.border};max-width:600px;width:100%;">
          <tr>
            <td style="background-color:${BRAND.dark};padding:24px 32px;">
              <span style="font-family:Arial,sans-serif;font-size:20px;font-weight:800;color:#ffffff;letter-spacing:-0.02em;">Nyansapo AI</span>
              <span style="font-family:Arial,sans-serif;font-size:12px;color:${BRAND.yellow};float:right;line-height:28px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;">New Demo Request</span>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 4px 0;font-family:Arial,sans-serif;font-size:20px;color:${BRAND.dark};">${escapeHtml(safeName)}</h1>
              <p style="margin:0 0 16px 0;font-family:Arial,sans-serif;font-size:14px;color:${BRAND.textMuted};">${escapeHtml(entityTypeDisplay)} · ${escapeHtml(data.country)}</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                ${sectionTitle('Contact')}
                ${row('Email', `<a href="mailto:${escapeHtml(data.email)}" style="color:${BRAND.blue};text-decoration:none;">${escapeHtml(data.email)}</a>`)}
                ${row('Phone', `<a href="tel:${escapeHtml(data.phone)}" style="color:${BRAND.blue};text-decoration:none;">${escapeHtml(data.phone)}</a>`)}
                ${row('Country', escapeHtml(data.country))}
                ${sectionTitle('Needs & Solutions')}
                ${row('Needs', escapeHtml(data.needs.join(', ')))}
                ${row('Interested in', escapeHtml(data.solutions.join(', ')))}
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px;background-color:${BRAND.surfaceMuted};">
              <p style="margin:0;font-family:Arial,sans-serif;font-size:11px;color:${BRAND.textMuted};">
                Submitted through the Nyansapo AI demo request form.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`

    // 10. Email to your team
    await sendTeamEmail({
      replyTo: data.email,
      subject: `New Demo Request: ${safeName} (${entityTypeDisplay})`,
      text,
      html,
    })

    // The visitor confirmation email is removed on purpose (it lets anyone make your
    // Gmail send mail to strangers). Show the booking link on the success screen of the
    // form instead: https://calendar.app.google/Zk4SJDj6XtUtRS4H8
    return NextResponse.json(
      { success: true, message: 'Demo request submitted successfully.' },
      { status: 200 }
    )
  } catch (error: unknown) {
    // Log only a flat message. Nodemailer errors carry raw socket objects that
    // can crash util.inspect, and the form body contains personal data.
    console.error('Demo request error:', error instanceof Error ? error.message : String(error))
    return NextResponse.json({ error: 'Failed to submit demo request.' }, { status: 500 })
  }
}

// No GET handler on purpose: Next.js returns 405 automatically.