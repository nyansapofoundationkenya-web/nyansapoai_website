// app/api/form-token/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { checkBotId } from 'botid/server'
import {
  formsDisabledResponse,
  getClientIp,
  issueFormToken,
  rateLimit,
  HOUR,
} from '@/lib/formSecurity'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const blocked = formsDisabledResponse()
  if (blocked) return blocked

  const { isBot } = await checkBotId()
  if (isBot) return NextResponse.json({ error: 'Access denied.' }, { status: 403 })

  const ip = getClientIp(request)
  if (!rateLimit(`formtoken:ip:${ip}`, 30, HOUR)) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 })
  }

  try {
    return NextResponse.json({ token: issueFormToken() }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('form-token error:', error instanceof Error ? error.message : String(error))
    return NextResponse.json({ error: 'Unavailable.' }, { status: 500 })
  }
}