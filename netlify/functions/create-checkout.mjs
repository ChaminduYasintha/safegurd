import crypto from 'node:crypto'
import { calculateBookingPricing } from '../../server/pricing.mjs'

function json(statusCode, body) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify(body),
  }
}

function parseEventBody(event) {
  if (!event?.body) return {}
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body, 'base64').toString('utf8')
    : event.body
  return raw ? JSON.parse(raw) : {}
}

export const handler = async event => {
  if (event.httpMethod !== 'POST') {
    return json(405, { ok: false, error: 'Method not allowed' })
  }

  const secretKey = String(process.env.PAYMENTS_LK_SECRET_KEY || '').trim()
  if (!secretKey) {
    return json(500, { ok: false, error: 'PAYMENTS_LK_SECRET_KEY is not configured on Netlify.' })
  }

  let payload
  try {
    payload = parseEventBody(event)
  } catch {
    return json(400, { ok: false, error: 'Invalid JSON request body.' })
  }

  const pricing = calculateBookingPricing(payload)
  if (pricing.isInspection || !pricing.amountLkr || pricing.amountLkr <= 0) {
    return json(400, { ok: false, error: 'Selected package does not support online checkout.' })
  }

  const ymd = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase()
  const reference = `SG-${ymd}-${rand}`

  const rawOrigin = String(payload.origin || '').trim()
  const fallbackHost = event.headers?.host ? `https://${event.headers.host}` : 'https://localhost'
  const origin = /^https?:\/\/[a-zA-Z0-9.-]+(:\d+)?$/.test(rawOrigin) ? rawOrigin : fallbackHost

  const formData = payload.formData && typeof payload.formData === 'object' ? payload.formData : {}
  const customer = {}
  if (formData.name) customer.name = String(formData.name).trim()
  if (formData.email) customer.email = String(formData.email).trim()
  if (formData.contact) customer.phone = String(formData.contact).trim()

  const requestBody = {
    amountCents: pricing.amountLkr * 100,
    description: pricing.description,
    reference,
    successUrl: `${origin}/?payment=success&ref=${encodeURIComponent(reference)}`,
    cancelUrl: `${origin}/?payment=cancelled&ref=${encodeURIComponent(reference)}`,
    ...(Object.keys(customer).length > 0 ? { customer } : {}),
  }

  try {
    const apiRes = await fetch('https://api.payments.lk/v1/checkouts', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Idempotency-Key': reference,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    })

    const data = await apiRes.json()
    if (!apiRes.ok || !data?.url) {
      return json(apiRes.status || 502, {
        ok: false,
        error: data?.message || 'Unable to initialize Payments.lk checkout.',
      })
    }

    return json(200, {
      ok: true,
      checkoutId: data.id || '',
      checkoutUrl: data.url,
      reference,
      amountLkr: pricing.amountLkr,
      mode: data.mode || 'test',
    })
  } catch (err) {
    return json(502, { ok: false, error: `Failed to reach Payments.lk: ${err?.message || err}` })
  }
}
