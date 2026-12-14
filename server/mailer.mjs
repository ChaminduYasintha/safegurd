import net from 'node:net'
import tls from 'node:tls'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function createSmtpReader(socket) {
  let buffer = ''
  let pending = null

  const tryResolve = () => {
    if (!pending) return
    const match = buffer.match(/^(?:[^\n]*\n)*?\d{3} [^\r\n]*\r?\n/)
    if (!match) return

    const fullResponse = match[0].trimEnd()
    buffer = buffer.slice(match[0].length)
    const { resolve, timer } = pending
    pending = null
    clearTimeout(timer)
    resolve(fullResponse)
  }

  const onData = chunk => {
    buffer += chunk.toString('utf8')
    tryResolve()
  }

  socket.on('data', onData)

  return {
    readResponse(timeoutMs = 15000) {
      return new Promise((resolve, reject) => {
        if (pending) {
          reject(new Error('Concurrent SMTP read not supported'))
          return
        }
        const timer = setTimeout(() => {
          pending = null
          reject(new Error('SMTP response timed out'))
        }, timeoutMs)
        pending = { resolve, reject, timer }
        tryResolve()
      })
    },
    detach() {
      socket.off('data', onData)
    },
  }
}

async function smtpCommand(socket, reader, command, expectedCodes) {
  if (command !== null) {
    socket.write(`${command}\r\n`)
  }
  const resp = await reader.readResponse()
  const lines = resp.split(/\r?\n/)
  const lastLine = lines[lines.length - 1] || resp
  const code = parseInt(lastLine.slice(0, 3), 10)
  if (!expectedCodes.includes(code)) {
    throw new Error(`SMTP error (${code}): ${resp.trim()}`)
  }
  return resp
}

