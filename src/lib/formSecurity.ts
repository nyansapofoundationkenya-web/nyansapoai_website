// lib/formSecurity.ts 
import { NextRequest, NextResponse } from 'next/server'
import { createHmac, randomBytes, timingSafeEqual } from 'crypto'
import { checkBotId } from 'botid/server'

export const HOUR = 60 * 60 * 1000
export const DAY = 24 * HOUR

/* ───────────────────────── Kill switch ───────────────────────── */

export function formsDisabledResponse(): NextResponse | null {
  if (process.env.CONTACT_FORMS_ENABLED !== 'true') {
    return NextResponse.json({ error: 'This form is temporarily unavailable.' }, { status: 503 })
  }
  return null
}

/* ───────────────────────── Text helpers ───────────────────────── */

export function escapeHtml(value: unknown = ''): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function oneLine(value: unknown = ''): string {
  return String(value).replace(/[\r\n]+/g, ' ').trim()
}

/* ───────────────────────── Client IP ───────────────────────── */

// Prefer headers the platform sets itself. For x-forwarded-for use the LAST entry
// (added by the closest proxy); the first entry is client-controlled.
export function getClientIp(request: NextRequest): string {
  const cf = request.headers.get('cf-connecting-ip')
  if (cf) return cf.trim()
  const real = request.headers.get('x-real-ip')
  if (real) return real.trim()
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',').pop()!.trim()
  return 'unknown'
}

/* ───────────────────────── Soft in-memory rate limiter ─────────────────────────
 * Memory is NOT shared between serverless instances and resets on cold starts, so this
 * only slows bots down. The real limit is the Vercel Firewall rate-limit rule (see notes).
 */

type Entry = { times: number[]; windowMs: number }
const hits = new Map<string, Entry>()

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  const recent = (hits.get(key)?.times || []).filter((t) => now - t < windowMs)

  if (recent.length >= limit) {
    hits.set(key, { times: recent, windowMs })
    return false
  }
  recent.push(now)
  hits.set(key, { times: recent, windowMs })

  // Keep the map from growing forever. Each entry is judged by its OWN window.
  if (hits.size > 5000) {
    hits.forEach((e, k) => {
      if (!e.times.some((t) => now - t < e.windowMs)) hits.delete(k)
    })
  }
  return true
}

/* ───────────────────────── Signed form token (stateless) ─────────────────────────
 * Issued when the page loads. Must be at least 3 s old and at most 2 h old.
 * Not one-time-use without a database, which is fine: each submit also needs a fresh
 * single-use Turnstile token.
 */

const TOKEN_MIN_AGE_MS = 3_000
const TOKEN_MAX_AGE_MS = 2 * HOUR

function sign(payload: string): string {
  const secret = process.env.FORM_TOKEN_SECRET
  if (!secret) throw new Error('FORM_TOKEN_SECRET is not configured')
  return createHmac('sha256', secret).update(payload).digest('hex')
}

export function issueFormToken(): string {
  const payload = `${Date.now()}.${randomBytes(8).toString('hex')}`
  return `${payload}.${sign(payload)}`
}

export function verifyFormToken(token: unknown): boolean {
  try {
    if (typeof token !== 'string' || token.length > 200) return false
    const parts = token.split('.')
    if (parts.length !== 3) return false
    const [ts, nonce, sig] = parts

    // new Uint8Array(...) copies into a plain Uint8Array, which satisfies newer TS/@types/node
    const a = new Uint8Array(Buffer.from(sig))
    const b = new Uint8Array(Buffer.from(sign(`${ts}.${nonce}`)))
    if (a.length !== b.length || !timingSafeEqual(a, b)) return false

    const age = Date.now() - Number(ts)
    return age >= TOKEN_MIN_AGE_MS && age <= TOKEN_MAX_AGE_MS
  } catch (error) {
    console.error('verifyFormToken error:', error instanceof Error ? error.message : String(error))
    return false
  }
}

/* ───────────────────────── Turnstile (strict) ─────────────────────────
 * Requires TURNSTILE_HOSTNAMES, e.g. "nyansapoai.app,www.nyansapoai.app"
 * (add "localhost" in development). Fails closed if it is missing.
 */

