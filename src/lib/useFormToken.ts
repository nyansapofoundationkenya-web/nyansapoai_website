// lib/useFormToken.ts
"use client"

import { useCallback, useEffect, useRef } from "react"

/**
 * Fetches a signed one-time token when the form mounts.
 * Send getFormToken() as `formToken` in the POST body,
 * then call refreshFormToken() after every submit attempt (each token works once).
 */
export function useFormToken() {
  const tokenRef = useRef("")

  const refreshFormToken = useCallback(async () => {
    try {
      const res = await fetch("/api/form-token", { cache: "no-store" })
      const data = await res.json().catch(() => ({}))
      tokenRef.current = typeof data.token === "string" ? data.token : ""
    } catch {
      tokenRef.current = ""
    }
  }, [])

  useEffect(() => {
    refreshFormToken()
  }, [refreshFormToken])

  const getFormToken = useCallback(() => tokenRef.current, [])

  return { getFormToken, refreshFormToken }
}