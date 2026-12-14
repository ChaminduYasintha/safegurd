import { useState } from 'react'
import { Phone, MessageCircle, Clock, MapPin, Mail, Send, CheckCircle2, Loader2 } from 'lucide-react'
import {
  formatSriLankanPhone,
  isValidSriLankanPhone,
  SL_PHONE_PATTERN,
  SL_PHONE_ERROR_MESSAGE,
  getFieldHistory,
  saveFieldHistoryValue,
  saveFormHistoryBatch,
} from '../utils/formHelpers'

export default function Contact() {
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitWarning, setSubmitWarning] = useState('')
  const [fieldHistory, setFieldHistory] = useState(() => getFieldHistory())
  const [phoneError, setPhoneError] = useState('')
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    subject: '',
    message: '',
  })

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!isValidSriLankanPhone(formData.phone)) {
      setPhoneError(SL_PHONE_ERROR_MESSAGE)
      return
    }
    setPhoneError('')
    setSubmitWarning('')
    setFieldHistory(
      saveFormHistoryBatch({
        name: formData.name,
        contact: formData.phone,
        email: formData.email,
      })
    )

    setSubmitting(true)
    try {
      const res = await fetch('/api/send-contact.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim(),
          subject: formData.subject.trim(),
          message: formData.message.trim(),
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.ok || data?.sent === false) {
        setSubmitWarning(
          'We could not deliver your email right now. Please try again or call us at 070 490 5655.'
        )
      }
    } catch {
      setSubmitWarning(
        'We could not deliver your email right now. Please try again or call us at 070 490 5655.'
      )
    } finally {
      setSubmitting(false)
      setSubmitted(true)
    }
  }

  const handleReset = () => {
    setSubmitted(false)
    setSubmitWarning('')
    setPhoneError('')
    setFormData({
      name: '',
      phone: '',
      email: '',
      subject: '',
      message: '',
    })
  }

  return (
    <section id="contact" className="py-24 bg-slate-50 relative border-t border-slate-200/60">
      <div className="max-w-7xl mx-auto px-5 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 text-sky-700 text-xs font-extrabold uppercase tracking-widest mb-3 border border-sky-200">
            <Mail className="w-3.5 h-3.5" />
            <span>Get In Touch</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight mb-4">
            Contact Us
          </h2>
          <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
            Have a question or need assistance? Reach out to our team directly or send us a message below.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-10">
          {/* Left Column — Contact Information & Map */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-md">
              <h3 className="text-xl font-extrabold text-slate-900 mb-6">
                Safeguard Cleaning Services (Pvt) Ltd
              </h3>

              <div className="space-y-5">
                {/* Phones */}
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Hotline Numbers
                    </div>
                    <a
                      href="tel:+94704906565"
                      className="block text-slate-900 font-extrabold text-base hover:text-sky-600 transition-colors"
                    >
                      070 490 5655
                    </a>
                    <div className="text-slate-600 text-sm font-semibold mt-0.5">
                      070 330 56 50 &bull; 077 530 56 50
                    </div>
                  </div>
                </div>

                {/* WhatsApp */}
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      WhatsApp Support
                    </div>
                    <a
                      href="https://wa.me/94775305650"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-slate-900 font-extrabold text-base hover:text-emerald-600 transition-colors"
                    >
                      +94 77 530 5650
                    </a>
                  </div>
                </div>

                {/* Email */}
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Email Address
                    </div>
                    <a
                      href="mailto:sameerasellapperuma@gmail.com"
                      className="block text-slate-900 font-semibold text-sm hover:text-indigo-600 transition-colors break-all"
                    >
                      sameerasellapperuma@gmail.com
                    </a>
                  </div>
                </div>

                {/* Location */}
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Head Office
                    </div>
                    <div className="text-slate-900 font-bold text-sm leading-snug">
                      14/1/A, Kandy Road, Kadawatha, Sri Lanka
                    </div>
                  </div>
                </div>

                {/* Hours */}
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Service Hours
                    </div>
                    <div className="text-slate-900 font-bold text-sm">
                      Monday &ndash; Sunday: 7:00 AM &ndash; 7:00 PM
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Embedded Google Map */}
            <div className="rounded-3xl overflow-hidden shadow-md border border-slate-200/80 bg-white h-64">
              <iframe
                title="Safeguard Cleaning Services Kadawatha Location"
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3960.2285145620953!2d79.94825947475765!3d6.982329993018596!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3ae257f867c29e61%3A0x6d092d6e3c5ec4f0!2sKadawatha!5e0!3m2!1sen!2slk!4v1700000000000!5m2!1sen!2slk"
                width="100%"
                height="100%"
                style={{ border: 0 }}
                allowFullScreen=""
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>

          {/* Right Column — Contact Us Form */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-3xl p-8 sm:p-10 border border-slate-200/80 shadow-xl">
              <h3 className="text-2xl font-extrabold text-slate-900 mb-2">
                Contact Us
              </h3>
              <p className="text-slate-600 text-sm mb-8">
                Have a question, feedback, or inquiry? Send us a message and our team will get back to you promptly.
              </p>

              {submitted ? (
                <div className="p-8 rounded-2xl bg-emerald-50 border border-emerald-200 text-center animate-in fade-in">
                  <div className="w-16 h-16 rounded-full bg-emerald-500 text-white mx-auto flex items-center justify-center mb-4 shadow-lg shadow-emerald-500/30">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h4 className="text-xl font-extrabold text-emerald-950 mb-2">
                    Message Sent Successfully!
                  </h4>
                  <p className="text-sm text-emerald-800 max-w-md mx-auto mb-4">
                    Thank you, <span className="font-bold">{formData.name}</span>. A Safeguard representative will call or WhatsApp you at <span className="font-bold">{formData.phone}</span> shortly.
                  </p>
                  {submitWarning && (
                    <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 max-w-md mx-auto mb-5">
                      {submitWarning}
                    </p>
                  )}
                  <div className="flex justify-center mt-2">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="px-6 py-3 bg-white hover:bg-slate-100 text-slate-700 font-bold rounded-xl text-sm border border-slate-300 inline-flex items-center justify-center cursor-pointer"
                    >
                      Send Another Message
                    </button>
                  </div>
                </div>
              ) : (
                <form autoComplete="on" onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="contact-name" className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-2">
                        Full Name *
                      </label>
                      <input
                        id="contact-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        list={(fieldHistory.name || []).length > 0 ? 'contact-history-name' : undefined}
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        onBlur={(e) => {
                          const val = e.target.value.trim()
                          if (val) setFieldHistory(saveFieldHistoryValue('name', val))
                        }}
                        placeholder="e.g. Priyantha Silva"
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all"
                      />
                      {(fieldHistory.name || []).length > 0 && (
                        <datalist id="contact-history-name">
                          {fieldHistory.name.map(item => (
                            <option key={item} value={item} />
                          ))}
                        </datalist>
                      )}
                    </div>

                    <div>
                      <label htmlFor="contact-phone" className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-2">
                        Phone Number *
                      </label>
                      <input
                        id="contact-phone"
                        name="tel"
                        type="tel"
                        autoComplete="tel"
                        inputMode="tel"
                        maxLength={15}
                        pattern={SL_PHONE_PATTERN}
                        title={SL_PHONE_ERROR_MESSAGE}
                        list={(fieldHistory.contact || []).length > 0 ? 'contact-history-phone' : undefined}
                        required
                        value={formData.phone}
                        onChange={(e) => {
                          const formatted = formatSriLankanPhone(e.target.value)
                          if (phoneError && (!formatted || isValidSriLankanPhone(formatted))) {
                            setPhoneError('')
                          }
                          setFormData({ ...formData, phone: formatted })
                        }}
                        onBlur={(e) => {
                          const val = e.target.value.trim()
                          if (val && !isValidSriLankanPhone(val)) {
                            setPhoneError(SL_PHONE_ERROR_MESSAGE)
                            return
                          }
                          setPhoneError('')
                          if (val) setFieldHistory(saveFieldHistoryValue('contact', val))
                        }}
                        placeholder="07X XXX XXXX"
                        className={`w-full px-4 py-3 rounded-xl border bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:border-transparent transition-all ${
                          phoneError ? 'border-red-400 focus:ring-red-500/30' : 'border-slate-300 focus:ring-sky-500'
                        }`}
                      />
                      {(fieldHistory.contact || []).length > 0 && (
                        <datalist id="contact-history-phone">
                          {fieldHistory.contact.map(item => (
                            <option key={item} value={item} />
                          ))}
                        </datalist>
                      )}
                      {phoneError && (
                        <p className="mt-1 text-xs font-semibold text-red-600">{phoneError}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="contact-email" className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-2">
                        Email Address (Optional)
                      </label>
                      <input
                        id="contact-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        list={(fieldHistory.email || []).length > 0 ? 'contact-history-email' : undefined}
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        onBlur={(e) => {
                          const val = e.target.value.trim()
                          if (val) setFieldHistory(saveFieldHistoryValue('email', val))
                        }}
                        placeholder="yourname@gmail.com"
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all"
                      />
                      {(fieldHistory.email || []).length > 0 && (
                        <datalist id="contact-history-email">
                          {fieldHistory.email.map(item => (
                            <option key={item} value={item} />
                          ))}
                        </datalist>
                      )}
                    </div>

                    <div>
                      <label htmlFor="contact-subject" className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-2">
                        Subject *
                      </label>
                      <input
                        id="contact-subject"
                        name="subject"
                        type="text"
                        required
                        value={formData.subject}
                        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                        placeholder="e.g. General Inquiry, Feedback, Service Question"
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="contact-message" className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-2">
                      Message *
                    </label>
                    <textarea
                      id="contact-message"
                      name="message"
                      rows={5}
                      required
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder="Write your message here..."
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all resize-y"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-4 px-6 bg-sky-600 hover:bg-sky-500 disabled:bg-sky-400 text-white font-extrabold rounded-xl shadow-lg shadow-sky-600/30 hover:shadow-sky-500/40 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed hover:-translate-y-0.5 active:translate-y-0"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sending Message...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>Send Message</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
