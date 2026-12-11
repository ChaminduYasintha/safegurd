import { useState, useEffect } from 'react'
import { ArrowRight, Phone, ChevronLeft, CheckCircle2, MapPin, AlertCircle, ClipboardCheck, CreditCard, Loader2, Mail } from 'lucide-react'
import heroBgImg from '../assets/hero_bg.jpg'
import MapLocationPicker, { COLOMBO_HUB, calculateDistanceKm } from './MapLocationPicker'

/* ─────────────────────────────────────────────
   LOCATION DATA
───────────────────────────────────────────── */

const WESTERN_DISTRICTS = ['Colombo', 'Gampaha', 'Kalutara']

const ALL_DISTRICTS = [
  'Colombo', 'Gampaha', 'Kalutara',           // Western Province
  'Kandy', 'Matale', 'Nuwara Eliya',           // Central
  'Galle', 'Matara', 'Hambantota',             // Southern
  'Jaffna', 'Kilinochchi', 'Mannar',           // Northern
  'Ampara', 'Batticaloa', 'Trincomalee',       // Eastern
  'Kurunegala', 'Puttalam',                    // North Western
  'Anuradhapura', 'Polonnaruwa',               // North Central
  'Badulla', 'Monaragala',                     // Uva
  'Ratnapura', 'Kegalle',                      // Sabaragamuwa
]

// Equipment list & pricing used in Customized packages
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

const EQUIPMENT_OPTIONS = [
  'Vacuum Cleaner',
  'Scrubbing Machine',
  'High-Pressure Cleaning Machine',
  'Sofa Shampoo Cleaning Machine',
  'Steam Cleaning Machine',
  'Grass Cutting Machine',
  'Ladder',
]

/* ─────────────────────────────────────────────
   CATEGORIES & SUB-SERVICES
───────────────────────────────────────────── */

const CATEGORIES = [
  { id: 'residential', label: 'Residential', icon: '🏠', desc: 'Homes, villas & apartments' },
  { id: 'corporate', label: 'Corporate', icon: '🏢', desc: 'Offices, shops & facilities' },
]

const SUB_SERVICES = {
  residential: [
    { id: 'customized', label: 'Customized Cleaning Package', westernOnly: true, requiresInspection: false },
    { id: 'premium', label: 'Full House Deep Cleaning', westernOnly: false, requiresInspection: true },
    { id: 'longterm', label: 'Long-Term Cleaning Agreement', westernOnly: true, requiresInspection: false },
  ],
  corporate: [
    { id: 'customized', label: 'Customized Cleaning Package', westernOnly: true, requiresInspection: false },
    { id: 'fullservice', label: 'Full Premises Deep Cleaning', westernOnly: false, requiresInspection: true },
    { id: 'longterm', label: 'Long-Term Cleaning Agreement', westernOnly: false, requiresInspection: true },
  ],
}

/* ─────────────────────────────────────────────
   LONG-TERM PRICING TABLE
───────────────────────────────────────────── */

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

const LONGTERM_TIMES = {
  Weekly: ['Once a Week', 'Twice a Week', 'Three Times a Week'],
  Monthly: ['Once a Month', 'Twice a Month'],
}

function getLongtermPrice(frequency, times, distance) {
  if (!frequency || !times || !distance) return null
  let distCat = 'Within 20 KM'
  if (typeof distance === 'number') {
    distCat = distance <= 20 ? 'Within 20 KM' : 'Beyond 20 KM'
  } else if (typeof distance === 'string') {
    distCat = distance.includes('Beyond') ? 'Beyond 20 KM' : 'Within 20 KM'
  }
  return LONGTERM_PRICING[frequency]?.[distCat]?.[times] ?? null
}

/* ─────────────────────────────────────────────
   CUSTOMIZED PACKAGE PRICING
   * Cleaners:
     - 1-5 cleaners: Rs. 8,500 each
     - More than 5 cleaners: Rs. 8,000 each
   * Equipment (per unit):
     - Vacuum Cleaner: 2,500
     - Scrubbing Machine: 6,500
     - High-Pressure Cleaning Machine: 4,500
     - Sofa Shampoo Cleaning Machine: 5,000
     - Steam Cleaning Machine: 4,500
     - Grass Cutting Machine: 5,500
     - Ladder: 4,000
   * Transportation Charges:
     - Base Transport Fee: Rs. 2,000 (always charged, with or without equipment)
     - Equipment Transport Fee: + Rs. 2,000 per selected equipment type
   * Profit Margin:
     - 15% on Total Payment
───────────────────────────────────────────── */

function getSelectedEquipmentList(equipment) {
  if (!equipment) return []
  const counts = {}
  if (Array.isArray(equipment)) {
    for (const item of equipment) {
      counts[item] = (counts[item] || 0) + 1
    }
  } else if (typeof equipment === 'object') {
    for (const [name, qty] of Object.entries(equipment)) {
      const n = parseInt(qty, 10) || 0
      if (n > 0) counts[name] = n
    }
  }

  const orderedNames = [
    ...EQUIPMENT_OPTIONS,
    ...Object.keys(counts).filter(k => !EQUIPMENT_OPTIONS.includes(k)),
  ]

  const result = []
  for (const name of orderedNames) {
    const count = counts[name] || 0
    if (count > 0) {
      const unitPrice = EQUIPMENT_PRICES[name] || 0
      result.push({
        name,
        count,
        unitPrice,
        subtotal: count * unitPrice,
      })
    }
  }
  return result
}

function formatEquipmentSummary(equipment) {
  const list = getSelectedEquipmentList(equipment)
  return list.map(eq => `${eq.name} (×${eq.count})`).join(', ')
}

function getCustomizedEstimate(cleanersCount = 1, equipment = {}) {
  const count = Math.max(1, parseInt(cleanersCount, 10) || 1)
  const ratePerCleaner = count > 5 ? 8000 : 8500
  const cleanerTotal = count * ratePerCleaner

  const selectedEquipmentList = getSelectedEquipmentList(equipment)
  const equipmentTotal = selectedEquipmentList.reduce((sum, eq) => sum + eq.subtotal, 0)
  const equipmentTypeCount = selectedEquipmentList.length
  const totalEquipmentUnits = selectedEquipmentList.reduce((sum, eq) => sum + eq.count, 0)

  const baseTransportRate = 2000
  const equipmentTransportFee = equipmentTypeCount * 2000
  const totalTransportRate = baseTransportRate + equipmentTransportFee

  const costSubtotal = cleanerTotal + equipmentTotal + totalTransportRate
  const margin = Math.round(costSubtotal * 0.15)
  const total = costSubtotal + margin

  return {
    cleanersCount: count,
    ratePerCleaner,
    cleanerTotal,
    eqCount: equipmentTypeCount,
    totalEquipmentUnits,
    equipmentTotal,
    selectedEquipmentList,
    baseTransportRate,
    equipmentTransportFee,
    totalTransportRate,
    costSubtotal,
    margin,
    total,
    isComplete: true,
  }
}

/* ─────────────────────────────────────────────
   FORM DEFINITIONS — words from chart only
───────────────────────────────────────────── */

const INSPECTION_NOTE = 'A site inspection is compulsory before providing a quotation.'

const CORPORATE_IDENTITY_FIELDS = [
  { key: 'companyName', label: 'Company Name', type: 'text', placeholder: 'Company name' },
  { key: 'name', label: 'Authorized Person Name', type: 'text', placeholder: 'Full name' },
  { key: 'role', label: 'Role', type: 'text', placeholder: 'e.g. Facility Manager' },
]

