import { useState } from 'react'
import { ExternalLink, ZoomIn, X } from 'lucide-react'
import letterImg from '../assets/testimonial_letter.jpg'

const FACEBOOK_SHARE_URL = 'https://web.facebook.com/share/v/1aJU2SVxLC/'
const FACEBOOK_EMBED_URL =
  'https://www.facebook.com/plugins/video.php?href=' +
  encodeURIComponent('https://www.facebook.com/reel/1675033744213271/') +
  '&show_text=false&width=340&height=510'

export default function Testimonials() {
  const [isLetterOpen, setIsLetterOpen] = useState(false)

  return (
    <section id="testimonials" className="py-14 sm:py-16 bg-white">
      <div className="max-w-4xl mx-auto px-5">
        {/* Section Header */}
        <div className="text-center mb-8">
          <p className="text-xs font-bold uppercase tracking-widest text-sky-600 mb-1.5">
            Testimonials
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            What Our Customers Say
          </h2>
        </div>

        {/* Matched 2-Column Portrait Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-start justify-items-center max-w-[720px] mx-auto">
          {/* Card 1: Facebook Video Review */}
          <div className="w-full max-w-[340px] rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
            <div className="relative w-full aspect-[2/3] bg-slate-950 overflow-hidden">
              <iframe
                src={FACEBOOK_EMBED_URL}
                title="Safeguard Cleaning Services Customer Testimonial Video"
                className="w-full h-full border-0"
                allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                allowFullScreen
                loading="lazy"
              />
            </div>
            <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">Customer Video Review</span>
              <a
                href={FACEBOOK_SHARE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-700 hover:underline"
              >
                <span>Facebook</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Card 2: Signed Appreciation Letter */}
          <div className="w-full max-w-[340px] rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
            <button
              type="button"
              onClick={() => setIsLetterOpen(true)}
              className="group block w-full aspect-[2/3] overflow-hidden bg-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-inset focus:ring-sky-500"
              aria-label="View full appreciation letter"
            >
              <img
                src={letterImg}
                alt="Appreciation and Recommendation letter signed by A. Narangoda for Safeguard Cleaning Services"
                className="w-full h-full object-cover block transition-transform duration-300 group-hover:scale-[1.015]"
              />
            </button>
            <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">A. Narangoda</span>
              <button
                type="button"
                onClick={() => setIsLetterOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-700 hover:underline cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span>View Full</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox Modal for Full Letter */}
      {isLetterOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsLetterOpen(false)}
        >
          <div
            className="relative max-w-2xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsLetterOpen(false)}
              aria-label="Close letter preview"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={letterImg}
              alt="Appreciation and Recommendation letter signed by A. Narangoda"
              className="w-full max-h-[85vh] object-contain bg-white"
            />
          </div>
        </div>
      )}
    </section>
  )
}
