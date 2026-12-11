export const EQUIPMENT_PRICES = {
  'Vacuum Cleaner': 2500,
  'Scrubbing Machine': 6500,
  'High-Pressure Cleaning Machine': 4500,
  'Sofa Shampoo Cleaning Machine': 5000,
  'Steam Cleaning Machine': 4500,
  'Steam Cleaning': 4500,
  'Grass Cutting Machine': 5500,
  'Ladder': 4000,
  'Ladder 1': 4000,
}

const LONGTERM_PRICING = {
  Weekly: {
    'Within 20 KM': {
      'Once a Week': 27950,
      'Twice a Week': 55900,
      'Three Times a Week': 83850,
      'Once (1x)': 27950,
      'Twice (2x)': 55900,
      'Three Times (3x)': 83850,
    },
    'Beyond 20 KM': {
      'Once a Week': 31500,
      'Twice a Week': 63500,
      'Three Times a Week': 94500,
      'Once (1x)': 31500,
      'Twice (2x)': 63500,
      'Three Times (3x)': 94500,
    },
  },
  Monthly: {
    'Within 20 KM': {
      'Once a Month': 10500,
      'Twice a Month': 19500,
      'Once (1x)': 10500,
      'Twice (2x)': 19500,
    },
    'Beyond 20 KM': {
      'Once a Month': 12500,
      'Twice a Month': 21500,
      'Once (1x)': 12500,
      'Twice (2x)': 21500,
    },
  },
}

const PACKAGE_TITLES = {
  'residential-customized': 'Customized Cleaning Package — Residential',
  'residential-longterm': 'Long-Term Cleaning Agreement — Residential',
  'residential-premium': 'Full House Deep Cleaning',
  'corporate-customized': 'Customized Cleaning Package — Corporate',
  'corporate-longterm': 'Long-Term Cleaning Agreement — Corporate',
  'corporate-fullservice': 'Full Premises Deep Cleaning',
}

export function calculateBookingPricing(payload = {}) {
  const category = String(payload.category || '').toLowerCase().trim()
  const subService = String(payload.subService || '').toLowerCase().trim()
  const formData = payload.formData && typeof payload.formData === 'object' ? payload.formData : {}
  const userLocation = payload.userLocation && typeof payload.userLocation === 'object' ? payload.userLocation : {}
  const key = `${category}-${subService}`
  const title = PACKAGE_TITLES[key] || 'Safeguard Cleaning Service'

  if (['residential-premium', 'corporate-longterm', 'corporate-fullservice'].includes(key)) {
    return {
      key,
      title,
      isInspection: true,
      isLongTerm: false,
      amountLkr: 0,
      description: `${title} (Site Inspection)`,
    }
  }

  if (key === 'residential-longterm') {
    const frequency = String(formData.frequency || '').trim()
    const times = String(formData.times || '').trim()
    const rawDist = formData.distance ?? userLocation.distanceCategory ?? 'Within 20 KM'
    let distCat = 'Within 20 KM'
    if (typeof rawDist === 'number') {
      distCat = rawDist <= 20 ? 'Within 20 KM' : 'Beyond 20 KM'
    } else if (String(rawDist).toLowerCase().includes('beyond')) {
      distCat = 'Beyond 20 KM'
    }

    const amountLkr = Number(LONGTERM_PRICING[frequency]?.[distCat]?.[times] ?? 0)
    return {
      key,
      title,
      isInspection: false,
      isLongTerm: true,
      frequency,
      times,
      distanceCat: distCat,
      amountLkr,
      description: `${title} (${frequency} - ${times} - ${distCat})`,
    }
  }

  if (key === 'residential-customized' || key === 'corporate-customized') {
    const cleanersCount = Math.max(1, parseInt(formData.cleanersCount, 10) || 1)
    const ratePerCleaner = cleanersCount > 5 ? 8000 : 8500
    const cleanerTotal = cleanersCount * ratePerCleaner

    const rawEq = formData.equipment || {}
    const counts = {}
    if (Array.isArray(rawEq)) {
      for (const item of rawEq) {
        const name = String(item || '')
        if (name) counts[name] = (counts[name] || 0) + 1
      }
    } else if (rawEq && typeof rawEq === 'object') {
      for (const [name, qty] of Object.entries(rawEq)) {
        const n = parseInt(qty, 10) || 0
        if (n > 0) counts[name] = n
      }
    }

    const selectedEquipment = []
    let equipmentTotal = 0
    let totalEquipmentUnits = 0

    for (const [name, qty] of Object.entries(counts)) {
      const unitPrice = Number(EQUIPMENT_PRICES[name] || 0)
      const subtotal = qty * unitPrice
      equipmentTotal += subtotal
      totalEquipmentUnits += qty
      selectedEquipment.push({ name, count: qty, unitPrice, subtotal })
    }

    const totalTransportRate = 2000 + selectedEquipment.length * 2000
    const costSubtotal = cleanerTotal + equipmentTotal + totalTransportRate
    const serviceFee = Math.round(costSubtotal * 0.15)
    const total = costSubtotal + serviceFee

    return {
      key,
      title,
      isInspection: false,
      isLongTerm: false,
      cleanersCount,
      ratePerCleaner,
      cleanerTotal,
      selectedEquipment,
      totalEquipmentUnits,
      equipmentTotal,
      totalTransportRate,
      serviceFee,
      amountLkr: total,
      description: `${title} (${cleanersCount} cleaner${cleanersCount > 1 ? 's' : ''})`,
    }
  }

  return {
    key,
    title,
    isInspection: false,
    isLongTerm: false,
    amountLkr: 0,
    description: title,
  }
}