export async function sendSmtpEmail(config, { to, subject, html, replyTo = null }) {
  const host = String(config.smtpHost || '').trim()
  const port = Number(config.smtpPort || 465)
  const encryption = String(config.smtpEncryption || 'ssl').toLowerCase().trim()
  const user = String(config.smtpUser || '').trim()
  const pass = String(config.smtpPass || '')
  const fromEmail = String(config.fromEmail || user).trim()
  const fromName = String(config.fromName || 'Safeguard Cleaning Services').trim()

  if (!host || !user || !pass) {
    throw new Error('SMTP credentials are not configured.')
  }

  let socket = await new Promise((resolve, reject) => {
    const onError = err => reject(err)
    if (encryption === 'ssl') {
      const s = tls.connect({ host, port, servername: host }, () => {
        s.off('error', onError)
        resolve(s)
      })
      s.once('error', onError)
    } else {
      const s = net.connect({ host, port }, () => {
        s.off('error', onError)
        resolve(s)
      })
      s.once('error', onError)
    }
  })

  let reader = createSmtpReader(socket)

  try {
    await smtpCommand(socket, reader, null, [220])
    await smtpCommand(socket, reader, 'EHLO localhost', [250])

    if (encryption === 'tls') {
      await smtpCommand(socket, reader, 'STARTTLS', [220])
      reader.detach()
      socket = await new Promise((resolve, reject) => {
        const s = tls.connect({ socket, host, servername: host }, () => resolve(s))
        s.once('error', reject)
      })
      reader = createSmtpReader(socket)
      await smtpCommand(socket, reader, 'EHLO localhost', [250])
    }

    await smtpCommand(socket, reader, 'AUTH LOGIN', [334])
    await smtpCommand(socket, reader, Buffer.from(user, 'utf8').toString('base64'), [334])
    await smtpCommand(socket, reader, Buffer.from(pass, 'utf8').toString('base64'), [235])

    await smtpCommand(socket, reader, `MAIL FROM:<${fromEmail}>`, [250])
    await smtpCommand(socket, reader, `RCPT TO:<${to}>`, [250, 251])
    await smtpCommand(socket, reader, 'DATA', [354])

    const encodedSubject = `=?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`
    const encodedFrom = `=?UTF-8?B?${Buffer.from(fromName, 'utf8').toString('base64')}?= <${fromEmail}>`

    const headers = [
      `Date: ${new Date().toUTCString()}`,
      `From: ${encodedFrom}`,
      `To: <${to}>`,
      `Subject: ${encodedSubject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
    ]
    if (replyTo && EMAIL_REGEX.test(replyTo)) {
      headers.push(`Reply-To: <${replyTo}>`)
    }

    const bodyBase64 = Buffer.from(html, 'utf8')
      .toString('base64')
      .replace(/.{1,76}/g, '$&\r\n')
      .trimEnd()

    const payload = `${headers.join('\r\n')}\r\n\r\n${bodyBase64}\r\n.`
    await smtpCommand(socket, reader, payload, [250])
    await smtpCommand(socket, reader, 'QUIT', [221, 250]).catch(() => {})
  } finally {
    reader.detach()
    socket.destroy()
  }
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatLkr(n) {
  return Number(n || 0).toLocaleString('en-US')
}

export function buildQuotationEmailHtml(payload = {}, pricing = {}, isAdmin = false, paymentMeta = {}) {
  const categoryRaw = String(payload.category || 'Residential').toLowerCase()
  const category = categoryRaw.charAt(0).toUpperCase() + categoryRaw.slice(1)
  const formData = payload.formData && typeof payload.formData === 'object' ? payload.formData : {}
  const userLocation = payload.userLocation && typeof payload.userLocation === 'object' ? payload.userLocation : {}

  const name = String(formData.name || 'Valued Customer').trim()
  const phone = String(formData.contact || '-').trim()
  const email = String(formData.email || '-').trim()
  const company = String(formData.companyName || '').trim()
  const role = String(formData.role || '').trim()
  const date = String(formData.date || '').trim()
  const time = String(formData.startTime || formData.time || '').trim()
  const day = String(formData.day || '').trim()
  const propDetails = String(formData.propertyDetails || '').trim()
  const instructions = String(formData.instructions || '').trim()

  const locName = String(userLocation.address || userLocation.name || '-').trim()
  const district = String(userLocation.district || '').trim()
  const province = String(userLocation.province || '').trim()

  const isPaid = Boolean(paymentMeta?.paid)
  const paymentRef = String(paymentMeta?.reference || '').trim()
  const paymentId = String(paymentMeta?.paymentId || '').trim()
  const paymentMode = String(paymentMeta?.mode || '').trim()

  const badgeBg = isPaid ? '#dcfce7' : '#e0f2fe'
  const badgeColor = isPaid ? '#166534' : '#075985'
  const badgeText = isPaid
    ? `PAYMENT CONFIRMED${paymentMode === 'test' ? ' (SANDBOX)' : ''}`
    : pricing.isInspection
      ? 'SITE INSPECTION REQUEST'
      : 'QUOTATION SUMMARY'

  const heading = isAdmin
    ? isPaid
      ? 'New Paid Booking Received'
      : 'New Quotation / Booking Request'
    : isPaid
      ? 'Thank You! Your Booking Payment Is Confirmed'
      : 'Your Safeguard Cleaning Quotation'

  const intro = isAdmin
    ? 'A customer has submitted a booking request via the Safeguard website.'
    : isPaid
      ? 'Thank you for booking with Safeguard Cleaning Services. Below is your official payment receipt and booking summary.'
      : 'Thank you for choosing Safeguard Cleaning Services. Here is a copy of your quotation & booking request.'

  let rowsHtml = ''
  const addRow = (label, value) => {
    if (!value) return
    rowsHtml +=
      '<tr>' +
      `<td class="detail-label" style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;width:38%;vertical-align:top;">${escapeHtml(label)}</td>` +
      `<td class="detail-value" style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:13px;font-weight:600;vertical-align:top;word-break:break-word;">${escapeHtml(value)}</td>` +
      '</tr>'
  }

  if (paymentRef) addRow('Booking Reference', paymentRef)
  if (paymentId) addRow('Payment ID', paymentId)
  addRow('Client Type', category)
  addRow('Service Package', pricing.title)
  if (company) addRow('Company Name', company)
  addRow(role ? 'Authorized Person' : 'Customer Name', role ? `${name} (${role})` : name)
  addRow('Contact Number', phone)
  addRow('Email Address', email)
  addRow('Service Location', locName)
  if (district) {
    addRow('District / Province', district + (province ? ` (${province})` : ''))
  }
  if (date) {
    const dateStr = date + (time ? ` at ${time}` : '') + (day ? ` (${day})` : '')
    addRow(pricing.isInspection ? 'Inspection Date' : 'Cleaning Date', dateStr)
  }
  if (propDetails) addRow('Property / Premises', propDetails)
  if (instructions) addRow('Scope / Instructions', instructions)

  let pricingHtml = ''
  if (pricing.isInspection) {
    pricingHtml =
      '<div style="margin-top:18px;padding:14px 16px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;color:#075985;font-size:13px;font-weight:600;line-height:1.5;">' +
      'A site inspection is compulsory before providing a final quotation. Our team will contact you shortly.' +
      '</div>'
  } else if (pricing.isLongTerm) {
    pricingHtml =
      '<div style="margin-top:18px;padding:16px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;">' +
      '<div style="font-size:12px;color:#64748b;font-weight:700;text-transform:uppercase;">Contract Rate</div>' +
      `<div style="font-size:22px;color:#0369a1;font-weight:800;margin-top:4px;">LKR ${formatLkr(pricing.amountLkr)} / month</div>` +
      `<div style="font-size:12px;color:#475569;margin-top:4px;">${escapeHtml(pricing.frequency)} &middot; ${escapeHtml(pricing.times)} &middot; ${escapeHtml(pricing.distanceCat)}</div>` +
      '</div>'
  } else if (Number(pricing.amountLkr) > 0) {
    let breakdownRows =
      '<tr>' +
      `<td style="padding:7px 0;color:#334155;font-size:13px;vertical-align:top;">Cleaners (${pricing.cleanersCount} &times; LKR ${formatLkr(pricing.ratePerCleaner)})</td>` +
      `<td style="padding:7px 0 7px 12px;color:#0f172a;font-size:13px;font-weight:700;text-align:right;white-space:nowrap;vertical-align:top;">LKR ${formatLkr(pricing.cleanerTotal)}</td>` +
      '</tr>'

    for (const eq of pricing.selectedEquipment || []) {
      breakdownRows +=
        '<tr>' +
        `<td style="padding:7px 0;color:#334155;font-size:13px;vertical-align:top;">${escapeHtml(eq.name)} (&times;${eq.count} &times; LKR ${formatLkr(eq.unitPrice)})</td>` +
        `<td style="padding:7px 0 7px 12px;color:#0f172a;font-size:13px;font-weight:700;text-align:right;white-space:nowrap;vertical-align:top;">+ LKR ${formatLkr(eq.subtotal)}</td>` +
        '</tr>'
    }

    breakdownRows +=
      '<tr>' +
      '<td style="padding:7px 0;color:#334155;font-size:13px;vertical-align:top;">Transport Fee</td>' +
      `<td style="padding:7px 0 7px 12px;color:#0f172a;font-size:13px;font-weight:700;text-align:right;white-space:nowrap;vertical-align:top;">+ LKR ${formatLkr(pricing.totalTransportRate)}</td>` +
      '</tr>'

    breakdownRows +=
      '<tr>' +
      '<td style="padding:9px 0 6px;color:#64748b;font-size:13px;border-top:1px solid #cbd5e1;vertical-align:top;">Service Fee</td>' +
      `<td style="padding:9px 0 6px 12px;color:#334155;font-size:13px;font-weight:600;text-align:right;border-top:1px solid #cbd5e1;white-space:nowrap;vertical-align:top;">+ LKR ${formatLkr(pricing.serviceFee)}</td>` +
      '</tr>'

    const totalRow =
      '<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:collapse;margin-top:10px;border-top:2px solid #7dd3fc;">' +
      '<tr>' +
      '<td style="padding-top:12px;font-size:14px;font-weight:800;color:#0f172a;vertical-align:middle;">Total Quotation</td>' +
      `<td class="total-amount" style="padding-top:12px;padding-left:12px;font-size:20px;font-weight:900;color:#0369a1;text-align:right;white-space:nowrap;vertical-align:middle;">LKR ${formatLkr(pricing.amountLkr)}</td>` +
      '</tr>' +
      '</table>'

    pricingHtml =
      '<div class="pricing-box" style="margin-top:18px;padding:16px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:12px;">' +
      '<div style="font-size:11px;font-weight:800;color:#0369a1;letter-spacing:0.06em;text-transform:uppercase;margin-bottom:8px;">Price Breakdown</div>' +
      `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:collapse;">${breakdownRows}</table>` +
      totalRow +
      '</div>'
  }

  return (
    '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">' +
    '<style>' +
    'body{margin:0;padding:0;background:#f1f5f9;-webkit-text-size-adjust:100%;}' +
    '@media only screen and (max-width:600px){' +
    '  .email-wrapper{padding:12px 8px !important;}' +
    '  .email-header{padding:18px 16px !important;}' +
    '  .email-body{padding:18px 16px !important;}' +
    '  .email-title{font-size:18px !important;}' +
    '  .detail-label{display:block !important;width:100% !important;padding:8px 12px 2px !important;border-bottom:none !important;font-size:11px !important;text-transform:uppercase;letter-spacing:0.04em;}' +
    '  .detail-value{display:block !important;width:100% !important;padding:0 12px 10px !important;font-size:14px !important;}' +
    '  .pricing-box{padding:14px 12px !important;}' +
    '  .total-amount{font-size:18px !important;}' +
    '}' +
    '</style></head>' +
    '<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">' +
    '<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#f1f5f9;">' +
    '<tr><td align="center" class="email-wrapper" style="padding:24px 16px;">' +
    '<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">' +
    '<tr><td class="email-header" style="background:#0c1929;padding:22px 24px;color:#ffffff;">' +
    '<div style="font-size:18px;font-weight:800;letter-spacing:0.02em;line-height:1.3;">Safeguard Cleaning Services (Pvt) Ltd</div>' +
    '<div style="font-size:12px;color:#cbd5e1;margin-top:6px;line-height:1.5;">14/1/A, Kandy Road, Kadawatha &middot; <a href="tel:+94775305650" style="color:#38bdf8;text-decoration:none;font-weight:700;">+94 77 530 5650</a></div>' +
    '</td></tr>' +
    '<tr><td class="email-body" style="padding:24px;">' +
    `<span style="display:inline-block;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;background:${badgeBg};color:${badgeColor};">${escapeHtml(badgeText)}</span>` +
    `<h2 class="email-title" style="margin:12px 0 6px;font-size:20px;color:#0f172a;line-height:1.3;">${escapeHtml(heading)}</h2>` +
    `<p style="margin:0 0 18px;font-size:13px;color:#475569;line-height:1.5;">${escapeHtml(intro)}</p>` +
    `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:collapse;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">${rowsHtml}</table>` +
    pricingHtml +
    '<p style="margin:20px 0 0;font-size:12px;color:#64748b;line-height:1.6;">Need assistance? Contact us on WhatsApp at <a href="https://wa.me/94775305650" style="color:#0369a1;font-weight:700;text-decoration:none;">+94 77 530 5650</a>.</p>' +
    '</td></tr>' +
    '</table>' +
    '</td></tr>' +
    '</table>' +
    '</body></html>'
  )
}

export async function dispatchQuotationEmails(env = {}, payload = {}, pricing = {}, paymentMeta = {}) {
  const smtpPass = String(env.SMTP_PASS || '').trim()
  if (!smtpPass) {
    return {
      sent: false,
      skipped: true,
      sentTo: [],
      errors: [],
      message: 'SMTP_PASS is not configured.',
    }
  }

  const adminEmail = String(env.ADMIN_EMAIL || '').trim()
  const smtpUser = String(env.SMTP_USER || '').trim()
  const config = {
    smtpHost: env.SMTP_HOST || 'smtp.gmail.com',
    smtpPort: env.SMTP_PORT || 587,
    smtpEncryption: env.SMTP_ENCRYPTION || 'tls',
    smtpUser,
    smtpPass,
    fromName: env.FROM_NAME || 'Safeguard Cleaning Services',
    fromEmail: env.FROM_EMAIL || smtpUser,
  }

  const formData = payload.formData && typeof payload.formData === 'object' ? payload.formData : {}
  const customerEmail = String(formData.email || '').trim()
  const customerName = String(formData.name || 'Customer').trim()
  const isPaid = Boolean(paymentMeta?.paid)
  const ref = String(paymentMeta?.reference || '').trim()
  const refLabel = ref ? ` [${ref}]` : ''

  const sentTo = []
  const errors = []

  if (adminEmail && EMAIL_REGEX.test(adminEmail)) {
    try {
      const adminSubject = `${isPaid ? 'Paid Booking Confirmed' : 'New Quotation Request'}${refLabel} - ${customerName} (${pricing.title})`
      const adminHtml = buildQuotationEmailHtml(payload, pricing, true, paymentMeta)
      await sendSmtpEmail(config, {
        to: adminEmail,
        subject: adminSubject,
        html: adminHtml,
        replyTo: EMAIL_REGEX.test(customerEmail) ? customerEmail : null,
      })
      sentTo.push('admin')
    } catch (err) {
      errors.push(`Admin email failed: ${err?.message || err}`)
    }
  }

  if (customerEmail && EMAIL_REGEX.test(customerEmail)) {
    try {
      const custSubject = `${isPaid ? 'Payment Receipt & Booking Confirmation' : 'Your Quotation Summary'}${refLabel} - Safeguard Cleaning Services`
      const custHtml = buildQuotationEmailHtml(payload, pricing, false, paymentMeta)
      await sendSmtpEmail(config, {
        to: customerEmail,
        subject: custSubject,
        html: custHtml,
        replyTo: EMAIL_REGEX.test(adminEmail) ? adminEmail : null,
      })
      sentTo.push('customer')
    } catch (err) {
      errors.push(`Customer email failed: ${err?.message || err}`)
    }
  }

  return {
    sent: sentTo.length > 0,
    skipped: false,
    sentTo,
    errors,
  }
}
