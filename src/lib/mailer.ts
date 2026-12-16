// lib/mailer.ts
import nodemailer from 'nodemailer'

export type TeamMail = {
  subject: string
  text: string
  html: string
  replyTo?: string
}

// Created once and reused
let transporter: nodemailer.Transporter | null = null
function getTransporter() {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error('SMTP credentials are not configured')
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  }
  return transporter
}

/** Sends an email to your own team inbox. Never sends to visitors. */
export async function sendTeamEmail(mail: TeamMail) {
  await getTransporter().sendMail({
    from: `"Nyansapo AI" <${process.env.SMTP_USER}>`,
    to: process.env.SMTP_USER,
    replyTo: mail.replyTo,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
  })
}