import { FIVE_PILLARS, MAISON_PHOTO_URL } from '../data/collections';
import type { ArticleRecord } from '../services/firestoreShop';
import { handleMediaImageError, resolveMediaSrc } from '../utils/imageUpload';

interface MaisonSectionProps {
  articles?: ArticleRecord[];
}

export function MaisonSection({ articles = [] }: MaisonSectionProps) {
  return (
    <section id="maison" className="border-b border-[#1A1410]/10 bg-[#FAF7F2]">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 py-16 md:py-24 space-y-16">
        {/* Positioning + Unique Campaign Photo */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <p className="text-xs tracking-[0.14em] text-[#9E7B42] font-semibold">
                Positionnement · La Maison
              </p>
              <h2 className="font-serif text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.08] font-semibold text-[#1A1410] text-balance">
                Une Maison patrimoniale d&apos;exception
              </h2>
              <p className="text-[15px] leading-[1.7] text-[#6B5E51] max-w-[60ch]">
                TALLIT n&apos;est ni une marque de maroquinerie classique, ni de l&apos;artisanat
                générique : c&apos;est une autorité esthétique régionale. Chaque pièce brode la
                mémoire d&apos;une région du Niger, en édition limitée et numérotée.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
              <div className="bg-[#EFE8DC] p-6 rounded-lg space-y-2">
                <p className="text-xs font-semibold tracking-[0.12em] text-[#9E7B42]">
                  Mission
                </p>
                <p className="text-sm leading-relaxed text-[#6B5E51]">
                  TALLIT brode, pièce après pièce, la mémoire culturelle des régions nigériennes
                  sur des cuirs d&apos;exception et des textiles nobles, avec exigence artisanale
                  et respect patrimonial. Chaque création est produite en édition maîtrisée et
                  pensée comme fragment d&apos;histoire.
                </p>
              </div>

              <div className="bg-[#EFE8DC] p-6 rounded-lg space-y-2">
                <p className="text-xs font-semibold tracking-[0.12em] text-[#9E7B42]">
                  Vision
                </p>
                <p className="text-sm leading-relaxed text-[#6B5E51]">
                  Faire de TALLIT une Maison patrimoniale africaine de référence internationale,
                  sans diluer son âme artisanale ni sa rareté.
                </p>
              </div>
            </div>
          </div>

          {/* Unique Editorial Campaign Photograph — Used exclusively here */}
          <div className="lg:col-span-5">
            <div className="rounded-xl overflow-hidden bg-[#EFE8DC] border border-[#1A1410]/10">
              <img
                src={MAISON_PHOTO_URL}
                alt="Maison TALLIT — Savoir-faire patrimonial et pièces brodées main"
                className="w-full aspect-[4/5] object-cover object-center"
              />
            </div>
          </div>
        </div>

        {/* Five Pillars */}
        <div className="pt-12 border-t border-[#1A1410]/10 space-y-8">
          <div className="space-y-2">
            <p className="text-xs tracking-[0.14em] text-[#9E7B42] font-semibold">
              Valeurs
            </p>
            <h3 className="font-serif text-3xl font-semibold text-[#1A1410]">
              Cinq piliers
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
            {FIVE_PILLARS.map((pillar) => (
              <div
                key={pillar.num}
                className="bg-[#EFE8DC]/75 p-5 rounded-lg border border-[#1A1410]/8 space-y-2"
              >
                <p className="font-serif text-3xl font-semibold text-[#9E7B42] tabular-nums">
                  {pillar.num}.
                </p>
                <h4 className="font-serif text-xl font-semibold text-[#1A1410]">
                  {pillar.title}
                </h4>
                <p className="text-xs leading-relaxed text-[#6B5E51]">
                  {pillar.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Published Articles from /admin */}
        {articles.length > 0 && (
          <div className="pt-12 border-t border-[#1A1410]/10 space-y-8">
            <div className="space-y-2">
              <p className="text-xs tracking-[0.14em] text-[#9E7B42] font-semibold">
                Journal · Savoir-faire
              </p>
              <h3 className="font-serif text-3xl font-semibold text-[#1A1410]">
                Récits &amp; Articles de la Maison
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {articles.map((article) => (
                <article
                  key={article.id}
                  className="bg-white p-6 rounded-xl border border-[#1A1410]/10 space-y-3"
                >
                  {article.image && (
                    <div className="rounded-lg overflow-hidden bg-[#EFE8DC] mb-1">
                      <img
                        src={resolveMediaSrc(article.image)}
                        alt={article.title}
                        onError={(e) =>
                          handleMediaImageError(e.currentTarget, article.image, MAISON_PHOTO_URL)
                        }
                        className="w-full aspect-[16/10] object-cover object-center"
                      />
                    </div>
                  )}
                  <div className="flex items-center justify-between text-xs text-[#9E7B42] font-semibold">
                    <span>{article.category}</span>
                    <span className="text-[#6B5E51] font-normal">
                      {new Date(article.createdAtMs).toLocaleDateString('fr-FR')}
                    </span>
                  </div>
                  <h4 className="font-serif text-2xl font-semibold text-[#1A1410]">
                    {article.title}
                  </h4>
                  <p className="text-sm leading-relaxed text-[#6B5E51]">{article.content}</p>
                  <p className="text-xs text-[#6B5E51] pt-1">Par {article.authorName}</p>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
