import type { PageTab } from './Navbar';

interface FooterProps {
  onNavigate: (page: PageTab) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="bg-[#1A1410] text-[#FAF7F2]/75 border-t border-[#FAF7F2]/10">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
        <a
          href="#accueil"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('accueil');
          }}
          className="font-serif text-xl font-bold tracking-[0.12em] text-[#FAF7F2]"
        >
          TALLIT
        </a>
        <span>Maison patrimoniale · Niamey, Niger</span>
        <div className="flex flex-wrap items-center gap-5">
          <a
            href="#boutique"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('boutique');
            }}
            className="hover:text-[#FAF7F2] transition-colors"
          >
            Boutique
          </a>
          <a
            href="#maison"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('maison');
            }}
            className="hover:text-[#FAF7F2] transition-colors"
          >
            La Maison
          </a>
          <a
            href="#fondatrice"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('fondatrice');
            }}
            className="hover:text-[#FAF7F2] transition-colors"
          >
            Fondatrice
          </a>
          <a
            href="#contact"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('contact');
            }}
            className="hover:text-[#FAF7F2] transition-colors"
          >
            Contact
          </a>
          <a
            href="#commandes"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('commandes');
            }}
            className="hover:text-[#FAF7F2] transition-colors"
          >
            Commandes
          </a>
          <a
            href="/admin"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('admin');
            }}
            className="hover:text-[#FAF7F2] transition-colors"
          >
            Admin
          </a>
          <span>© {new Date().getFullYear()} Maison TALLIT</span>
        </div>
      </div>
    </footer>
  );
}
