import { FOUNDER_INFO, FOUNDER_PHOTO_URL } from '../data/collections';

interface FounderSectionProps {
  onEnterBoutique: () => void;
}

export function FounderSection({ onEnterBoutique }: FounderSectionProps) {
  return (
    <section id="fondatrice" className="border-b border-[#1A1410]/10 bg-[#EFE8DC]/55">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 py-16 md:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          {/* Founder Portrait — Strictly uses ONLY Aichatou Mahaman's unique portrait */}
          <div className="lg:col-span-6">
            <div className="rounded-xl overflow-hidden bg-[#EFE8DC] border border-[#1A1410]/12">
              <img
                src={FOUNDER_PHOTO_URL}
                alt="Aichatou Mahaman, fondatrice de Maison TALLIT"
                className="w-full aspect-[4/3] object-cover object-top"
              />
            </div>
          </div>

          {/* Authentic Founder Biography */}
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-2">
              <p className="text-xs tracking-[0.14em] text-[#9E7B42] font-semibold">
                Fondatrice
              </p>
              <h2 className="font-serif text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.08] font-semibold text-[#1A1410]">
                {FOUNDER_INFO.name}
              </h2>
              <p className="text-sm font-medium text-[#2C241C]">
                {FOUNDER_INFO.role}
              </p>
            </div>

            <div className="space-y-3.5 text-[15px] leading-[1.7] text-[#6B5E51]">
              {FOUNDER_INFO.paragraphs.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>

            <div className="pt-3 border-t border-[#1A1410]/10 flex flex-wrap items-center justify-between gap-4">
              <p className="font-serif italic text-xl text-[#1A1410]">
                Aichatou Mahaman — Maison TALLIT
              </p>
              <button
                type="button"
                onClick={onEnterBoutique}
                className="text-xs font-semibold tracking-wider text-[#9E7B42] hover:text-[#1A1410] transition-colors underline underline-offset-4 cursor-pointer"
              >
                Découvrir la collection →
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
