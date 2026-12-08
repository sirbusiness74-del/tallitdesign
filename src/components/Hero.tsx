import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { HERO_PHOTO_URL } from '../data/collections';

interface HeroProps {
  onEnterBoutique: () => void;
  onOpenFounder: () => void;
}

export function Hero({ onEnterBoutique, onOpenFounder }: HeroProps) {
  return (
    <section
      id="accueil"
      className="relative min-h-[calc(100vh-4rem)] flex items-end overflow-hidden bg-[#1A1410] text-[#FAF7F2]"
    >
      {/* Unique Hero Campaign Image — Never repeated elsewhere */}
      <img
        src={HERO_PHOTO_URL}
        alt="Maison TALLIT — Collection Héritage Zinder présentée devant les façades en terre ocre"
        className="absolute inset-0 w-full h-full object-cover object-center"
      />

      {/* Measured contrast scrim for WCAG AA legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#1A1410]/92 via-[#1A1410]/48 to-[#1A1410]/20"
      />

      <div className="relative z-10 w-full max-w-[1200px] mx-auto px-6 md:px-10 py-14 md:py-20">
        <div className="max-w-2xl space-y-5">
          <p className="text-xs tracking-[0.18em] text-[#C4A46A] font-medium">
            Collection Héritage — Zinder
          </p>

          <h1 className="font-serif text-[clamp(2.4rem,4.8vw,4.1rem)] leading-[1.04] font-semibold text-[#FAF7F2] text-balance">
            Nous n&apos;imitons pas le passé. Nous l&apos;interprétons.
          </h1>

          <p className="text-base md:text-[17px] leading-[1.65] text-[#EFE8DC]/90 max-w-[52ch]">
            Maison TALLIT brode la mémoire des régions du Niger sur des cuirs d&apos;exception.
            Chaque pièce est pensée comme un fragment d&apos;histoire.
          </p>

          <div className="pt-3 flex flex-wrap items-center gap-4">
            <motion.a
              href="#boutique"
              onClick={(e) => {
                e.preventDefault();
                onEnterBoutique();
              }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="inline-flex items-center gap-3 px-6 py-3.5 text-xs md:text-sm font-semibold tracking-wider bg-[#9E7B42] text-white rounded-md hover:bg-[#C4A46A] hover:text-[#1A1410] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white min-h-[44px]"
            >
              <span>Entrer dans la boutique</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.8} />
            </motion.a>

            <a
              href="#fondatrice"
              onClick={(e) => {
                e.preventDefault();
                onOpenFounder();
              }}
              className="inline-flex items-center px-5 py-3.5 text-xs md:text-sm font-medium text-[#FAF7F2] border border-[#FAF7F2]/45 rounded-md hover:bg-[#FAF7F2] hover:text-[#1A1410] transition-colors duration-200 whitespace-nowrap shrink-0 min-h-[44px]"
            >
              La fondatrice
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
