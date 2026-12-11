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
  let checkoutId = String(event.queryStringParameters?.id || '').trim()
  if (!checkoutId && event.httpMethod === 'POST' && event.body) {
    try {
      const parsed = parseEventBody(event)
      checkoutId = String(parsed.checkoutId || '').trim()
    } catch {
      checkoutId = ''
    }
  }

  if (!/^chk_[a-zA-Z0-9_-]+$/.test(checkoutId)) {
    return json(400, { ok: false, error: 'Invalid checkout ID.' })
  }

  const secretKey = String(process.env.PAYMENTS_LK_SECRET_KEY || '').trim()
  if (!secretKey) {
    return json(500, { ok: false, error: 'PAYMENTS_LK_SECRET_KEY is not configured on Netlify.' })
  }

  try {
    const apiRes = await fetch(`https://api.payments.lk/v1/checkouts/${encodeURIComponent(checkoutId)}`, {
      headers: { Authorization: `Bearer ${secretKey}` },
    })

    const data = await apiRes.json()
    if (!apiRes.ok) {
      return json(apiRes.status || 502, {
        ok: false,
        error: data?.message || 'Unable to verify checkout status.',
      })
    }

    const payment = data.payment || {}
    return json(200, {
      ok: true,
      checkoutId: data.id || checkoutId,
      status: data.status || '',
      paymentStatus: payment.status || '',
      paymentId: payment.id || '',
      amountLkr: payment.amountCents ? Math.round(payment.amountCents / 100) : 0,
      reference: payment.reference || '',
      mode: data.mode || payment.mode || 'test',
    })
  } catch (err) {
    return json(502, { ok: false, error: `Failed to verify payment: ${err?.message || err}` })
  }
}
