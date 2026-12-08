import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  BAG_COLLECTION,
  BRAND_CONTACT,
  BagProduct,
  CATALOG_FLYER_URL,
  CATEGORY_LIST,
  ColorwayOption,
  ProductCategory,
  SilhouetteType,
} from '../data/collections';
import { InteractiveBagCard } from './InteractiveBagCard';

interface IntegratedBoutiqueProps {
  products: BagProduct[];
  boutiquePulseKey: number;
  onInspectBag: (bag: BagProduct, colorway: ColorwayOption) => void;
  onAddToCart: (bag: BagProduct, colorway: ColorwayOption) => void;
}

const SILHOUETTES: Array<'Tous' | SilhouetteType> = [
  'Tous',
  'Sac à main',
  'Sac ordinateur',
];

export function IntegratedBoutique({
  products,
  boutiquePulseKey,
  onInspectBag,
  onAddToCart,
}: IntegratedBoutiqueProps) {
  const [selectedCategory, setSelectedCategory] = useState<'Toutes' | ProductCategory>('Toutes');
  const [selectedSilhouette, setSelectedSilhouette] = useState<'Tous' | SilhouetteType>('Tous');
  const [sortOrder, setSortOrder] = useState<'default' | 'price-asc' | 'price-desc'>('default');

  useEffect(() => {
    if (boutiquePulseKey > 0) {
      setSelectedCategory('Toutes');
      setSelectedSilhouette('Tous');
    }
  }, [boutiquePulseKey]);

  const filteredBags = useMemo(() => {
    const source = products.length > 0 ? products : BAG_COLLECTION;
    const base = source.filter((bag) => {
      const matchCat = selectedCategory === 'Toutes' || bag.category === selectedCategory;
      const matchSil = selectedSilhouette === 'Tous' || bag.type === selectedSilhouette;
      return matchCat && matchSil;
    });

    if (sortOrder === 'price-asc') {
      return [...base].sort((a, b) => a.priceFcfa - b.priceFcfa);
    }
    if (sortOrder === 'price-desc') {
      return [...base].sort((a, b) => b.priceFcfa - a.priceFcfa);
    }
    return base;
  }, [products, selectedCategory, selectedSilhouette, sortOrder]);

  const resetFilters = () => {
    setSelectedCategory('Toutes');
    setSelectedSilhouette('Tous');
    setSortOrder('default');
  };

  return (
    <section id="boutique" className="bg-[#FAF7F2] border-b border-[#1A1410]/10">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 py-16 md:py-24 space-y-10">
        {/* Boutique Header */}
        <motion.div
          key={boutiquePulseKey}
          initial={boutiquePulseKey > 0 ? { opacity: 0.72, y: 8 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#1A1410]/10 pb-8"
        >
          <div className="space-y-3 max-w-2xl">
            <p className="text-xs tracking-[0.14em] text-[#9E7B42] font-semibold">
              Boutique Intégrée · Collection
            </p>
            <h2 className="font-serif text-[clamp(2rem,3.4vw,3rem)] leading-[1.08] font-semibold text-[#1A1410] text-balance">
              Héritage — Zinder
            </h2>
            <p className="text-sm md:text-[15px] text-[#6B5E51]">
              Sacs à main et sacs ordinateur en cuir brodé, inspirés du patrimoine du Damagaram.
              Touchez un sac pour le faire bouger et ouvrez le détail pour ajuster la vue.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <label htmlFor="boutique-sort" className="text-xs text-[#6B5E51] whitespace-nowrap">
              Trier par
            </label>
            <select
              id="boutique-sort"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'default' | 'price-asc' | 'price-desc')}
              className="px-3 py-2 text-xs font-medium bg-white border border-[#1A1410]/15 rounded-md text-[#1A1410] focus-visible:outline-2 focus-visible:outline-[#9E7B42] cursor-pointer"
            >
              <option value="default">Ordre collection</option>
              <option value="price-asc">Prix croissant</option>
              <option value="price-desc">Prix décroissant</option>
            </select>
          </div>
        </motion.div>

        {/* Functional Filter Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div
            className="flex flex-wrap items-center gap-1 p-1 bg-[#EFE8DC] rounded-lg"
            role="tablist"
            aria-label="Filtrer par collection"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'Toutes'}
              onClick={() => setSelectedCategory('Toutes')}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                selectedCategory === 'Toutes'
                  ? 'bg-white text-[#1A1410] shadow-sm'
                  : 'text-[#6B5E51] hover:text-[#1A1410]'
              }`}
            >
              Toutes les collections
            </button>
            {CATEGORY_LIST.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-white text-[#1A1410] shadow-sm'
                    : 'text-[#6B5E51] hover:text-[#1A1410]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filtrer par type de sac"
          >
            {SILHOUETTES.map((sil) => {
              const active = selectedSilhouette === sil;
              return (
                <button
                  key={sil}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedSilhouette(sil)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#1A1410] text-[#FAF7F2] border-[#1A1410]'
                      : 'bg-white text-[#6B5E51] border-[#1A1410]/15 hover:text-[#1A1410]'
                  }`}
                >
                  {sil}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Result Count */}
        <div className="flex items-center justify-between text-xs text-[#6B5E51]">
          <span className="tabular-nums">
            {filteredBags.length} pièce{filteredBags.length > 1 ? 's' : ''} · Code d&apos;authentification TZ-H-01-2026
          </span>
          {(selectedCategory !== 'Toutes' || selectedSilhouette !== 'Tous') && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-[#9E7B42] font-medium underline underline-offset-4 hover:text-[#1A1410] cursor-pointer"
            >
              Afficher toutes les collections
            </button>
          )}
        </div>

        {/* Interactive Bag Grid — Zero duplicated images across any card */}
        {filteredBags.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredBags.map((bag) => (
              <InteractiveBagCard
                key={bag.id}
                bag={bag}
                onInspect={onInspectBag}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        ) : (
          <div className="py-16 px-6 text-center bg-[#EFE8DC] rounded-xl border border-[#1A1410]/10 space-y-4">
            <p className="font-serif text-2xl text-[#1A1410]">
              Aucune pièce ne correspond à cette combinaison de filtres.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-5 py-2.5 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer"
            >
              Voir toutes les collections
            </button>
          </div>
        )}

        {/* Official Printed Catalog Sheet — Shown once in Boutique */}
        {(selectedCategory === 'Toutes' || selectedCategory === 'Pour Elle') &&
          (selectedSilhouette === 'Tous' || selectedSilhouette === 'Sac à main') && (
            <div className="pt-10 border-t border-[#1A1410]/10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 space-y-3">
                <p className="text-xs tracking-[0.14em] text-[#9E7B42] font-semibold">
                  Archive Officielle · Édition Femme
                </p>
                <h3 className="font-serif text-2xl md:text-3xl font-semibold text-[#1A1410]">
                  Catalogue imprimé Héritage — Zinder
                </h3>
                <p className="text-sm leading-relaxed text-[#6B5E51]">
                  Planche officielle de la collection Sac à main Femme présentant les références
                  Damagaram (50 000 FCFA), Gouré (55 000 FCFA) et Tanout (45 000 FCFA) avec leurs
                  trois déclinaisons de cuir disponibles sur commande.
                </p>
                <p className="text-xs text-[#6B5E51] pt-1">
                  {BRAND_CONTACT.instagram} · {BRAND_CONTACT.email} · {BRAND_CONTACT.phoneDisplay}
                </p>
              </div>
              <div className="lg:col-span-7 flex justify-center lg:justify-end">
                <div className="w-full max-w-[440px] rounded-xl overflow-hidden bg-white border border-[#1A1410]/12 shadow-sm p-2">
                  <img
                    src={CATALOG_FLYER_URL}
                    alt="Catalogue de produit officiel Maison TALLIT — Héritage Zinder Sac à main Femme"
                    className="w-full h-auto object-contain rounded-lg"
                  />
                </div>
              </div>
            </div>
          )}
      </div>
    </section>
  );
}