export async function verifyTurnstile(
  token: unknown,
  ip: string,
  expectedAction: string
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET
  const hostnames = (process.env.TURNSTILE_HOSTNAMES || '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean)

  if (typeof token !== 'string' || !token || token.length > 2048 || !secret || hostnames.length === 0) {
    return false
  }

  try {
    const params = new URLSearchParams({ secret, response: token })
    if (ip !== 'unknown') params.set('remoteip', ip)

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: params,
      signal: AbortSignal.timeout(5000),
    })
    const data = await res.json()

    return (
      data.success === true &&
      hostnames.includes(String(data.hostname || '').toLowerCase()) &&
      data.action === expectedAction
    )
  } catch {
    return false
  }
}

/* ───────────────────────── Content filters ───────────────────────── */

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', '10minutemail.com',
  'tempmail.com', 'temp-mail.org', 'yopmail.com', 'trashmail.com', 'sharklasers.com',
  'getnada.com', 'throwawaymail.com', 'maildrop.cc', 'dispostable.com', 'fakeinbox.com',
])

export function isDisposableEmail(email: string): boolean {
  const domain = email.split('@')[1]?.toLowerCase()
  return !!domain && DISPOSABLE_DOMAINS.has(domain)
}

const SPAM_PHRASES =
  /\b(seo services?|backlinks?|casino|viagra|cialis|forex|bitcoin|crypto(currency)?|loan offer|guest post|telegram|whatsapp me|click here)\b/i

// Catches http(s):// links, www., bare "domain.tld/path", and redirect/shortener
// domains such as share.google (Google-hosted, so they pass reputation filters).
const LINK_PATTERN =
  /https?:\/\/|www\.|\b(?:share\.google|goo\.gl|bit\.ly|tinyurl\.com|cutt\.ly|rb\.gy|is\.gd|t\.co)\b|\b[a-z0-9-]+\.[a-z]{2,}\/\S/gi

function countLinks(text: string): number {
  return (text.match(LINK_PATTERN) || []).length
}

export function hasLink(text: string): boolean {
  return countLinks(text) > 0
}

/**
 * Returns true if the submission looks like spam.
 * Neither `strictFields` (names, company) nor `freeText` (message, needs) may contain a link.
 */
export function looksLikeSpam(strictFields: string[], freeText: string[] = []): boolean {
  const all = [...strictFields, ...freeText].join('\n')
  if (countLinks(all) > 0) return true
  if (SPAM_PHRASES.test(all)) return true
  if (/(.)\1{9,}/.test(all)) return true // aaaaaaaaaa
  return false
}

/* ───────────────────────── One guard for every form route ───────────────────────── */

type Guard =
  | { ok: true; ip: string; body: Record<string, unknown> }
  | { ok: false; response: NextResponse }

const fail = (error: string, status: number): Guard => ({
  ok: false,
  response: NextResponse.json({ error }, { status }),
})

/**
 * Runs: kill switch → BotID → IP limit → body parse → honeypot → form token → Turnstile.
 * `route` names the rate-limit bucket, `action` must match the widget's action.
 */
export async function guardForm(
  request: NextRequest,
  route: string,
  action: string
): Promise<Guard> {
  const blocked = formsDisabledResponse()
  if (blocked) return { ok: false, response: blocked }

  // Vercel BotID: rejects automated clients before any other work is done
  const { isBot } = await checkBotId()
  if (isBot) return fail('Access denied.', 403)

  const ip = getClientIp(request)

  if (!rateLimit(`${route}:ip:${ip}`, 3, HOUR)) {
    return fail('Too many requests. Try again later.', 429)
  }

  let body: Record<string, unknown>
  try {
    const raw = await request.text()
    if (raw.length > 20_000) return fail('Request too large.', 413)
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('bad body')
    body = parsed as Record<string, unknown>
  } catch {
    return fail('Please check your details and try again.', 400)
  }

  // Honeypot: pretend it worked so the bot does not adapt
  if (body.website) {
    return { ok: false, response: NextResponse.json({ success: true }, { status: 200 }) }
  }

  if (!verifyFormToken(body.formToken)) {
    return fail('Verification failed. Please refresh the page and try again.', 400)
  }

  if (!(await verifyTurnstile(body.turnstileToken, ip, action))) {
    return fail('Verification failed. Please try again.', 400)
  }

  return { ok: true, ip, body }
}