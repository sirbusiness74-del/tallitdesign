import { ShoppingBag } from 'lucide-react';

export type PageTab =
  | 'accueil'
  | 'boutique'
  | 'maison'
  | 'fondatrice'
  | 'contact'
  | 'commandes'
  | 'admin';

interface NavbarProps {
  activePage: PageTab;
  cartCount: number;
  onNavigate: (page: PageTab) => void;
  onOpenCart: () => void;
}

const NAV_ITEMS: Array<{ id: PageTab; label: string }> = [
  { id: 'boutique', label: 'Boutique' },
  { id: 'maison', label: 'La Maison' },
  { id: 'fondatrice', label: 'Fondatrice' },
  { id: 'contact', label: 'Contact' },
];

export function Navbar({ activePage, cartCount, onNavigate, onOpenCart }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 bg-[#FAF7F2]/94 backdrop-blur-md border-b border-[#1A1410]/12">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#accueil"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('accueil');
          }}
          className="font-serif text-xl md:text-2xl tracking-[0.1em] font-bold text-[#1A1410] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9E7B42]"
        >
          MAISON TALLIT
        </a>

        {/* Zone 2: 4 concise single-line navigation tabs */}
        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.id);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`transition-colors duration-200 whitespace-nowrap shrink-0 underline-offset-4 cursor-pointer ${
                  isActive
                    ? 'text-[#1A1410] underline decoration-[#9E7B42] decoration-2'
                    : 'text-[#6B5E51] hover:text-[#1A1410] hover:underline'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Ouvrir le panier (${cartCount} article${cartCount > 1 ? 's' : ''})`}
            className="inline-flex items-center gap-2.5 px-4 py-2 text-xs font-medium tracking-wide bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E7B42] min-h-[40px]"
          >
            <ShoppingBag className="w-4 h-4" strokeWidth={1.6} />
            <span>Panier</span>
            <span className="tabular-nums opacity-90">({cartCount})</span>
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden flex items-center justify-around border-t border-[#1A1410]/8 px-4 py-2 text-xs font-medium bg-[#FAF7F2]"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activePage === item.id;
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(item.id);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`px-2 py-1 whitespace-nowrap ${
                isActive ? 'text-[#1A1410] underline decoration-[#9E7B42] decoration-2 underline-offset-4' : 'text-[#6B5E51]'
              }`}
            >
              {item.label}
            </a>
          );
        })}
      </nav>
    </header>
  );
}
