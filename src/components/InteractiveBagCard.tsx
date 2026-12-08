import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { Eye, Plus, Check } from 'lucide-react';
import { BAG_COLLECTION, BagProduct, ColorwayOption, formatFcfa } from '../data/collections';
import { resolveMediaSrc } from '../utils/imageUpload';

interface InteractiveBagCardProps {
  bag: BagProduct;
  onInspect: (bag: BagProduct, colorway: ColorwayOption) => void;
  onAddToCart: (bag: BagProduct, colorway: ColorwayOption) => void;
}

export function InteractiveBagCard({
  bag,
  onInspect,
  onAddToCart,
}: InteractiveBagCardProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const fallbackColor: ColorwayOption = bag.colorways[0] ?? {
    id: 'default',
    name: 'Classique',
    swatch: '#9E6138',
    filterCss: 'none',
    image: bag.image,
  };
  const [selectedColor, setSelectedColor] = useState<ColorwayOption>(fallbackColor);
  const [swayTick, setSwayTick] = useState(0);
  const [justAdded, setJustAdded] = useState(false);
  const [isTouched, setIsTouched] = useState(false);

  useEffect(() => {
    setSelectedColor((prev) => {
      const matched = bag.colorways.find((c) => c.id === prev?.id);
      return matched ?? bag.colorways[0] ?? fallbackColor;
    });
  }, [bag]);

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const smoothRotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-10, 10]), {
    stiffness: 260,
    damping: 22,
  });
  const smoothRotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [8, -8]), {
    stiffness: 260,
    damping: 22,
  });
  const sheenX = useSpring(useTransform(pointerX, [-0.5, 0.5], [-40, 140]), {
    stiffness: 200,
    damping: 25,
  });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    pointerX.set(nx);
    pointerY.set(ny);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsTouched(true);
    setSwayTick((t) => t + 1);
    handlePointerMove(e);
  };

  const handlePointerLeave = () => {
    setIsTouched(false);
    pointerX.set(0);
    pointerY.set(0);
  };

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    onAddToCart(bag, selectedColor);
    setJustAdded(true);
    setSwayTick((t) => t + 1);
    window.setTimeout(() => setJustAdded(false), 1400);
  };

  const imgFitClass =
    bag.imageFit === 'contain' ? 'object-contain p-2' : 'object-cover object-center';

  return (
    <article className="group flex flex-col bg-white border border-[#1A1410]/12 rounded-xl overflow-hidden transition-shadow duration-200 hover:shadow-[0_14px_36px_-18px_rgba(26,20,16,0.2)]">
      {/* Interactive Touch / Pointer Animated Bag Stage */}
      <div
        ref={stageRef}
        onPointerEnter={() => setIsTouched(true)}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerLeave={handlePointerLeave}
        onClick={() => onInspect(bag, selectedColor)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onInspect(bag, selectedColor);
          }
        }}
        aria-label={`Toucher pour animer et inspecter ${bag.name}`}
        className="relative aspect-[4/3] bg-[#EFE8DC] overflow-hidden cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#9E7B42]"
        style={{ perspective: 950 }}
      >
        <motion.div
          key={swayTick}
          initial={swayTick > 0 ? { rotateZ: 0, y: 0, scale: 1.02 } : false}
          animate={
            swayTick > 0
              ? {
                  rotateZ: [0, -2.6, 2.2, -1.2, 0.5, 0],
                  y: [0, -6, -2, -3, 0],
                  scale: [1.02, 1.05, 1.035, 1.03, 1.02],
                }
              : { rotateZ: 0, y: 0, scale: isTouched ? 1.03 : 1 }
          }
          transition={{
            duration: 0.72,
            ease: [0.16, 1, 0.3, 1],
          }}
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
            style={{ filter: selectedColor.image && selectedColor.image !== bag.image ? 'none' : selectedColor.filterCss }}
            className={`w-full h-full ${imgFitClass} transition-[filter] duration-300`}
          />
        </motion.div>

        {/* Specular Light Sheen on Touch / Hover */}
        <motion.div
          aria-hidden="true"
          style={{
            x: sheenX,
            opacity: isTouched ? 0.24 : 0,
          }}
          className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white to-transparent skew-x-[-18deg] transition-opacity duration-200"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#1A1410]/45 via-[#1A1410]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200"
        />
        <span className="pointer-events-none absolute bottom-3 left-4 text-[11px] font-medium text-[#FAF7F2] opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          Toucher pour animer · Cliquer pour ajuster la vue
        </span>
      </div>

      {/* Product Details Body */}
      <div className="p-6 flex flex-col flex-1 justify-between gap-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-[#6B5E51]">
            <span className="truncate font-medium text-[#9E7B42]">
              {bag.category} · {bag.type}
            </span>
            <span className="shrink-0 tabular-nums opacity-80">{bag.sku}</span>
          </div>

          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-serif text-2xl font-semibold text-[#1A1410] leading-tight">
              {bag.name}
            </h3>
            <span className="text-[15px] font-bold text-[#1A1410] tabular-nums shrink-0">
              {formatFcfa(bag.priceFcfa)}
            </span>
          </div>

          <p className="text-[13.5px] leading-relaxed text-[#6B5E51]">
            {bag.subtitle}
          </p>
        </div>

        <div className="pt-4 border-t border-[#1A1410]/10 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-[#6B5E51] truncate">
              Coloris : <strong className="font-medium text-[#1A1410]">{selectedColor.name}</strong>
            </span>
            <div className="flex items-center gap-2 shrink-0" role="group" aria-label={`Coloris pour ${bag.name}`}>
              {bag.colorways.map((cw) => {
                const active = cw.id === selectedColor.id;
                return (
                  <button
                    key={cw.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedColor(cw);
                      setSwayTick((t) => t + 1);
                    }}
                    title={cw.name}
                    aria-label={`Choisir le coloris ${cw.name}`}
                    aria-pressed={active}
                    className={`w-5 h-5 rounded-full transition-transform duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E7B42] ${
                      active ? 'ring-2 ring-[#1A1410] ring-offset-2 scale-110' : 'border border-[#1A1410]/20 hover:scale-105'
                    }`}
                    style={{ backgroundColor: cw.swatch }}
                  />
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onInspect(bag, selectedColor)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-[#1A1410] bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md hover:bg-[#EFE8DC] transition-colors duration-200 whitespace-nowrap cursor-pointer min-h-[42px]"
            >
              <Eye className="w-3.5 h-3.5" strokeWidth={1.7} />
              <span>Détails</span>
            </button>

            <button
              type="button"
              onClick={handleQuickAdd}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-[#FAF7F2] bg-[#1A1410] rounded-md hover:bg-[#9E7B42] transition-colors duration-200 whitespace-nowrap cursor-pointer min-h-[42px]"
            >
              {justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Ajouté</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.8} />
                  <span>Ajouter</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
