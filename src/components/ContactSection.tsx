import { MessageCircle } from 'lucide-react';
import { BRAND_CONTACT, buildWhatsappOrderUrl } from '../data/collections';

export function ContactSection() {
  return (
    <section id="contact" className="bg-[#1A1410] text-[#FAF7F2]">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 py-16 md:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2">
              <p className="text-xs tracking-[0.14em] text-[#C4A46A] font-semibold">
                Contact
              </p>
              <h2 className="font-serif text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.08] font-semibold text-[#FAF7F2]">
                Parlons de votre pièce
              </h2>
            </div>

            <dl className="divide-y divide-[#FAF7F2]/12 border-y border-[#FAF7F2]/12 text-sm">
              <div className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-xs tracking-wider text-[#C4A46A] font-medium">Email</dt>
                <dd>
                  <a
                    href={`mailto:${BRAND_CONTACT.email}`}
                    className="hover:text-[#C4A46A] transition-colors"
                  >
                    {BRAND_CONTACT.email}
                  </a>
                </dd>
              </div>
              <div className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-xs tracking-wider text-[#C4A46A] font-medium">Téléphone</dt>
                <dd className="tabular-nums">{BRAND_CONTACT.phoneDisplay}</dd>
              </div>
              <div className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-xs tracking-wider text-[#C4A46A] font-medium">Instagram</dt>
                <dd>{BRAND_CONTACT.instagram}</dd>
              </div>
              <div className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-xs tracking-wider text-[#C4A46A] font-medium">Base</dt>
                <dd>{BRAND_CONTACT.location}</dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-5">
            <div className="p-8 rounded-xl bg-[#2C241C] border border-[#FAF7F2]/12 space-y-5">
              <h3 className="font-serif text-3xl font-semibold text-[#FAF7F2]">
                Précommander
              </h3>
              <p className="text-sm leading-relaxed text-[#EFE8DC]/80">
                Indiquez le modèle souhaité et la couleur. Notre équipe vous répond directement
                sur WhatsApp pour confirmer votre pièce de la collection Héritage — Zinder.
              </p>
              <a
                href={buildWhatsappOrderUrl(
                  'Bonjour Maison TALLIT, je suis intéressé(e) par la collection Héritage Zinder.',
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-xs font-semibold tracking-wider bg-[#9E7B42] text-white rounded-md hover:bg-[#C4A46A] hover:text-[#1A1410] transition-colors min-h-[44px]"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Écrire sur WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