const FORMS = {
  'residential-customized': {
    title: 'Customized Cleaning Package — Residential',
    note: 'Only Western Province',
    hasContactStep: true,
    fields: [
      { key: 'date', label: 'Cleaning Date', type: 'date' },
      { key: 'startTime', label: 'Start / Arrival Time', type: 'time' },
      { key: 'cleanersCount', label: 'Cleaners Count', type: 'counter' },
      {
        key: 'propertyDetails',
        label: 'Property Size / Details',
        type: 'text',
        placeholder: 'e.g. 3 Bedrooms, 2 Baths (~2,000 sq ft)',
        fullWidth: true,
        optional: true,
      },
      {
        key: 'equipment',
        label: 'Equipment Needed',
        type: 'equipment-counters',
        options: EQUIPMENT_OPTIONS,
        fullWidth: true,
      },
      {
        key: '_pricing',
        label: 'ESTIMATED PRICE',
        type: 'customized-pricing-display',
        fullWidth: true,
      },
      {
        key: 'instructions',
        label: 'Specific Instructions (Scope of Work)',
        type: 'textarea',
        placeholder: 'Special requests, areas requiring extra attention, or specific cleaning tasks...',
        fullWidth: true,
        optional: true,
      },
    ],
    contactFields: [
      { key: 'name', label: 'Name', type: 'text', placeholder: 'Full name' },
      { key: 'contact', label: 'Contact No', type: 'tel', placeholder: '07X XXX XXXX' },
      { key: 'email', label: 'Email Address', type: 'email', placeholder: 'yourname@gmail.com', fullWidth: true },
    ],
  },

  'residential-longterm': {
    title: 'Long-Term Cleaning Agreement',
    note: 'Only Western Province',
    isLongTerm: true,
    hasContactStep: true,
    fields: [
      { key: 'frequency', label: 'Frequency', type: 'radio', options: ['Weekly', 'Monthly'], fullWidth: true },
      { key: 'times', label: 'How many times ?', type: 'radio-conditional', dependsOn: 'frequency', conditionalOptions: LONGTERM_TIMES, fullWidth: true },
      { key: '_pricing', label: 'PRICING', type: 'pricing-display', fullWidth: true },
    ],
    contactFields: [
      { key: 'name', label: 'Name', type: 'text', placeholder: 'Full name' },
      { key: 'contact', label: 'Contact', type: 'tel', placeholder: '07X XXX XXXX' },
      { key: 'email', label: 'Email Address', type: 'email', placeholder: 'yourname@gmail.com', fullWidth: true },
    ],
  },

  'residential-premium': {
    title: 'Full House Deep Cleaning',
    isInspection: true,
    note: INSPECTION_NOTE,
    fields: [
      { key: 'name', label: 'Name', type: 'text', placeholder: 'Full name' },
      { key: 'contact', label: 'Contact No', type: 'tel', placeholder: '07X XXX XXXX' },
      { key: 'email', label: 'Email Address', type: 'email', placeholder: 'yourname@gmail.com', fullWidth: true },
      { key: 'date', label: 'Preferred Inspection Date', type: 'date' },
      { key: 'time', label: 'Preferred Inspection Time', type: 'time' },
    ],
  },

  'corporate-customized': {
    title: 'Customized Cleaning Package — Corporate',
    note: 'Only Western Province',
    hasContactStep: true,
    fields: [
      { key: 'date', label: 'Cleaning Date', type: 'date' },
      { key: 'startTime', label: 'Start / Arrival Time', type: 'time' },
      { key: 'cleanersCount', label: 'Cleaners Count', type: 'counter' },
      {
        key: 'propertyDetails',
        label: 'Premises Size / Details',
        type: 'text',
        placeholder: 'e.g. 2 Floors, 15 Cabins (~3,500 sq ft)',
        fullWidth: true,
        optional: true,
      },
      {
        key: 'equipment',
        label: 'Equipment Needed',
        type: 'equipment-counters',
        options: EQUIPMENT_OPTIONS,
        fullWidth: true,
      },
      {
        key: '_pricing',
        label: 'ESTIMATED PRICE',
        type: 'customized-pricing-display',
        fullWidth: true,
      },
      {
        key: 'instructions',
        label: 'Specific Instructions (Scope of Work)',
        type: 'textarea',
        placeholder: 'Special requests, commercial areas, or custom scope of work...',
        fullWidth: true,
        optional: true,
      },
    ],
    contactFields: [
      ...CORPORATE_IDENTITY_FIELDS,
      { key: 'contact', label: 'Contact No', type: 'tel', placeholder: '07X XXX XXXX' },
      { key: 'email', label: 'Email Address', type: 'email', placeholder: 'company@example.com', fullWidth: true },
    ],
  },

  'corporate-longterm': {
    title: 'Long-Term Cleaning Agreement — Corporate',
    isInspection: true,
    note: INSPECTION_NOTE,
    fields: [
      ...CORPORATE_IDENTITY_FIELDS,
      { key: 'contact', label: 'Contact No', type: 'tel', placeholder: '07X XXX XXXX' },
      { key: 'email', label: 'Email Address', type: 'email', placeholder: 'company@example.com', fullWidth: true },
    ],
  },

  'corporate-fullservice': {
    title: 'Full Premises Deep Cleaning',
    isInspection: true,
    note: INSPECTION_NOTE,
    fields: [
      ...CORPORATE_IDENTITY_FIELDS,
      { key: 'contact', label: 'Contact No', type: 'tel', placeholder: '07X XXX XXXX' },
      { key: 'email', label: 'Email Address', type: 'email', placeholder: 'company@example.com', fullWidth: true },
      { key: 'date', label: 'Preferred Inspection Date', type: 'date' },
      {
        key: 'day',
        label: 'Preferred Day',
        type: 'select',
        options: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Flexible'],
      },
    ],
  },
}

/* ─────────────────────────────────────────────
   WHATSAPP ICON & CONSTANTS
───────────────────────────────────────────── */
const WHATSAPP_BOOKING_NUMBER = '94711569849' // +94 71 156 9849

const WhatsAppIcon = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`${className} fill-current`} aria-hidden="true">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
  </svg>
)

/* ─────────────────────────────────────────────
   MAIN HERO COMPONENT
───────────────────────────────────────────── */

