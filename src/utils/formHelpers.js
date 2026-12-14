const HISTORY_STORAGE_KEY = 'safeguard_form_history_v1'
const MAX_HISTORY_ITEMS = 8

export const SL_PHONE_PATTERN =
  '^(0[1-9]\\d\\s\\d{3}\\s\\d{4}|\\+94\\s[1-9]\\d\\s\\d{3}\\s\\d{4})$'

export const SL_PHONE_ERROR_MESSAGE =
  'Enter a valid Sri Lankan phone number (e.g. 07X XXX XXXX or +94 7X XXX XXXX)'

/**
 * Formats Sri Lankan local (0XX XXX XXXX) or international (+94 XX XXX XXXX) phone numbers as the user types.
 */
export function formatSriLankanPhone(raw) {
  if (!raw) return ''
  const trimmed = String(raw).trim()
  const hasLeadingPlus = trimmed.startsWith('+')
  let digits = trimmed.replace(/\D/g, '')

  if (!digits) {
    return hasLeadingPlus ? '+' : ''
  }

  // Handle +94... (or pasted +940...)
  if (hasLeadingPlus) {
    if (digits.startsWith('940')) {
      digits = '94' + digits.slice(3)
    }
    if (!digits.startsWith('9')) {
      return '+' + digits.slice(0, 11)
    }
    digits = digits.slice(0, 11)
    const p1 = digits.slice(0, 2) // 94
    const p2 = digits.slice(2, 4) // 7X
    const p3 = digits.slice(4, 7) // XXX
    const p4 = digits.slice(7, 11) // XXXX
    return '+' + [p1, p2, p3, p4].filter(Boolean).join(' ')
  }

  // Handle 0094... or pasted 94XXXXXXXXX
  if (digits.startsWith('0094') && digits.length >= 5) {
    return formatSriLankanPhone('+' + digits.slice(2))
  }
  if (digits.startsWith('94') && digits.length >= 10) {
    return formatSriLankanPhone('+' + digits)
  }

  // Standard Sri Lankan 10-digit local format: 0XX XXX XXXX
  digits = digits.slice(0, 10)
  const p1 = digits.slice(0, 3)
  const p2 = digits.slice(3, 6)
  const p3 = digits.slice(6, 10)
  return [p1, p2, p3].filter(Boolean).join(' ')
}

/**
 * Validates that a phone number is a complete Sri Lankan local (0XX...) or +94 number.
 */
export function isValidSriLankanPhone(value) {
  if (!value) return false
  const compact = String(value).replace(/\s+/g, '')
  return /^(?:0[1-9]\d{8}|\+94[1-9]\d{8})$/.test(compact)
}

export function getFieldHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function isEligibleHistoryValue(fieldKey, value) {
  const trimmed = String(value || '').trim()
  if (trimmed.length < 2) return false
  if (fieldKey === 'contact' || fieldKey === 'phone') {
    return isValidSriLankanPhone(trimmed)
  }
  if (fieldKey === 'email') {
    return trimmed.includes('@') && trimmed.includes('.')
  }
  return true
}

function writeHistory(history) {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history))
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function saveFieldHistoryValue(fieldKey, value) {
  const history = getFieldHistory()
  if (!fieldKey || !isEligibleHistoryValue(fieldKey, value)) {
    return history
  }
  const trimmed = String(value).trim()
  const existing = Array.isArray(history[fieldKey]) ? history[fieldKey] : []
  const filtered = existing.filter(
    (item) => typeof item === 'string' && item.toLowerCase() !== trimmed.toLowerCase()
  )
  const updated = {
    ...history,
    [fieldKey]: [trimmed, ...filtered].slice(0, MAX_HISTORY_ITEMS),
  }
  writeHistory(updated)
  return updated
}

export function saveFormHistoryBatch(entries) {
  let history = getFieldHistory()
  if (!entries || typeof entries !== 'object') return history

  let changed = false
  for (const [fieldKey, value] of Object.entries(entries)) {
    if (!fieldKey || !isEligibleHistoryValue(fieldKey, value)) continue
    const trimmed = String(value).trim()
    const existing = Array.isArray(history[fieldKey]) ? history[fieldKey] : []
    const filtered = existing.filter(
      (item) => typeof item === 'string' && item.toLowerCase() !== trimmed.toLowerCase()
    )
    history = {
      ...history,
      [fieldKey]: [trimmed, ...filtered].slice(0, MAX_HISTORY_ITEMS),
    }
    changed = true
  }

  if (changed) {
    writeHistory(history)
  }
  return history
}
