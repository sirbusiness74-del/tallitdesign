/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ArrowLeft, RefreshCw, X } from 'lucide-react';
import { BAG_COLLECTION, BagProduct, ColorwayOption } from './data/collections';
import {
  auth,
  isAdminUser,
  logoutFirebase,
  signInWithGoogle,
  syncUserProfile,
} from './firebase';
import {
  ArticleRecord,
  fetchArticlesFromFirestore,
  fetchCatalogFromFirestore,
  toFriendlyDatabaseErrorMessage,
} from './services/firestoreShop';
import { Navbar, PageTab } from './components/Navbar';
import { Hero } from './components/Hero';
import { IntegratedBoutique } from './components/IntegratedBoutique';
import { MaisonSection } from './components/MaisonSection';
import { FounderSection } from './components/FounderSection';
import { ContactSection } from './components/ContactSection';
import { CommandesAtelierSection } from './components/CommandesAtelierSection';
import { AdminPage, AdminRoleSession } from './components/AdminPage';
import { BagDetailModal } from './components/BagDetailModal';
import { CartDrawer, CartItem } from './components/CartDrawer';
import { Footer } from './components/Footer';

const VALID_TABS: PageTab[] = [
  'accueil',
  'boutique',
  'maison',
  'fondatrice',
  'contact',
  'commandes',
  'admin',
];

function getTabFromLocation(): PageTab {
  const path = window.location.pathname.replace(/\/+$/, '');
  if (path === '/admin') return 'admin';
  const raw = window.location.hash.replace('#', '') as PageTab;
  return VALID_TABS.includes(raw) ? raw : 'accueil';
}

