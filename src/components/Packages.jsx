import { useState } from 'react'
import { Check, Sparkles, ArrowRight, Home, Building2, Wrench, MapPin, ClipboardCheck, Calculator } from 'lucide-react'

const EQUIPMENT_LIST = [
  'Vacuum Cleaner',
  'Scrubbing Machine',
  'High-Pressure Cleaning Machine',
  'Sofa Shampoo Cleaning Machine',
  'Steam Cleaning Machine',
  'Grass Cutting Machine',
  'Ladder',
]

const PACKAGE_GROUPS = {
  residential: {
    label: 'Residential',
    subtitle: 'Homes, villas & apartments',
    packages: [
      {
        coverage: 'Western Province Only',
        typeTag: 'Instant Online Quote',
        name: 'Customized Cleaning Package',
        description:
          'Flexible on-demand home cleaning tailored to your property size, crew count, and equipment needs.',
        features: [
          'Selectable number of professional cleaners (volume discount for 6+ cleaners)',
          'Cleaning chemicals & standard tools included',
          'Optional add-on equipment with customizable unit quantities',
          'Choose your cleaning date, arrival time & specific scope of work',
          'Instant quote emailed to you with Online Payment (Card / LankaQR) or WhatsApp booking',
        ],
        quoteMode: 'Instant Quotation · Calculated in Booking Form',
        ctaLabel: 'Get Instant Quote',
        popular: true,
        badgeColor: 'text-sky-700 bg-sky-50 border-sky-200',
      },
      {
        coverage: 'Islandwide',
        typeTag: 'Site Inspection Required',
        name: 'Full House Deep Cleaning',
        description:
          'Intensive top-to-bottom deep cleaning for homes, villas, and apartments across Sri Lanka.',
        features: [
          'Compulsory on-site inspection prior to issuing a final quotation',
          'Customized deep-cleaning checklist for bedrooms, kitchens, washrooms & living areas',
          'Heavy-duty sanitization equipment and trained specialists',
          'Choose your preferred inspection date and time',
          'Available in all provinces across Sri Lanka',
        ],
        quoteMode: 'Custom Quotation · After Compulsory Site Inspection',
        ctaLabel: 'Request Site Inspection',
        popular: false,
        badgeColor: 'text-indigo-700 bg-indigo-50 border-indigo-200',
        isInspection: true,
      },
      {
        coverage: 'Western Province Only',
        typeTag: 'Recurring Plans',
        name: 'Long-Term Cleaning Agreement',
        description:
          'Ongoing scheduled cleaning contracts for hassle-free home maintenance.',
        features: [
          'Weekly Plans: Once a Week, Twice a Week, or Three Times a Week',
          'Monthly Plans: Once a Month or Twice a Month',
          'All cleaning chemicals & standard equipment included on every visit',
          'Location-based contract tiers (within & beyond 20 km from our Kadawatha hub)',
          'Instant quote emailed with Online Payment or WhatsApp confirmation',
        ],
        quoteMode: 'Instant Agreement Rate · Weekly & Monthly Options',
        ctaLabel: 'Get Contract Quote',
        popular: false,
        badgeColor: 'text-emerald-700 bg-emerald-50 border-emerald-200',
      },
    ],
  },
  corporate: {
    label: 'Corporate',
    subtitle: 'Offices, shops & facilities',
    packages: [
      {
        coverage: 'Western Province Only',
        typeTag: 'Instant Online Quote',
        name: 'Customized Cleaning Package',
        description:
          'Flexible on-demand cleaning for offices, retail spaces, and commercial facilities.',
        features: [
          'Selectable number of professional cleaners (volume discount for 6+ cleaners)',
          'Commercial-grade chemicals & standard tools included',
          'Optional heavy & specialized machines with customizable unit quantities',
          'Specify premises size, arrival time & custom commercial scope of work',
          'Instant quote emailed with Online Payment (Card / LankaQR) or WhatsApp booking',
        ],
        quoteMode: 'Instant Quotation · Calculated in Booking Form',
        ctaLabel: 'Get Instant Quote',
        popular: true,
        badgeColor: 'text-sky-700 bg-sky-50 border-sky-200',
      },
      {
        coverage: 'Islandwide',
        typeTag: 'Site Inspection Required',
        name: 'Full Premises Deep Cleaning',
        description:
          'Thorough deep cleaning and sanitization for offices, shops, hotels, hospitals, and large facilities.',
        features: [
          'Compulsory on-site inspection before providing a final quotation',
          'Tailored plan covering workspaces, common areas, floors & washrooms',
          'Choose your preferred inspection date and day of the week',
          'Commercial-grade equipment and supervised cleaning teams',
          'Available islandwide across all districts in Sri Lanka',
        ],
        quoteMode: 'Custom Quotation · After Compulsory Site Inspection',
        ctaLabel: 'Request Site Inspection',
        popular: false,
        badgeColor: 'text-indigo-700 bg-indigo-50 border-indigo-200',
        isInspection: true,
      },
      {
        coverage: 'Islandwide',
        typeTag: 'Site Inspection Required',
        name: 'Long-Term Cleaning Agreement',
        description:
          'Dedicated recurring janitorial and facility maintenance agreements for businesses.',
        features: [
          'Compulsory site inspection to assess premises & build a custom contract',
          'Flexible recurring schedules designed around your operating hours',
          'Consistent, trained staff with chemicals & equipment supplied',
          'Authorized corporate contact & dedicated account coordination',
          'Available for corporate premises across Sri Lanka',
        ],
        quoteMode: 'Custom Contract · After Compulsory Site Inspection',
        ctaLabel: 'Request Site Inspection',
        popular: false,
        badgeColor: 'text-emerald-700 bg-emerald-50 border-emerald-200',
        isInspection: true,
      },
    ],
  },
}

