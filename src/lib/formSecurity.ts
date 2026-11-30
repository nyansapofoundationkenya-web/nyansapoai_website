// lib/formSecurity.ts
import { NextRequest, NextResponse } from 'next/server'

/**
 * Kill switch. Forms stay OFF unless CONTACT_FORMS_ENABLED=true is set in env.
 * Use at the very top of every form endpoint:
 *   const blocked = formsDisabledResponse(); if (blocked) return blocked
 */
export function formsDisabledResponse(): NextResponse | null {
  if (process.env.CONTACT_FORMS_ENABLED !== 'true') {
    return NextResponse.json(
      { error: 'This form is temporarily unavailable.' },
      { status: 503 }
    )
  }
  return null
}

/** Escape user text before putting it into HTML emails. */
export function escapeHtml(value: unknown = ''): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Remove line breaks so values are safe in subjects and headers. */
export function oneLine(value: unknown = ''): string {
  return String(value).replace(/[\r\n]+/g, ' ').trim()
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')
  return (
    (forwarded ? forwarded.split(',')[0].trim() : request.headers.get('x-real-ip')) ||
    'unknown'
  )
}

/**
 * Simple in-memory rate limiter.
 * NOTE: on serverless hosts (Vercel, Netlify) memory is not shared between
 * instances, so this only slows bots down. For real protection swap this for
 * Upstash Ratelimit (@upstash/ratelimit) or the host's firewall rules.
 */
const hits = new Map<string, number[]>()

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  const previous: number[] = hits.get(key) || []
  const recent = previous.filter((t: number) => now - t < windowMs)

  if (recent.length >= limit) {
    hits.set(key, recent)
    return false
  }
  recent.push(now)
  hits.set(key, recent)

  // Keep the map from growing forever
  if (hits.size > 5000) {
    hits.forEach((times: number[], k: string) => {
      if (!times.some((t: number) => now - t < windowMs)) hits.delete(k)
    })
  }
  return true
}

/** Verify a Cloudflare Turnstile token on the server. */
export async function verifyTurnstile(token: unknown, ip: string): Promise<boolean> {
  if (typeof token !== 'string' || !token || !process.env.TURNSTILE_SECRET) return false
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({
        secret: process.env.TURNSTILE_SECRET,
        response: token,
        remoteip: ip,
      }),
    })
    const data = await res.json()
    return data.success === true
  } catch {
    return false
  }
}