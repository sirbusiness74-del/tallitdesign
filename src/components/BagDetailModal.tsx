import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'motion/react';
import { X, Move, ZoomIn, Check, ShoppingBag, MessageCircle } from 'lucide-react';
import {
  BAG_COLLECTION,
  BagProduct,
  ColorwayOption,
  InspectionPreset,
  buildWhatsappOrderUrl,
  formatFcfa,
} from '../data/collections';
import { resolveMediaSrc } from '../utils/imageUpload';
import { BagSilhouetteIcon } from './BagSilhouetteIcon';

interface BagDetailModalProps {
  bag: BagProduct | null;
  initialColorway: ColorwayOption | null;
  onClose: () => void;
  onAddToCart: (bag: BagProduct, colorway: ColorwayOption) => void;
}

export function BagDetailModal({
  bag,
  initialColorway,
  onClose,
  onAddToCart,
}: BagDetailModalProps) {
  const [selectedColor, setSelectedColor] = useState<ColorwayOption | null>(initialColorway);
  const [activePreset, setActivePreset] = useState<InspectionPreset | null>(null);
  const [motionMode, setMotionMode] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const smoothRotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-14, 14]), {
    stiffness: 220,
    damping: 22,
  });
  const smoothRotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [10, -10]), {
    stiffness: 220,
    damping: 22,
  });

  useEffect(() => {
    if (bag) {
      setSelectedColor(initialColorway ?? bag.colorways[0]);
      setActivePreset(bag.inspectionPresets[0]);
      setMotionMode(false);
      setAddedFeedback(false);
    }
  }, [bag, initialColorway]);

  useEffect(() => {
    if (!bag) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [bag, onClose]);

  const handleStageMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    pointerX.set((e.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleStageLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  return (
    <AnimatePresence>
      {bag && selectedColor && activePreset && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8 bg-black/65 backdrop-blur-sm"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[1040px] max-h-[90vh] overflow-y-auto bg-[#FAF7F2] border border-[#1A1410]/15 rounded-xl shadow-2xl grid grid-cols-1 lg:grid-cols-12"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer le détail de la collection"
              className="absolute top-4 right-4 z-20 w-10 h-10 flex items-center justify-center rounded-md bg-white/95 border border-[#1A1410]/15 text-[#1A1410] hover:bg-[#EFE8DC] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Left Column: Adjustable Studio View of this bag's single unique photo */}
            <div className="lg:col-span-7 bg-[#EFE8DC] p-6 md:p-8 flex flex-col justify-between gap-5 border-b lg:border-b-0 lg:border-r border-[#1A1410]/10">
              <div
                ref={stageRef}
                onPointerMove={handleStageMove}
                onPointerDown={handleStageMove}
                onPointerLeave={handleStageLeave}
                style={{ perspective: 1000 }}
                className="relative aspect-[4/3] w-full rounded-lg overflow-hidden bg-[#E6DDD0] border border-[#1A1410]/10 cursor-grab active:cursor-grabbing"
              >
                <motion.div
                  animate={
                    motionMode
                      ? {
                          rotateZ: [-1.8, 1.8, -1.8],
                          y: [-4, 4, -4],
                        }
                      : { rotateZ: 0, y: 0 }
                  }
                  transition={
                    motionMode
                      ? { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }
                      : { duration: 0.3 }
                  }
                  style={{
                    rotateX: smoothRotateX,
                    rotateY: smoothRotateY,
                    transformStyle: 'preserve-3d',
                  }}
                  className="w-full h-full will-change-transform"
                >
                  <img
                    src={resolveMediaSrc(selectedColor.image || bag.image)}
                    alt={`${bag.imageAlt} — ${selectedColor.name}`}
                    onError={(e) => {
                      const img = e.currentTarget;
                      const stage = img.dataset.fallbackStage || '';
                      if (stage === '' && bag.image && bag.image !== selectedColor.image) {
                        img.dataset.fallbackStage = 'bag';
                        img.src = resolveMediaSrc(bag.image);
                        return;
                      }
                      if (stage !== 'builtin') {
                        img.dataset.fallbackStage = 'builtin';
                        img.src =
                          BAG_COLLECTION.find((b) => b.id === bag.id)?.image ||
                          '/assets/tallit/damagaram.jpeg';
                      }
                    }}
                    style={{
                      transform: `scale(${activePreset.scale})`,
                      transformOrigin: activePreset.origin,
                      filter:
                        selectedColor.image && selectedColor.image !== bag.image
                          ? 'none'
                          : selectedColor.filterCss,
                    }}
                    className={`w-full h-full ${
                      bag.imageFit === 'contain' && activePreset.id === 'overview'
                        ? 'object-contain p-2'
                        : 'object-cover'
                    } transition-[transform,filter] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]`}
                  />
                </motion.div>

                <div className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 rounded bg-[#1A1410]/80 text-[#FAF7F2] text-[11px] flex items-center gap-1.5">
                  <ZoomIn className="w-3 h-3" />
                  <span>{selectedColor.name} · {activePreset.label}</span>
                </div>
              </div>

              {/* Other colors & photos of the same model */}
              {bag.colorways.length > 1 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold tracking-[0.08em] text-[#6B5E51]">
                    Autres couleurs &amp; vues de ce modèle ({bag.colorways.length})
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                    {bag.colorways.map((cw) => {
                      const active = cw.id === selectedColor.id;
                      const thumbSrc = cw.image || bag.image;
                      const applyCssFilter = !(cw.image && cw.image !== bag.image);
                      return (
                        <button
                          key={cw.id}
                          type="button"
                          onClick={() => setSelectedColor(cw)}
                          className={`group text-left rounded-lg overflow-hidden border transition-all cursor-pointer bg-white ${
                            active
                              ? 'border-[#1A1410] ring-2 ring-[#1A1410]/80'
                              : 'border-[#1A1410]/15 hover:border-[#9E7B42]'
                          }`}
                        >
                          <div className="aspect-[4/3] bg-[#E6DDD0] overflow-hidden">
                            <img
                              src={resolveMediaSrc(thumbSrc)}
                              alt={`${bag.name} — ${cw.name}`}
                              onError={(e) => {
                                const img = e.currentTarget;
                                if (img.dataset.fallbackStage !== 'builtin') {
                                  img.dataset.fallbackStage = 'builtin';
                                  img.src =
                                    BAG_COLLECTION.find((b) => b.id === bag.id)?.image ||
                                    '/assets/tallit/damagaram.jpeg';
                                }
                              }}
                              style={{ filter: applyCssFilter ? cw.filterCss : 'none' }}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            />
                          </div>
                          <div className="px-2 py-1.5 flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#1A1410]/20"
                              style={{ backgroundColor: cw.swatch }}
                            />
                            <span className="text-[10.5px] font-medium text-[#1A1410] truncate">
                              {cw.name}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Studio Zoom & Motion Adjustment Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#E3DACB] rounded-lg">
                  {bag.inspectionPresets.map((preset) => {
                    const active = preset.id === activePreset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setActivePreset(preset)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-white text-[#1A1410] shadow-sm'
                            : 'text-[#6B5E51] hover:text-[#1A1410]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setMotionMode((m) => !m)}
                  aria-pressed={motionMode}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    motionMode
                      ? 'bg-[#1A1410] text-[#FAF7F2] border-[#1A1410]'
                      : 'bg-white text-[#1A1410] border-[#1A1410]/15 hover:bg-[#FAF7F2]'
                  }`}
                >
                  <Move className="w-3.5 h-3.5" />
                  <span>{motionMode ? 'Mouvement actif' : 'Animer le sac'}</span>
                </button>
              </div>
            </div>

            {/* Right Column: Heritage Story & Contiguous Purchase Module */}
            <div className="lg:col-span-5 p-6 md:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="space-y-1.5 pr-8">
                  <p className="text-xs font-semibold tracking-[0.12em] text-[#9E7B42]">
                    {bag.category} · {bag.type}
                  </p>
                  <h2 id="detail-modal-title" className="font-serif text-3xl font-semibold text-[#1A1410]">
                    {bag.name}
                  </h2>
                  <p className="text-xs text-[#6B5E51]">{bag.subtitle}</p>
                  <p className="text-xl font-bold text-[#1A1410] tabular-nums pt-1">
                    {formatFcfa(bag.priceFcfa)}
                  </p>
                </div>

                <p className="text-sm leading-relaxed text-[#6B5E51]">
                  {bag.description}
                </p>

                <div className="space-y-2.5 pt-2 border-t border-[#1A1410]/10">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#6B5E51]">Coloris disponible : {bag.colorsLabel}</span>
                    <span className="font-medium text-[#1A1410]">{selectedColor.name}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    {bag.colorways.map((cw) => {
                      const active = cw.id === selectedColor.id;
                      return (
                        <button
                          key={cw.id}
                          type="button"
                          onClick={() => setSelectedColor(cw)}
                          aria-label={`Sélectionner ${cw.name}`}
                          aria-pressed={active}
                          className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                            active
                              ? 'ring-2 ring-[#1A1410] ring-offset-2 scale-105'
                              : 'border border-[#1A1410]/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: cw.swatch }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-[#EFE8DC] border border-[#1A1410]/10 flex items-center gap-4">
                  <BagSilhouetteIcon
                    silhouette={bag.type}
                    swatchColor={selectedColor.swatch}
                    className="w-12 h-12 shrink-0"
                  />
                  <dl className="grid grid-cols-1 gap-1 text-xs text-[#6B5E51]">
                    <div>
                      <dt className="inline text-[#1A1410] font-medium">Code d&apos;authentification : </dt>
                      <dd className="inline tabular-nums font-semibold text-[#1A1410]">{bag.sku}</dd>
                    </div>
                    <div>
                      <dt className="inline text-[#1A1410] font-medium">Collection : </dt>
                      <dd className="inline">Héritage — Zinder ({bag.category})</dd>
                    </div>
                    <div>
                      <dt className="inline text-[#1A1410] font-medium">Coloris atelier : </dt>
                      <dd className="inline">{bag.colorsLabel}</dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div className="pt-4 border-t border-[#1A1410]/10 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onAddToCart(bag, selectedColor);
                    setAddedFeedback(true);
                    window.setTimeout(() => setAddedFeedback(false), 1600);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer min-h-[46px]"
                >
                  {addedFeedback ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Ajouté au panier</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span>Ajouter au panier — {formatFcfa(bag.priceFcfa)}</span>
                    </>
                  )}
                </button>

                <a
                  href={buildWhatsappOrderUrl(
                    `Bonjour Maison TALLIT, je souhaite précommander le modèle ${bag.name} (${selectedColor.name}) — ${formatFcfa(bag.priceFcfa)} [Réf. ${bag.sku}].`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 text-xs font-semibold tracking-wide bg-[#EFE8DC] text-[#1A1410] border border-[#1A1410]/15 rounded-md hover:bg-[#E3DACB] transition-colors min-h-[42px]"
                >
                  <MessageCircle className="w-4 h-4 text-[#9E7B42]" />
                  <span>Précommander sur WhatsApp</span>
                </a>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
