import { calculateBookingPricing } from '../../server/pricing.mjs'
import { dispatchQuotationEmails } from '../../server/mailer.mjs'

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

  let payload
  try {
    payload = parseEventBody(event)
  } catch {
    return json(400, { ok: false, error: 'Invalid JSON request body.' })
  }

  const pricing = calculateBookingPricing(payload)
  const paymentMeta = payload.paymentMeta && typeof payload.paymentMeta === 'object' ? payload.paymentMeta : {}
  const emailResult = await dispatchQuotationEmails(process.env, payload, pricing, paymentMeta)

  return json(200, {
    ok: true,
    sent: emailResult.sent,
    skipped: emailResult.skipped,
    sentTo: emailResult.sentTo,
    errors: emailResult.errors,
    message: emailResult.message || null,
  })
}