export default function Hero() {
  const [step, setStep] = useState('category')   // category | location | subservice | form | done
  const [category, setCategory] = useState(null)
  const [district, setDistrict] = useState('')
  const [userLocation, setUserLocation] = useState(null)
  const [subService, setSubService] = useState(null)
  const [formData, setFormData] = useState({})
  const [isStartingPayment, setIsStartingPayment] = useState(false)
  const [paymentError, setPaymentError] = useState(null)
  const [paymentResult, setPaymentResult] = useState(null)
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false)
  const [emailStatus, setEmailStatus] = useState(null)

  const sendQuotationEmail = async (payload, paymentMeta = null) => {
    setEmailStatus('sending')
    try {
      const res = await fetch('/api/send-quotation.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, paymentMeta }),
      })
      const data = await res.json()
      if (data?.ok && data?.sent) {
        setEmailStatus('sent')
      } else if (data?.skipped) {
        setEmailStatus('skipped')
      } else {
        setEmailStatus('error')
      }
    } catch {
      setEmailStatus('error')
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const payStatus = params.get('payment')
    if (!payStatus) return

    let pending = null
    try {
      const raw = sessionStorage.getItem('safeguard_pending_payment')
      if (raw) pending = JSON.parse(raw)
    } catch {
      pending = null
    }

    window.history.replaceState({}, '', window.location.pathname)
    setTimeout(() => {
      document.getElementById('quote-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 150)

    if (!pending) return

    setCategory(pending.category || null)
    setSubService(pending.subService || null)
    setDistrict(pending.district || '')
    setUserLocation(pending.userLocation || null)
    setFormData(pending.formData || {})

    if (payStatus === 'cancelled') {
      setStep('done')
      setPaymentError('Payment was cancelled. You can retry online payment or book via WhatsApp.')
      return
    }

    if (payStatus === 'success') {
      setStep('done')
      if (!pending.checkoutId) return

      setIsVerifyingPayment(true)
      fetch(`/api/verify-checkout.php?id=${encodeURIComponent(pending.checkoutId)}`)
        .then(r => r.json())
        .then(data => {
          setIsVerifyingPayment(false)
          if (data?.ok) {
            const paid =
              ['completed', 'complete', 'paid', 'succeeded'].includes(String(data.status || '').toLowerCase()) ||
              String(data.paymentStatus || '').toLowerCase() === 'succeeded'
            const resultObj = {
              paid,
              checkoutId: data.checkoutId,
              paymentId: data.paymentId,
              reference: data.reference || pending.reference,
              amountLkr: data.amountLkr || pending.amountLkr,
              status: data.status,
              paymentStatus: data.paymentStatus,
              mode: data.mode || 'test',
            }
            setPaymentResult(resultObj)

            const emailKey = `safeguard_emailed_${pending.checkoutId}`
            if (paid && !sessionStorage.getItem(emailKey)) {
              sessionStorage.setItem(emailKey, '1')
              sendQuotationEmail(
                {
                  category: pending.category,
                  subService: pending.subService,
                  formData: pending.formData,
                  userLocation: pending.userLocation,
                },
                resultObj
              )
            }
          }
        })
        .catch(() => {
          setIsVerifyingPayment(false)
        })
    }
  }, [])

  const isWestern = userLocation?.isWestern ?? (district ? WESTERN_DISTRICTS.includes(district) : false)

  const formKey = category && subService ? `${category}-${subService}` : null
  const formDef = formKey ? FORMS[formKey] : null

  /* helpers */
  const selectCategory = (id) => { setCategory(id) }

  const confirmCategory = () => {
    if (!category) return
    setStep('location')
  }

  const confirmLocation = () => {
    if (!userLocation) return
    setStep('subservice')
  }

  const selectSubService = (sub) => {
    if (sub.westernOnly && !isWestern) return  // blocked
    setSubService(sub.id)
    setFormData({
      cleanersCount: 1,
      equipment: {},
      distance: userLocation?.distanceCategory || 'Within 20 KM',
      distanceKm: userLocation?.distanceKm || 0,
    })
    setStep('form')
  }

  const goBack = () => {
    if (step === 'done' && hasContact && !paymentResult?.paid) { setPaymentError(null); setStep('contact') }
    else if (step === 'contact') { setStep('form') }
    else if (step === 'form') { setSubService(null); setStep('subservice') }
    else if (step === 'subservice') { setStep('location') }
    else if (step === 'location') { setCategory(null); setStep('category') }
  }

  const handleField = (key, value) =>
    setFormData(prev => {
      if (key === 'frequency') return { ...prev, [key]: value, times: '' }
      return { ...prev, [key]: value }
    })

  const handleEquipmentCount = (key, option, delta) => {
    setFormData(prev => {
      const prevObj =
        prev[key] && typeof prev[key] === 'object' && !Array.isArray(prev[key])
          ? prev[key]
          : {}
      const next = Math.max(0, (prevObj[option] || 0) + delta)
      const updated = { ...prevObj }
      if (next === 0) {
        delete updated[option]
      } else {
        updated[option] = next
      }
      return { ...prev, [key]: updated }
    })
  }

  const formatWhatsAppBookingMessage = () => {
    const isCorporate = category === 'corporate'
    const effectiveDist = formData.distance || userLocation?.distanceCategory || 'Within 20 KM'

    const lines = [
      `*SAFEGUARD CLEANING SERVICES*`,
      `*BOOKING & QUOTATION REQUEST*`,
      `────────────────────────────`,
      `📋 *Package:* ${formDef?.title || 'Cleaning Service'}`,
      `🏢 *Client Type:* ${isCorporate ? 'Corporate' : 'Residential'}`,
    ]

    if (isCorporate && formData.companyName) {
      lines.push(`🏛️ *Company:* ${formData.companyName}`)
    }
    if (isCorporate && formData.role) {
      lines.push(`👤 *Authorized Person:* ${formData.name || ''} (${formData.role})`)
    } else if (formData.name) {
      lines.push(`👤 *Customer Name:* ${formData.name}`)
    }
    if (formData.contact) {
      lines.push(`📞 *Contact No:* ${formData.contact}`)
    }
    if (formData.email) {
      lines.push(`📧 *Email:* ${formData.email}`)
    }
    if (paymentResult?.paid) {
      lines.push(
        `💳 *Payment Status:* CONFIRMED (${paymentResult.reference}${paymentResult.mode === 'test' ? ' · Sandbox' : ''})`
      )
    }

    lines.push(
      `📍 *Service Location:* ${userLocation?.name || district}`,
      `📌 *District / Province:* ${district}${userLocation?.province ? ` (${userLocation.province})` : ''}`,
      ...(formDef?.isLongTerm ? [`🚗 *Distance from Hub:* ${userLocation?.distanceKm || 0} km (${effectiveDist})`] : [])
    )

    if (formData.date) {
      const timeStr = formData.startTime ? ` at ${formData.startTime}` : formData.time ? ` at ${formData.time}` : ''
      const dayStr = formData.day ? ` (${formData.day})` : ''
      lines.push(`📅 *${formDef?.isInspection ? 'Inspection Date' : 'Cleaning Date'}:* ${formData.date}${timeStr}${dayStr}`)
    }

    if (formData.cleanersCount) {
      lines.push(`👥 *Cleaners Count:* ${formData.cleanersCount}`)
    }

    if (formData.propertyDetails) {
      lines.push(`🏠 *${isCorporate ? 'Premises Details' : 'Property Details'}:* ${formData.propertyDetails}`)
    }

    const eqSummary = formatEquipmentSummary(formData.equipment)
    if (eqSummary) {
      lines.push(`🧰 *Equipment Needed:* ${eqSummary}`)
    }

    if (formData.instructions && formData.instructions.trim()) {
      lines.push(`📝 *Scope of Work / Instructions:*\n${formData.instructions.trim()}`)
    }

    if (formDef?.isLongTerm) {
      const price = getLongtermPrice(formData.frequency, formData.times, effectiveDist)
      if (price !== null) {
        lines.push(
          `────────────────────────────`,
          `💰 *CONTRACT RATE:* LKR ${price.toLocaleString()} / month`,
          `(${formData.frequency} · ${formData.times} · ${effectiveDist})`
        )
      }
    } else if (!formDef?.isLongTerm && !formDef?.isInspection && formData.cleanersCount) {
      const est = getCustomizedEstimate(formData.cleanersCount, formData.equipment)
      lines.push(
        `────────────────────────────`,
        `💰 *ESTIMATED TOTAL: LKR ${est.total.toLocaleString()}*`,
        `• Cleaners (${est.cleanersCount} × LKR ${est.ratePerCleaner.toLocaleString()}): LKR ${est.cleanerTotal.toLocaleString()}`,
        ...(est.selectedEquipmentList.length > 0
          ? est.selectedEquipmentList.map(
              eq => `• ${eq.name} (×${eq.count} × LKR ${eq.unitPrice.toLocaleString()}): LKR ${eq.subtotal.toLocaleString()}`
            )
          : []),
        `• Transport Fee: LKR ${est.totalTransportRate.toLocaleString()}`,
        `• Service Fee: LKR ${est.margin.toLocaleString()}`
      )
    } else if (formDef?.isInspection) {
      lines.push(
        `────────────────────────────`,
        `🔍 *Site inspection required before final quotation.*`
      )
    }

    lines.push(
      `────────────────────────────`,
      `Please confirm receipt and booking availability.`
    )

    return lines.join('\n')
  }

  const getWhatsAppUrl = () => {
    const text = encodeURIComponent(formatWhatsAppBookingMessage())
    return `https://wa.me/94711569849?text=${text}`
  }

  const handleSendQuotationAndContinue = async (e) => {
    e.preventDefault()
    setPaymentError(null)
    await sendQuotationEmail({ category, subService, formData, userLocation }, null)
    setStep('done')
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    setStep('done')
    sendQuotationEmail({ category, subService, formData, userLocation }, null)
    try {
      window.open(getWhatsAppUrl(), '_blank')
    } catch (err) {
      console.warn('Popup blocked:', err)
    }
  }

  const handlePayOnline = async () => {
    setPaymentError(null)
    setIsStartingPayment(true)
    try {
      const res = await fetch('/api/create-checkout.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          subService,
          formData,
          userLocation,
          origin: window.location.origin,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data?.ok || !data?.checkoutUrl) {
        throw new Error(data?.error || 'Unable to start online payment. Please try again.')
      }

      sessionStorage.setItem(
        'safeguard_pending_payment',
        JSON.stringify({
          category,
          subService,
          district,
          userLocation,
          formData,
          checkoutId: data.checkoutId,
          reference: data.reference,
          amountLkr: data.amountLkr,
        })
      )
      window.location.href = data.checkoutUrl
    } catch (err) {
      setPaymentError(err?.message || 'Unable to connect to payment gateway.')
      setIsStartingPayment(false)
    }
  }

  const reset = () => {
    setStep('category')
    setCategory(null)
    setDistrict('')
    setUserLocation(null)
    setSubService(null)
    setFormData({})
    setPaymentResult(null)
    setPaymentError(null)
    setEmailStatus(null)
    setIsVerifyingPayment(false)
    setIsStartingPayment(false)
    try {
      sessionStorage.removeItem('safeguard_pending_payment')
    } catch {
      // ignore storage errors
    }
  }

  /* progress */
  const hasContact = Boolean(formDef?.hasContactStep)
  const stepIndex = {
    category: 0,
    location: 1,
    subservice: 2,
    form: 3,
    contact: 4,
    done: hasContact ? 5 : 4,
  }[step] ?? 0

  const stepLabels = hasContact
    ? ['Type', 'Location', 'Service', 'Details', 'Contact', 'Done']
    : ['Type', 'Location', 'Service', 'Details', 'Done']

  const renderField = (field) => {
    const spanFull = field.fullWidth || ['radio', 'radio-conditional', 'pricing-display', 'customized-pricing-display', 'equipment-counters', 'checks', 'textarea'].includes(field.type)
    return (
      <div key={field.key} className={spanFull ? 'sm:col-span-2' : ''}>
        {field.type !== 'pricing-display' && field.type !== 'customized-pricing-display' && (
          <label className="block text-xs font-bold text-slate-700 mb-1">
            {field.label}
            {field.optional && <span className="text-[10px] text-slate-400 font-normal ml-1">(Optional)</span>}
          </label>
        )}

        {(field.type === 'text' || field.type === 'tel' || field.type === 'email') && (
          <input
            type={field.type}
            placeholder={field.placeholder}
            value={formData[field.key] || ''}
            onChange={e => handleField(field.key, e.target.value)}
            required={!field.optional}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/30 bg-slate-50 placeholder-slate-400"
          />
        )}

        {(field.type === 'date' || field.type === 'time') && (
          <input
            type={field.type}
            value={formData[field.key] || ''}
            onChange={e => handleField(field.key, e.target.value)}
            required={!field.optional}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/30 bg-slate-50"
          />
        )}

        {field.type === 'textarea' && (
          <textarea
            rows={3}
            placeholder={field.placeholder}
            value={formData[field.key] || ''}
            onChange={e => handleField(field.key, e.target.value)}
            required={!field.optional}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/30 bg-slate-50 placeholder-slate-400 resize-none"
          />
        )}

        {field.type === 'radio' && (
          <div className="grid grid-cols-2 gap-2">
            {field.options.map(opt => {
              const selected = formData[field.key] === opt
              return (
                <label
                  key={opt}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${selected
                    ? 'border-sky-600 bg-sky-50 text-sky-900'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                    }`}
                >
                  <input
                    type="radio"
                    name={field.key}
                    value={opt}
                    checked={selected}
                    onChange={() => handleField(field.key, opt)}
                    required
                    className="accent-sky-600 shrink-0"
                  />
                  <span>{opt}</span>
                </label>
              )
            })}
          </div>
        )}

        {field.type === 'radio-conditional' && (() => {
          const depVal = formData[field.dependsOn]
          const opts = depVal ? (field.conditionalOptions[depVal] || []) : []
          if (!depVal) {
            return (
              <p className="text-xs text-slate-400 italic px-3 py-2 bg-slate-50 rounded-xl border border-slate-200">
                Select Frequency first
              </p>
            )
          }
          return (
            <div className={`grid gap-2 ${opts.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {opts.map(opt => {
                const selected = formData[field.key] === opt
                return (
                  <label
                    key={opt}
                    className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${selected
                      ? 'border-sky-600 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                      }`}
                  >
                    <input
                      type="radio"
                      name={field.key}
                      value={opt}
                      checked={selected}
                      onChange={() => handleField(field.key, opt)}
                      required
                      className="accent-sky-600 shrink-0"
                    />
                    <span>{opt}</span>
                  </label>
                )
              })}
            </div>
          )
        })()}

        {field.type === 'pricing-display' && (() => {
          const effectiveDistance = formData.distance || userLocation?.distanceCategory || 'Within 20 KM'
          const price = getLongtermPrice(formData.frequency, formData.times, effectiveDistance)
          const isComplete = price !== null

          if (!isComplete) {
            return (
              <div className="rounded-2xl border-2 border-dashed border-sky-200 bg-sky-50/50 p-4 text-center">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-100 text-[11px] font-extrabold text-sky-800 uppercase tracking-wider mb-1.5">
                  <span>Agreement Pricing</span>
                </div>
                <p className="text-xs text-slate-500 font-medium max-w-xs mx-auto">
                  {!formData.frequency
                    ? 'Select your preferred Frequency above to view pricing'
                    : 'Select how many times per week/month'}
                </p>
              </div>
            )
          }

          return (
            <div className="rounded-2xl border-2 border-sky-400/50 bg-gradient-to-br from-sky-50 via-white to-emerald-50/50 p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-[10px] font-extrabold text-emerald-800 uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Estimated Agreement Rate</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-700 font-bold pt-0.5">
                    <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 shadow-2xs">
                      {formData.frequency}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 shadow-2xs">
                      {formData.times}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="px-2 py-0.5 rounded-md bg-white border border-sky-200 text-sky-800 font-extrabold shadow-2xs flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-sky-600" />
                      {userLocation?.name ? `${userLocation.name} (${effectiveDistance})` : effectiveDistance}
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-2xl sm:text-3xl font-black text-sky-800 tracking-tight leading-none">
                    <span className="text-xs font-bold text-sky-600 mr-1">LKR</span>
                    {price.toLocaleString()}
                  </div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mt-1">
                    {formData.frequency === 'Weekly' ? 'Monthly Contract Rate' : 'Per Month'}
                  </span>
                </div>
              </div>

              <div className="pt-2.5 border-t border-sky-100/80 flex items-center justify-between text-[11px] text-slate-500">
                <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  All cleaning chemicals &amp; equipment included
                </span>
                <span className="text-slate-400 font-medium">
                  {userLocation?.distanceKm ? `${userLocation.distanceKm} km from Hub` : 'Western Province'}
                </span>
              </div>
            </div>
          )
        })()}

        {field.type === 'customized-pricing-display' && (() => {
          const est = getCustomizedEstimate(formData.cleanersCount, formData.equipment)
          return (
            <div className="rounded-2xl border-2 border-sky-400/50 bg-gradient-to-br from-sky-50 via-white to-emerald-50/50 p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-[10px] font-extrabold text-emerald-800 uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Estimated Quotation</span>
                  </div>
                  <p className="text-xs text-slate-500 font-medium flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span className="font-semibold text-slate-700">
                      {userLocation?.name || district || 'Western Province'}
                    </span>
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-2xl sm:text-3xl font-black text-sky-800 tracking-tight leading-none">
                    <span className="text-xs font-bold text-sky-600 mr-1">LKR</span>
                    {est.total.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Itemized breakdown */}
              <div className="pt-2.5 border-t border-sky-100/80 text-xs space-y-1.5 text-slate-600">
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0" />
                    <span>
                      {est.cleanersCount} Cleaner{est.cleanersCount > 1 ? 's' : ''} with Chemicals &amp; Equipment
                      <span className="text-[11px] text-slate-400 ml-1">
                        ({est.cleanersCount} × LKR {est.ratePerCleaner.toLocaleString()}{est.cleanersCount > 5 ? ' - discount rate' : ''})
                      </span>
                    </span>
                  </span>
                  <span className="font-bold text-slate-800">LKR {est.cleanerTotal.toLocaleString()}</span>
                </div>

                {est.selectedEquipmentList.map(eq => (
                  <div key={eq.name} className="flex justify-between items-center text-sky-900 pl-3">
                    <span className="flex items-center gap-1.5">
                      <span className="w-1 h-1 rounded-full bg-sky-400 shrink-0" />
                      <span>
                        {eq.name}
                        <span className="text-[11px] text-slate-400 ml-1">
                          (×{eq.count} × LKR {eq.unitPrice.toLocaleString()})
                        </span>
                      </span>
                    </span>
                    <span className="font-semibold text-slate-700">+ LKR {eq.subtotal.toLocaleString()}</span>
                  </div>
                ))}

                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0" />
                    <span>Transport Fee</span>
                  </span>
                  <span className="font-bold text-slate-800">
                    + LKR {est.totalTransportRate.toLocaleString()}
                  </span>
                </div>

                <div className="flex justify-between items-center pt-1.5 border-t border-slate-100 text-[11px] text-slate-500">
                  <span>Service Fee</span>
                  <span className="font-semibold text-slate-700">+ LKR {est.margin.toLocaleString()}</span>
                </div>
              </div>
            </div>
          )
        })()}

        {field.type === 'select' && (
          <select
            value={formData[field.key] || ''}
            onChange={e => handleField(field.key, e.target.value)}
            required={!field.optional}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/30 bg-slate-50"
          >
            <option value="">— Select —</option>
            {field.options.map(opt => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        )}

        {field.type === 'equipment-counters' && (() => {
          const eqMap =
            formData[field.key] && typeof formData[field.key] === 'object' && !Array.isArray(formData[field.key])
              ? formData[field.key]
              : {}
          return (
            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {field.options.map(opt => {
                  const price = EQUIPMENT_PRICES[opt]
                  const qty = eqMap[opt] || 0
                  const active = qty > 0
                  return (
                    <div
                      key={opt}
                      className={`flex items-center justify-between gap-2 text-xs rounded-xl px-2.5 py-2 border transition-all shadow-2xs ${active
                        ? 'border-sky-500 bg-sky-50/70'
                        : 'border-slate-200/80 bg-white hover:border-slate-300'
                        }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-800 truncate">{opt}</div>
                        {price && (
                          <div className="text-[10px] font-extrabold text-sky-700">
                            LKR {price.toLocaleString()} / unit
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEquipmentCount(field.key, opt, -1)}
                          disabled={qty === 0}
                          aria-label={`Decrease ${opt}`}
                          className="w-6 h-6 rounded-md bg-white border border-slate-300 text-slate-700 font-extrabold hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                        >−</button>
                        <span className={`w-5 text-center text-xs font-extrabold ${active ? 'text-sky-800' : 'text-slate-500'}`}>
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleEquipmentCount(field.key, opt, 1)}
                          aria-label={`Increase ${opt}`}
                          className="w-6 h-6 rounded-md bg-white border border-slate-300 text-slate-700 font-extrabold hover:bg-sky-50 hover:border-sky-400 flex items-center justify-center transition-colors cursor-pointer"
                        >+</button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })()}

        {field.type === 'counter' && (
          <div className="flex items-center gap-3 p-1.5 bg-slate-50 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => handleField(field.key, Math.max(1, (formData[field.key] || 1) - 1))}
              className="w-8 h-8 rounded-lg bg-white border border-slate-300 text-slate-800 font-extrabold hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
            >−</button>
            <span className="flex-1 text-center text-base font-extrabold text-slate-900">
              {formData[field.key] || 1}
            </span>
            <button
              type="button"
              onClick={() => handleField(field.key, (formData[field.key] || 1) + 1)}
              className="w-8 h-8 rounded-lg bg-white border border-slate-300 text-slate-800 font-extrabold hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
            >+</button>
          </div>
        )}
      </div>
    )
  }

  /* ─── RENDER ─── */
  return (
    <section
      id="home"
      className="relative min-h-[640px] lg:min-h-[720px] flex items-center overflow-hidden py-14 sm:py-18 lg:py-22"
      style={{
        backgroundImage: `linear-gradient(90deg, rgba(8,26,39,0.94) 0%, rgba(8,26,39,0.82) 42%, rgba(8,26,39,0.32) 50%, rgba(8,26,39,0.78) 72%, rgba(8,26,39,0.94) 100%), linear-gradient(180deg, rgba(8,26,39,0.45) 0%, transparent 22%, transparent 75%, rgba(8,26,39,0.85) 100%), url(${heroBgImg})`,
        backgroundPosition: '50% 20%',
        backgroundSize: 'cover',
        backgroundRepeat: 'no-repeat',
      }}
    >
      <div className="relative z-10 max-w-7xl mx-auto px-5 lg:px-8 w-full">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">

          {/* ── LEFT COLUMN ── */}
          <div className="lg:col-span-6 text-white">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-900/80 border border-emerald-400/50 text-emerald-300 text-xs font-extrabold uppercase tracking-wider mb-5 shadow-sm backdrop-blur-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>CLEAN SPACES. PROFESSIONAL CARE.</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.08] tracking-tight mb-5">
              Professional Cleaning Services for{' '}
              <span className="text-emerald-400 bg-gradient-to-r from-emerald-400 via-sky-300 to-sky-400 bg-clip-text text-transparent">
                Homes &amp; Businesses
              </span>
            </h1>

            <p className="text-slate-200 text-base sm:text-lg leading-relaxed mb-8 max-w-xl">
              Reliable, standardized and professional cleaning services in Sri Lanka for residential, commercial, hospital, hotel, restaurant and more.
            </p>

            <div className="flex flex-wrap items-center gap-4 mb-8">
              <button
                onClick={() => document.getElementById('quote-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                className="px-8 py-3.5 bg-sky-600 hover:bg-sky-500 text-white font-extrabold rounded-xl text-sm sm:text-base shadow-lg shadow-sky-600/30 hover:shadow-sky-500/40 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 flex items-center gap-2.5 cursor-pointer"
              >
                <span>Request a Quote</span>
                <ArrowRight className="w-5 h-5" />
              </button>

              <a
                href="tel:+94704906565"
                className="px-7 py-3.5 bg-white/10 hover:bg-white/20 text-white border border-white/40 font-bold rounded-xl text-sm sm:text-base backdrop-blur-xs transition-all flex items-center gap-2 cursor-pointer"
              >
                <Phone className="w-4 h-4 text-sky-400" />
                <span>Call 070 490 5655</span>
              </a>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2.5 text-xs sm:text-sm font-bold text-slate-200 pt-6 border-t border-white/15">
              {['Residential', 'Commercial', 'Hospital, Hotel & Restaurant'].map(t => (
                <div key={t} className="flex items-center gap-2">
                  <span className="text-emerald-400 font-extrabold text-base">✓</span>
                  <span>{t}</span>
                </div>
              ))}
            </div>
          </div>

          {/* ── RIGHT COLUMN: Quote Calculator ── */}
          <div className="lg:col-span-6" id="quote-card">
            <div className="bg-white rounded-[2rem] p-6 sm:p-7 shadow-2xl border border-slate-100 text-slate-900">

              {/* Progress bar */}
              <div className="flex items-center gap-1.5 mb-5">
                {stepLabels.map((_, i) => (
                  <div
                    key={i}
                    className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${i <= stepIndex ? 'bg-sky-600' : 'bg-slate-200'}`}
                  />
                ))}
              </div>

              {/* Back button */}
              {(step === 'location' || step === 'subservice' || step === 'form' || step === 'contact' || (step === 'done' && hasContact && !paymentResult?.paid)) && (
                <button onClick={goBack} className="flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-sky-600 mb-3 cursor-pointer transition-colors">
                  <ChevronLeft className="w-4 h-4" /> Back
                </button>
              )}

              {/* ── STEP 1: Category ── */}
              {step === 'category' && (
                <>
                  <h3 className="text-xl font-extrabold text-slate-900 mb-1">Book Your Service</h3>
                  <p className="text-xs text-slate-500 mb-5">Select your client type to get started</p>
                  <div className="grid grid-cols-2 gap-3 mb-6">
                    {CATEGORIES.map(cat => {
                      const active = category === cat.id
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => selectCategory(cat.id)}
                          className={`flex flex-col items-center gap-2 p-5 rounded-2xl border-2 transition-all cursor-pointer group ${active
                            ? 'border-sky-600 bg-sky-50 ring-1 ring-sky-600'
                            : 'border-slate-200 hover:border-sky-500 hover:bg-sky-50'
                            }`}
                        >
                          <span className="text-3xl">{cat.icon}</span>
                          <span className={`text-sm font-extrabold ${active ? 'text-sky-900' : 'text-slate-800 group-hover:text-sky-700'}`}>
                            {cat.label}
                          </span>
                          <span className="text-[11px] text-slate-500 text-center leading-snug">{cat.desc}</span>
                        </button>
                      )
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={confirmCategory}
                    disabled={!category}
                    className="w-full py-4 px-4 bg-sky-600 hover:bg-sky-500 disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none disabled:hover:translate-y-0 disabled:cursor-not-allowed text-white font-extrabold rounded-2xl shadow-lg shadow-sky-600/30 hover:shadow-sky-500/50 transition-all flex items-center justify-center gap-2 cursor-pointer hover:-translate-y-0.5 active:translate-y-0"
                  >
                    <span>Get a Quote</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              )}

              {/* ── STEP 2: Location ── */}
              {step === 'location' && (
                <>
                  <h3 className="text-xl font-extrabold text-slate-900 mb-0.5">Your Service Location</h3>
                  <p className="text-xs text-slate-500 mb-3.5">
                    Type your address or pin on the map to check service availability
                  </p>

                  <MapLocationPicker
                    initialLocation={userLocation}
                    onLocationSelect={(loc) => {
                      setUserLocation(loc)
                      setDistrict(loc.district)
                    }}
                    category={category}
                  />

                  <button
                    onClick={confirmLocation}
                    disabled={!userLocation}
                    className="w-full py-3.5 bg-sky-600 hover:bg-sky-500 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold rounded-2xl transition-all cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-sky-600/30 hover:shadow-sky-500/50 hover:-translate-y-0.5 active:translate-y-0 mt-3"
                  >
                    <span>{userLocation ? 'Continue to Packages' : 'Select Location to Continue'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              )}

              {/* ── STEP 3: Sub-service ── */}
              {step === 'subservice' && category && (
                <>
                  <h3 className="text-xl font-extrabold text-slate-900 mb-1">Select Service</h3>
                  <div className="flex items-center justify-between text-xs text-slate-600 mb-4 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                      <span className="font-bold text-slate-800 truncate">{userLocation?.name || district}</span>
                    </div>
                    <span className="text-[11px] text-slate-500 font-semibold shrink-0 ml-2">
                      {district}{userLocation?.province ? ` · ${userLocation.province}` : ''}
                    </span>
                  </div>
                  <div className="flex flex-col gap-3">
                    {SUB_SERVICES[category].map(sub => {
                      const blocked = sub.westernOnly && !isWestern
                      return (
                        <button
                          key={sub.id}
                          onClick={() => selectSubService(sub)}
                          disabled={blocked}
                          className={`flex items-start gap-3 p-4 rounded-2xl border-2 transition-all text-left group ${blocked
                            ? 'border-slate-100 bg-slate-50 cursor-not-allowed opacity-50'
                            : 'border-slate-200 hover:border-sky-500 hover:bg-sky-50 cursor-pointer'
                            }`}
                        >
                          <div className="flex-1">
                            <div className={`text-sm font-bold leading-snug ${blocked ? 'text-slate-400' : 'text-slate-800 group-hover:text-sky-700'}`}>
                              {sub.label}
                            </div>
                            {sub.westernOnly && (
                              <div className="text-[10px] mt-0.5 font-semibold text-amber-600">
                                Western Province only
                              </div>
                            )}
                            {!blocked && sub.requiresInspection && (
                              <div className="text-[10px] mt-0.5 font-semibold text-sky-600">
                                Requires site inspection
                              </div>
                            )}
                          </div>
                          {!blocked && <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-sky-500 mt-0.5 shrink-0" />}
                        </button>
                      )
                    })}
                  </div>
                </>
              )}

              {/* ── STEP 4: Form ── */}
              {step === 'form' && formDef && (
                <>
                  <h3 className="text-base font-extrabold text-slate-900 mb-0.5 leading-snug">{formDef.title}</h3>
                  <div className="flex items-center justify-between text-xs text-slate-600 mb-3 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                    <div className="flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                      <span className="font-semibold text-slate-800 truncate">{userLocation?.name || district}</span>
                      {formDef.isLongTerm && (
                        <span className="text-[11px] text-slate-500 shrink-0">({userLocation?.distanceKm || 0} km · {userLocation?.distanceCategory || 'Within 20 KM'})</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep('location')}
                      className="text-sky-600 hover:text-sky-700 font-bold text-[11px] shrink-0 ml-2 hover:underline cursor-pointer"
                    >
                      Change
                    </button>
                  </div>

                  {formDef.isInspection ? (
                    <div className="flex items-start gap-2.5 p-3 bg-sky-50 border border-sky-200 rounded-xl mb-3">
                      <ClipboardCheck className="w-4 h-4 text-sky-600 mt-0.5 shrink-0" />
                      <div className="text-xs leading-snug">
                        <div className="font-extrabold text-sky-900">Request a Site Inspection</div>
                        <div className="text-sky-800 mt-0.5">{formDef.note}</div>
                      </div>
                    </div>
                  ) : formDef.note ? (
                    <p className="text-xs font-semibold text-sky-700 mb-3">{formDef.note}</p>
                  ) : null}

                  <form
                    onSubmit={formDef.hasContactStep ? (e) => { e.preventDefault(); setStep('contact') } : handleSubmit}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
                  >
                    {formDef.fields.map(renderField)}

                    <button
                      type="submit"
                      className={`sm:col-span-2 w-full py-3.5 px-4 font-extrabold rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer hover:-translate-y-0.5 active:translate-y-0 mt-1 ${formDef.hasContactStep
                        ? 'bg-sky-600 hover:bg-sky-500 text-white shadow-sky-600/30 hover:shadow-sky-500/50'
                        : 'bg-[#25D366] hover:bg-[#20bd5a] text-white shadow-emerald-600/30 hover:shadow-emerald-500/50'
                        }`}
                    >
                      {!formDef.hasContactStep && <WhatsAppIcon className="w-5 h-5 shrink-0" />}
                      <span>
                        {formDef.hasContactStep
                          ? 'Next: Contact Details'
                          : formDef.isInspection
                            ? 'Request Inspection via WhatsApp'
                            : 'Send Booking via WhatsApp'}
                      </span>
                      {formDef.hasContactStep && <ArrowRight className="w-4 h-4" />}
                    </button>
                  </form>
                </>
              )}

              {/* ── STEP: Contact Details (when hasContactStep) ── */}
              {step === 'contact' && formDef && formDef.contactFields && (
                <>
                  <h3 className="text-base font-extrabold text-slate-900 mb-0.5 leading-snug">
                    {category === 'corporate' ? 'Company & Contact Details' : 'Contact Details'}
                  </h3>
                  <div className="flex items-center justify-between text-xs text-slate-600 mb-3 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                    <div className="flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                      <span className="font-semibold text-slate-800 truncate">{userLocation?.name || district}</span>
                      {formDef.isLongTerm && (
                        <span className="text-[11px] text-slate-500 shrink-0">({userLocation?.distanceKm || 0} km · {userLocation?.distanceCategory || 'Within 20 KM'})</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep('location')}
                      className="text-sky-600 hover:text-sky-700 font-bold text-[11px] shrink-0 ml-2 hover:underline cursor-pointer"
                    >
                      Change
                    </button>
                  </div>

                  {/* Selection Summary Pill */}
                  {formDef.isLongTerm && getLongtermPrice(formData.frequency, formData.times, formData.distance || userLocation?.distanceCategory) !== null && (
                    <div className="px-3.5 py-2 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 font-bold mb-3 flex items-center justify-between">
                      <span>{formData.frequency} · {formData.times} · {formData.distance || userLocation?.distanceCategory}</span>
                      <span className="font-extrabold text-sky-700">LKR {getLongtermPrice(formData.frequency, formData.times, formData.distance || userLocation?.distanceCategory).toLocaleString()}</span>
                    </div>
                  )}

                  {!formDef.isLongTerm && formData.cleanersCount && (() => {
                    const est = getCustomizedEstimate(formData.cleanersCount, formData.equipment)
                    return (
                      <div className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-sky-50 to-emerald-50/70 border border-sky-200 text-xs text-sky-950 font-semibold mb-3 space-y-1">
                        <div className="flex items-center justify-between">
                          <span>
                            {formData.cleanersCount} Cleaner{formData.cleanersCount > 1 ? 's' : ''}
                            {formData.date ? ` · ${formData.date}` : ''}
                            {formData.startTime ? ` (${formData.startTime})` : ''}
                          </span>
                          <span className="font-extrabold text-sky-800 text-sm">
                            LKR {est.total.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-600">
                          <span>
                            Transport Fee: LKR {est.totalTransportRate.toLocaleString()}
                            {est.totalEquipmentUnits > 0 ? ` · ${est.totalEquipmentUnits} equipment ${est.totalEquipmentUnits === 1 ? 'item' : 'items'}` : ''}
                          </span>
                          <span className="text-[10px] text-slate-500 font-medium">Incl. service fee</span>
                        </div>
                      </div>
                    )
                  })()}

                  <form onSubmit={handleSendQuotationAndContinue} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {formDef.contactFields.map(renderField)}

                    <button
                      type="submit"
                      disabled={emailStatus === 'sending'}
                      className="sm:col-span-2 w-full py-3.5 px-4 bg-sky-600 hover:bg-sky-500 disabled:bg-sky-400 text-white font-extrabold rounded-2xl shadow-lg shadow-sky-600/30 hover:shadow-sky-500/50 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed hover:-translate-y-0.5 active:translate-y-0 mt-1"
                    >
                      {emailStatus === 'sending' ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                          <span>Sending Quotation...</span>
                        </>
                      ) : (
                        <>
                          <Mail className="w-4 h-4 shrink-0" />
                          <span>Email Quotation &amp; Continue</span>
                          <ArrowRight className="w-4 h-4 shrink-0" />
                        </>
                      )}
                    </button>
                  </form>
                </>
              )}

              {/* ── STEP 5: Done / Payment & WhatsApp Confirmation ── */}
              {step === 'done' && (
                <div className="text-center py-4">
                  <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3 shadow-md shadow-emerald-500/10">
                    {isVerifyingPayment ? (
                      <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                    )}
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-900 mb-1">
                    {isVerifyingPayment
                      ? 'Verifying Payment...'
                      : paymentResult?.paid
                        ? 'Payment Confirmed & Booking Saved!'
                        : formDef?.isInspection
                          ? 'Inspection Request Sent!'
                          : 'Your Quotation Is Ready!'}
                  </h3>
                  <p className="text-xs text-slate-500 mb-3 leading-relaxed">
                    {paymentResult?.paid ? (
                      <>
                        Thank you{formData.name ? `, ${formData.name}` : ''}. Your online payment of{' '}
                        <span className="font-bold text-slate-800">
                          LKR {(paymentResult.amountLkr || 0).toLocaleString()}
                        </span>{' '}
                        is confirmed.
                      </>
                    ) : !formDef?.isInspection ? (
                      <>
                        Thank you{formData.name ? `, ${formData.name}` : ''}. Choose how you&apos;d like to confirm your booking below.
                      </>
                    ) : (
                      <>
                        Thank you{formData.name ? `, ${formData.name}` : ''}. Your details have been prepared for WhatsApp at{' '}
                        <a
                          href={getWhatsAppUrl()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-emerald-700 underline hover:text-emerald-800"
                        >
                          +94 71 156 9849
                        </a>.
                      </>
                    )}
                  </p>

                  {paymentError && (
                    <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 mb-3 text-left">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{paymentError}</span>
                    </div>
                  )}

                  {paymentResult && (
                    <div className={`text-left text-xs rounded-xl p-3 mb-3 border ${paymentResult.paid ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                      <div className="flex items-center justify-between font-extrabold">
                        <span>{paymentResult.paid ? 'Payment Status: PAID' : `Payment Status: ${paymentResult.paymentStatus || paymentResult.status}`}</span>
                        {paymentResult.mode === 'test' && (
                          <span className="px-2 py-0.5 rounded-full bg-white/80 border border-current text-[10px] uppercase">
                            Sandbox Mode
                          </span>
                        )}
                      </div>
                      {paymentResult.reference && (
                        <div className="text-[11px] mt-1">
                          Reference: <span className="font-bold">{paymentResult.reference}</span>
                        </div>
                      )}
                      {paymentResult.paymentId && (
                        <div className="text-[11px]">
                          Payment ID: <span className="font-mono">{paymentResult.paymentId}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {emailStatus === 'sent' && (
                    <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-xl px-3 py-2 mb-3">
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span>Quotation email sent{formData.email ? ` to ${formData.email}` : ''} &amp; our team.</span>
                    </div>
                  )}

                  <div className="text-left text-xs bg-slate-50 border border-slate-200 rounded-xl p-3.5 mb-4 space-y-1 text-slate-700">
                    <div><span className="font-bold">Type:</span> {category === 'residential' ? 'Residential' : 'Corporate'}</div>
                    {formData.companyName && <div><span className="font-bold">Company:</span> {formData.companyName}</div>}
                    {formData.role && <div><span className="font-bold">Authorized Person:</span> {formData.name} ({formData.role})</div>}
                    {!formData.role && formData.name && <div><span className="font-bold">Name:</span> {formData.name}</div>}
                    {formData.contact && <div><span className="font-bold">Contact:</span> {formData.contact}</div>}
                    {formData.email && <div><span className="font-bold">Email:</span> {formData.email}</div>}
                    <div>
                      <span className="font-bold">Service Location:</span> {userLocation?.name || district}
                      {formDef?.isLongTerm && ` (${userLocation?.distanceKm || 0} km · ${userLocation?.distanceCategory || 'Within 20 KM'})`}
                    </div>
                    <div><span className="font-bold">District / Province:</span> {district}{userLocation?.province ? ` (${userLocation.province})` : ''}</div>
                    {formDef && <div><span className="font-bold">Package:</span> {formDef.title}</div>}
                    {formData.date && (
                      <div>
                        <span className="font-bold">{formDef?.isInspection ? 'Inspection Date:' : 'Cleaning Date:'}</span> {formData.date}
                        {formData.startTime ? ` at ${formData.startTime}` : formData.time ? ` at ${formData.time}` : ''}
                      </div>
                    )}
                    {formData.cleanersCount && <div><span className="font-bold">Cleaners:</span> {formData.cleanersCount}</div>}
                    {formData.propertyDetails && <div><span className="font-bold">{category === 'corporate' ? 'Premises Details:' : 'Property Details:'}</span> {formData.propertyDetails}</div>}
                    {formatEquipmentSummary(formData.equipment) && (
                      <div><span className="font-bold">Equipment:</span> {formatEquipmentSummary(formData.equipment)}</div>
                    )}
                    {formData.instructions && (
                      <div className="pt-1 border-t border-slate-200 mt-1">
                        <span className="font-bold">Scope / Special Requests:</span>
                        <p className="italic text-slate-600 whitespace-pre-wrap">{formData.instructions}</p>
                      </div>
                    )}
                    {formDef?.isLongTerm && getLongtermPrice(formData.frequency, formData.times, formData.distance || userLocation?.distanceCategory) !== null && (
                      <div className="pt-1 text-sky-700 font-extrabold">
                        Estimated Rate: LKR {getLongtermPrice(formData.frequency, formData.times, formData.distance || userLocation?.distanceCategory).toLocaleString()}
                      </div>
                    )}
                    {!formDef?.isLongTerm && !formDef?.isInspection && formData.cleanersCount && (() => {
                      const est = getCustomizedEstimate(formData.cleanersCount, formData.equipment)
                      return (
                        <div className="pt-2 border-t border-slate-200 space-y-1">
                          <div className="flex items-center justify-between text-sky-800 font-black text-sm">
                            <span>Estimated Total:</span>
                            <span>LKR {est.total.toLocaleString()}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 space-y-0.5">
                            <div>• Cleaners ({est.cleanersCount} × LKR {est.ratePerCleaner.toLocaleString()}): LKR {est.cleanerTotal.toLocaleString()}</div>
                            {est.equipmentTotal > 0 && <div>• Equipment ({est.totalEquipmentUnits} {est.totalEquipmentUnits === 1 ? 'unit' : 'units'}): LKR {est.equipmentTotal.toLocaleString()}</div>}
                            <div>• Transport Fee: LKR {est.totalTransportRate.toLocaleString()}</div>
                            <div>• Service Fee: LKR {est.margin.toLocaleString()}</div>
                          </div>
                        </div>
                      )
                    })()}
                  </div>

                  {!formDef?.isInspection && !paymentResult?.paid ? (
                    <div className="flex flex-col gap-2.5 mb-2.5">
                      <button
                        type="button"
                        onClick={handlePayOnline}
                        disabled={isStartingPayment}
                        className="w-full py-3.5 px-4 bg-sky-600 hover:bg-sky-500 disabled:bg-sky-400 text-white font-extrabold rounded-2xl shadow-lg shadow-sky-600/30 hover:shadow-sky-500/50 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed text-sm hover:-translate-y-0.5 active:translate-y-0"
                      >
                        {isStartingPayment ? (
                          <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                        ) : (
                          <CreditCard className="w-5 h-5 shrink-0" />
                        )}
                        <span>{isStartingPayment ? 'Connecting to Payments.lk...' : 'Pay Online (Card / LankaQR)'}</span>
                      </button>

                      <a
                        href={getWhatsAppUrl()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-3.5 px-4 bg-[#25D366] hover:bg-[#20bd5a] text-white font-extrabold rounded-2xl shadow-lg shadow-emerald-600/30 hover:shadow-emerald-500/50 transition-all flex items-center justify-center gap-2 cursor-pointer text-sm hover:-translate-y-0.5 active:translate-y-0"
                      >
                        <WhatsAppIcon className="w-5 h-5" />
                        <span>Book via WhatsApp (+94 71 156 9849)</span>
                      </a>
                    </div>
                  ) : (
                    <a
                      href={getWhatsAppUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3.5 px-4 bg-[#25D366] hover:bg-[#20bd5a] text-white font-extrabold rounded-2xl shadow-lg shadow-emerald-600/30 hover:shadow-emerald-500/50 transition-all flex items-center justify-center gap-2 cursor-pointer text-sm mb-2.5 hover:-translate-y-0.5 active:translate-y-0"
                    >
                      <WhatsAppIcon className="w-5 h-5" />
                      <span>Send via WhatsApp (+94 71 156 9849)</span>
                    </a>
                  )}

                  <button
                    onClick={reset}
                    className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl transition-all cursor-pointer text-xs"
                  >
                    New Request
                  </button>
                </div>
              )}

            </div>
          </div>

        </div>
      </div>
    </section>
  )
}