export default function App() {
  const [activePage, setActivePage] = useState<PageTab>(() => getTabFromLocation());
  const [products, setProducts] = useState<BagProduct[]>(BAG_COLLECTION);
  const [articles, setArticles] = useState<ArticleRecord[]>([]);
  const [roleSession, setRoleSession] = useState<AdminRoleSession | null>(null);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [boutiquePulseKey, setBoutiquePulseKey] = useState(0);
  const [inspectedState, setInspectedState] = useState<{
    bag: BagProduct;
    colorway: ColorwayOption;
  } | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [catalogLoadError, setCatalogLoadError] = useState<string | null>(null);
  const [retryingCatalog, setRetryingCatalog] = useState(false);

  const loadCatalogAndArticles = useCallback(async () => {
    setRetryingCatalog(true);
    try {
      const [productsRes, articlesRes] = await Promise.allSettled([
        fetchCatalogFromFirestore(),
        fetchArticlesFromFirestore(),
      ]);

      let nextError: string | null = null;
      if (productsRes.status === 'fulfilled') {
        setProducts(productsRes.value);
      } else {
        nextError = toFriendlyDatabaseErrorMessage(productsRes.reason);
      }

      if (articlesRes.status === 'fulfilled') {
        setArticles(articlesRes.value);
      } else if (!nextError) {
        nextError = toFriendlyDatabaseErrorMessage(articlesRes.reason);
      }

      setCatalogLoadError(nextError);
    } finally {
      setRetryingCatalog(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setRoleSession(null);
      }
      if (firebaseUser) {
        void syncUserProfile(firebaseUser).catch((err) => {
          console.warn('Synchronisation du profil utilisateur différée :', err);
        });
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    void loadCatalogAndArticles();
  }, [loadCatalogAndArticles]);

  useEffect(() => {
    const onLocationChange = () => {
      setActivePage(getTabFromLocation());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onLocationChange);
    window.addEventListener('popstate', onLocationChange);
    return () => {
      window.removeEventListener('hashchange', onLocationChange);
      window.removeEventListener('popstate', onLocationChange);
    };
  }, []);

  const isAdmin = isAdminUser(user);
  const totalCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const navigateTo = (page: PageTab) => {
    setActivePage(page);
    if (page === 'boutique') {
      setBoutiquePulseKey((k) => k + 1);
    }
    if (page === 'admin') {
      if (window.location.pathname !== '/admin') {
        window.history.pushState(null, '', '/admin');
      }
    } else {
      const targetUrl = `/#${page}`;
      if (window.location.pathname === '/admin' || window.location.hash !== `#${page}`) {
        window.history.pushState(null, '', targetUrl);
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSignIn = useCallback(async () => {
    await signInWithGoogle();
  }, []);

  const handleSignOut = useCallback(async () => {
    setRoleSession(null);
    await logoutFirebase();
  }, []);

  const handleAddToCart = (bag: BagProduct, colorway: ColorwayOption) => {
    const key = `${bag.id}__${colorway.id}`;
    setCartItems((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      return [...prev, { key, bag, colorway, quantity: 1 }];
    });
  };

  const handleUpdateQty = (key: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + delta } : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveItem = (key: string) => {
    setCartItems((prev) => prev.filter((item) => item.key !== key));
  };

  const handleClearCart = () => {
    setCartItems([]);
  };

  const breadcrumbLabel =
    activePage === 'maison'
      ? 'La Maison'
      : activePage === 'fondatrice'
        ? 'Fondatrice'
        : activePage === 'commandes'
          ? 'Commandes'
          : activePage === 'admin'
            ? '/admin'
            : activePage;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1A1410]">
        <Navbar
          activePage={activePage}
          cartCount={totalCount}
          onNavigate={navigateTo}
          onOpenCart={() => setIsCartOpen(true)}
        />

        {activePage !== 'accueil' && (
          <div className="bg-[#EFE8DC]/75 border-b border-[#1A1410]/10">
            <div className="max-w-[1200px] mx-auto px-6 md:px-10 py-2.5 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => navigateTo('accueil')}
                className="inline-flex items-center gap-1.5 text-[#6B5E51] hover:text-[#1A1410] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Retour à l&apos;accueil</span>
              </button>
              <span className="font-medium text-[#9E7B42] capitalize">
                {breadcrumbLabel}
              </span>
            </div>
          </div>
        )}

        {catalogLoadError && (
          <div
            role="status"
            className="bg-[#EFE8DC] border-b border-[#9E7B42]/35 text-[#1A1410]"
          >
            <div className="max-w-[1200px] mx-auto px-6 md:px-10 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <p className="text-[#6B5E51]">
                <strong className="font-semibold text-[#1A1410]">Mode hors connexion partiel :</strong>{' '}
                {catalogLoadError}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={retryingCatalog}
                  onClick={() => void loadCatalogAndArticles()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium bg-[#1A1410] text-[#FAF7F2] rounded hover:bg-[#9E7B42] transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3 h-3 ${retryingCatalog ? 'animate-spin' : ''}`} />
                  <span>{retryingCatalog ? 'Actualisation...' : 'Réessayer'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogLoadError(null)}
                  aria-label="Fermer l’avertissement"
                  className="p-1 text-[#6B5E51] hover:text-[#1A1410] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              {activePage === 'accueil' && (
                <Hero
                  onEnterBoutique={() => navigateTo('boutique')}
                  onOpenFounder={() => navigateTo('fondatrice')}
                />
              )}
              {activePage === 'boutique' && (
                <IntegratedBoutique
                  products={products}
                  boutiquePulseKey={boutiquePulseKey}
                  onInspectBag={(bag, colorway) => setInspectedState({ bag, colorway })}
                  onAddToCart={handleAddToCart}
                />
              )}
              {activePage === 'maison' && <MaisonSection articles={articles} />}
              {activePage === 'fondatrice' && (
                <FounderSection onEnterBoutique={() => navigateTo('boutique')} />
              )}
              {activePage === 'contact' && <ContactSection />}
              {activePage === 'commandes' && (
                <CommandesAtelierSection
                  user={user}
                  authReady={authReady}
                  isAdmin={isAdmin}
                  products={products}
                  onSignIn={handleSignIn}
                  onSignOut={handleSignOut}
                  onCatalogUpdated={setProducts}
                  onEnterBoutique={() => navigateTo('boutique')}
                  onOpenAdmin={() => navigateTo('admin')}
                />
              )}
              {activePage === 'admin' && (
                <AdminPage
                  user={user}
                  authReady={authReady}
                  products={products}
                  articles={articles}
                  roleSession={roleSession}
                  onRoleSessionChange={setRoleSession}
                  onSignInGoogle={handleSignIn}
                  onSignOutGoogle={handleSignOut}
                  onCatalogUpdated={setProducts}
                  onArticlesUpdated={setArticles}
                  onEnterBoutique={() => navigateTo('boutique')}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <Footer onNavigate={navigateTo} />

        <BagDetailModal
          bag={inspectedState?.bag ?? null}
          initialColorway={inspectedState?.colorway ?? null}
          onClose={() => setInspectedState(null)}
          onAddToCart={handleAddToCart}
        />

        <CartDrawer
          isOpen={isCartOpen}
          items={cartItems}
          user={user}
          authReady={authReady}
          onClose={() => setIsCartOpen(false)}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveItem}
          onClearCart={handleClearCart}
          onSignIn={handleSignIn}
          onOpenOrdersTab={() => navigateTo('commandes')}
        />
      </div>
    </MotionConfig>
  );
}