export default function Packages({ onBookNow }) {
  const [activeTab, setActiveTab] = useState('residential')
  const currentGroup = PACKAGE_GROUPS[activeTab]

  return (
    <section id="packages" className="py-24 bg-slate-50 relative border-y border-slate-200/60">
      <div className="max-w-7xl mx-auto px-5 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 text-sky-700 text-xs font-extrabold uppercase tracking-widest mb-3 border border-sky-200">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Flexible Service Options</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight mb-4">
            Cleaning Packages
          </h2>
          <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
            Explore our Residential and Corporate packages. Customize crew size, equipment, and schedule in our booking calculator for an instant tailored quotation.
          </p>
        </div>

        {/* Category Switcher (Residential / Corporate) */}
        <div className="flex justify-center mb-12">
          <div className="inline-grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-white border border-slate-200 shadow-sm">
            {[
              { id: 'residential', label: 'Residential', desc: 'Homes, villas & apartments', Icon: Home },
              { id: 'corporate', label: 'Corporate', desc: 'Offices, shops & facilities', Icon: Building2 },
            ].map(({ id, label, desc, Icon }) => {
              const active = activeTab === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-2.5 px-4 sm:px-6 py-2.5 rounded-xl text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-sky-600 text-white shadow-md shadow-sky-600/25'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-sky-100' : 'text-sky-600'}`} />
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold leading-tight">{label}</div>
                    <div className={`text-[10px] hidden sm:block ${active ? 'text-sky-100' : 'text-slate-500'}`}>
                      {desc}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Packages Grid */}
        <div className="grid gap-8 lg:grid-cols-3 items-stretch">
          {currentGroup.packages.map((pkg) => (
            <div
              key={`${activeTab}-${pkg.name}`}
              className={`relative rounded-3xl p-8 flex flex-col justify-between transition-all duration-300 ${
                pkg.popular
                  ? 'bg-white shadow-2xl border-2 border-sky-500 lg:-translate-y-2'
                  : 'bg-white shadow-md border border-slate-200/80 hover:shadow-xl hover:border-slate-300'
              }`}
            >
              {pkg.popular && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 bg-sky-600 text-white text-xs font-extrabold rounded-full shadow-md uppercase tracking-wider">
                  Most Popular
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider border ${pkg.badgeColor}`}
                  >
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span>{pkg.coverage}</span>
                  </span>
                  <span className="inline-block text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                    {pkg.typeTag}
                  </span>
                </div>

                <h3 className="text-2xl font-extrabold text-slate-900 mb-2">
                  {pkg.name}
                </h3>
                <p className="text-slate-600 text-sm leading-relaxed mb-6">
                  {pkg.description}
                </p>

                {/* Features list */}
                <div className="space-y-3 mb-8">
                  {pkg.features.map((feat) => (
                    <div key={feat} className="flex items-start gap-3">
                      <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-sm font-medium text-slate-700">
                        {feat}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="pt-5 border-t border-slate-100 mb-5">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                    {pkg.isInspection ? (
                      <ClipboardCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                    ) : (
                      <Calculator className="w-4 h-4 text-sky-600 shrink-0" />
                    )}
                    <span>{pkg.quoteMode}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onBookNow?.(pkg.name)}
                  className={`w-full py-3.5 px-6 rounded-xl font-bold text-sm transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-md ${
                    pkg.popular
                      ? 'bg-sky-600 hover:bg-sky-500 text-white shadow-sky-600/30 hover:shadow-sky-600/50 hover:-translate-y-0.5'
                      : 'bg-slate-900 hover:bg-slate-800 text-white shadow-slate-900/20 hover:-translate-y-0.5'
                  }`}
                >
                  <span>{pkg.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Available Add-On Equipment Bar */}
        <div className="mt-12 rounded-3xl bg-white border border-slate-200/80 shadow-sm p-6 sm:p-7">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center shrink-0">
                <Wrench className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Available Add-On Equipment (Customized Packages)
                </h3>
                <p className="text-xs text-slate-500">
                  Select exact unit quantities for any specialized machine directly inside the quote calculator.
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {EQUIPMENT_LIST.map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0" />
                <span>{item}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
