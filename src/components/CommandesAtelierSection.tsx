import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  LogIn,
  LogOut,
  Package,
  RefreshCw,
  Save,
  X,
} from 'lucide-react';
import { BagProduct, formatFcfa } from '../data/collections';
import {
  FirestoreOrder,
  FirestoreOrderItemRecord,
  ORDER_STATUS_LABELS,
  OrderStatus,
  fetchOrderItems,
  seedCatalogToFirestore,
  subscribeAdminOrders,
  subscribeMyOrders,
  toFriendlyDatabaseErrorMessage,
  updateOrderStatusInFirestore,
  updateProductInFirestore,
} from '../services/firestoreShop';

interface CommandesAtelierSectionProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  products: BagProduct[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onCatalogUpdated: (nextProducts: BagProduct[]) => void;
  onEnterBoutique: () => void;
  onOpenAdmin?: () => void;
}

const STATUS_OPTIONS: OrderStatus[] = ['en_attente', 'confirmee', 'expediee', 'livree'];

export function CommandesAtelierSection({
  user,
  authReady,
  isAdmin,
  products,
  onSignIn,
  onSignOut,
  onCatalogUpdated,
  onEnterBoutique,
  onOpenAdmin,
}: CommandesAtelierSectionProps) {
  const [myOrders, setMyOrders] = useState<FirestoreOrder[]>([]);
  const [adminOrders, setAdminOrders] = useState<FirestoreOrder[]>([]);
  const [activeTab, setActiveTab] = useState<'mes-commandes' | 'atelier-commandes' | 'catalogue'>(
    isAdmin ? 'atelier-commandes' : 'mes-commandes',
  );
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [itemsByOrder, setItemsByOrder] = useState<Record<string, FirestoreOrderItemRecord[]>>({});
  const [loadingItemsId, setLoadingItemsId] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [sectionError, setSectionError] = useState('');
  const [retryTick, setRetryTick] = useState(0);
  const [statusFeedback, setStatusFeedback] = useState('');
  const [seedingCatalog, setSeedingCatalog] = useState(false);
  const [savingProductId, setSavingProductId] = useState<string | null>(null);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [subtitleDrafts, setSubtitleDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    const nextPrices: Record<string, string> = {};
    const nextSubtitles: Record<string, string> = {};
    products.forEach((p) => {
      nextPrices[p.id] = String(p.priceFcfa);
      nextSubtitles[p.id] = p.subtitle;
    });
    setPriceDrafts(nextPrices);
    setSubtitleDrafts(nextSubtitles);
  }, [products]);

  useEffect(() => {
    if (isAdmin && activeTab === 'mes-commandes') {
      setActiveTab('atelier-commandes');
    }
    if (!isAdmin && activeTab !== 'mes-commandes') {
      setActiveTab('mes-commandes');
    }
  }, [isAdmin, activeTab]);

  useEffect(() => {
    if (!authReady || !user?.uid || !user.emailVerified) {
      setMyOrders([]);
      return;
    }
    setSectionError('');
    const unsub = subscribeMyOrders(
      user.uid,
      (orders) => {
        setMyOrders(orders);
        setSectionError('');
      },
      (err) => setSectionError(toFriendlyDatabaseErrorMessage(err)),
    );
    return unsub;
  }, [authReady, user?.uid, user?.emailVerified, retryTick]);

  useEffect(() => {
    if (!authReady || !user?.uid || !isAdmin) {
      setAdminOrders([]);
      return;
    }
    setSectionError('');
    const unsub = subscribeAdminOrders(
      (orders) => {
        setAdminOrders(orders);
        setSectionError('');
      },
      (err) => setSectionError(toFriendlyDatabaseErrorMessage(err)),
    );
    return unsub;
  }, [authReady, user?.uid, isAdmin, retryTick]);

  const handleLogin = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      await onSignIn();
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : 'La connexion Google a été annulée ou bloquée.',
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleToggleOrderItems = async (order: FirestoreOrder) => {
    if (expandedOrderId === order.id) {
      setExpandedOrderId(null);
      return;
    }
    setExpandedOrderId(order.id);
    if (itemsByOrder[order.id]) return;

    setLoadingItemsId(order.id);
    setSectionError('');
    try {
      const items = await fetchOrderItems(order.id, order.customerId, isAdmin);
      setItemsByOrder((prev) => ({ ...prev, [order.id]: items }));
    } catch (err) {
      setSectionError(toFriendlyDatabaseErrorMessage(err));
    } finally {
      setLoadingItemsId(null);
    }
  };

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setStatusFeedback('');
    setSectionError('');
    try {
      await updateOrderStatusInFirestore(orderId, nextStatus);
      setStatusFeedback(`Statut mis à jour : ${ORDER_STATUS_LABELS[nextStatus]}.`);
    } catch (err) {
      setSectionError(toFriendlyDatabaseErrorMessage(err));
    }
  };

  const handleSeedCatalog = async () => {
    setSeedingCatalog(true);
    setStatusFeedback('');
    setSectionError('');
    try {
      await seedCatalogToFirestore(products);
      setStatusFeedback(
        `Les ${products.length} modèles Héritage — Zinder ont été synchronisés dans Firestore.`,
      );
    } catch (err) {
      setSectionError(toFriendlyDatabaseErrorMessage(err));
    } finally {
      setSeedingCatalog(false);
    }
  };

  const handleSaveProduct = async (bag: BagProduct) => {
    const parsedPrice = Number.parseInt(priceDrafts[bag.id] ?? String(bag.priceFcfa), 10);
    const nextPrice =
      Number.isFinite(parsedPrice) && parsedPrice >= 1000 ? parsedPrice : bag.priceFcfa;
    const nextSubtitle = (subtitleDrafts[bag.id] ?? bag.subtitle).trim() || bag.subtitle;

    const updated: BagProduct = {
      ...bag,
      priceFcfa: nextPrice,
      subtitle: nextSubtitle.slice(0, 160),
    };

    setSavingProductId(bag.id);
    setStatusFeedback('');
    setSectionError('');
    try {
      await updateProductInFirestore(updated);
      onCatalogUpdated(products.map((p) => (p.id === bag.id ? updated : p)));
      setStatusFeedback(`Modèle ${bag.name} mis à jour dans la base de données.`);
    } catch (err) {
      setSectionError(toFriendlyDatabaseErrorMessage(err));
    } finally {
      setSavingProductId(null);
    }
  };

  const displayedOrders = activeTab === 'atelier-commandes' && isAdmin ? adminOrders : myOrders;

  return (
    <section id="commandes" className="bg-[#FAF7F2] border-b border-[#1A1410]/10">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 py-16 md:py-24 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#1A1410]/10 pb-8">
          <div className="space-y-3 max-w-2xl">
            <p className="text-xs tracking-[0.14em] text-[#9E7B42] font-semibold">
              Base de données · Suivi Maison TALLIT
            </p>
            <h2 className="font-serif text-[clamp(2rem,3.4vw,3rem)] leading-[1.08] font-semibold text-[#1A1410]">
              {isAdmin ? 'Espace Atelier & Commandes' : 'Vos Commandes'}
            </h2>
            <p className="text-sm md:text-[15px] text-[#6B5E51]">
              Retrouvez l&apos;historique de vos commandes enregistrées dans la base de données et leur
              avancement de préparation à Niamey.
            </p>
          </div>

          {user && (
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer"
                >
                  <span>Ouvrir /admin</span>
                </button>
              )}
              <div className="px-3.5 py-2 rounded-md bg-[#EFE8DC] border border-[#1A1410]/10 text-xs">
                <p className="font-medium text-[#1A1410]">{user.displayName || 'Client'}</p>
                <p className="text-[#6B5E51]">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#1A1410]/20 rounded-md text-[#1A1410] hover:bg-[#EFE8DC] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Déconnexion</span>
              </button>
            </div>
          )}
        </div>

        {!authReady ? (
          <div className="py-12 text-sm text-[#6B5E51]">Chargement de votre espace...</div>
        ) : !user ? (
          <div className="max-w-xl bg-[#EFE8DC] border border-[#1A1410]/12 rounded-xl p-8 space-y-5">
            <div className="flex items-center gap-3">
              <Database className="w-5 h-5 text-[#9E7B42]" />
              <h3 className="font-serif text-2xl font-semibold text-[#1A1410]">
                Connexion sécurisée avec Google
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-[#6B5E51]">
              Connectez-vous avec votre compte Google pour enregistrer vos commandes en base de
              données, consulter leur statut de préparation ou administrer le catalogue Maison
              TALLIT.
            </p>
            {authError && (
              <p role="alert" className="text-xs font-medium text-[#8B3A2B]">
                {authError}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleLogin()}
                className="inline-flex items-center gap-2 px-5 py-3 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" />
                <span>{authBusy ? 'Connexion...' : 'Se connecter avec Google'}</span>
              </button>
              <button
                type="button"
                onClick={onEnterBoutique}
                className="px-5 py-3 text-xs font-medium bg-white border border-[#1A1410]/20 text-[#1A1410] rounded-md hover:bg-[#FAF7F2] cursor-pointer"
              >
                Retour à la boutique
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {isAdmin && (
              <div
                className="flex flex-wrap items-center gap-1 p-1 bg-[#EFE8DC] rounded-lg w-fit"
                role="tablist"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'atelier-commandes'}
                  onClick={() => setActiveTab('atelier-commandes')}
                  className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    activeTab === 'atelier-commandes'
                      ? 'bg-white text-[#1A1410] shadow-sm'
                      : 'text-[#6B5E51] hover:text-[#1A1410]'
                  }`}
                >
                  Toutes les commandes ({adminOrders.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'catalogue'}
                  onClick={() => setActiveTab('catalogue')}
                  className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    activeTab === 'catalogue'
                      ? 'bg-white text-[#1A1410] shadow-sm'
                      : 'text-[#6B5E51] hover:text-[#1A1410]'
                  }`}
                >
                  Catalogue Firestore ({products.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'mes-commandes'}
                  onClick={() => setActiveTab('mes-commandes')}
                  className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    activeTab === 'mes-commandes'
                      ? 'bg-white text-[#1A1410] shadow-sm'
                      : 'text-[#6B5E51] hover:text-[#1A1410]'
                  }`}
                >
                  Mes commandes ({myOrders.length})
                </button>
              </div>
            )}

            {statusFeedback && (
              <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-[#EFE8DC] border border-[#9E7B42]/40 text-xs font-medium text-[#1A1410]">
                <CheckCircle2 className="w-4 h-4 text-[#9E7B42] shrink-0" />
                <span>{statusFeedback}</span>
              </div>
            )}

            {sectionError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg bg-[#8B3A2B]/10 border border-[#8B3A2B]/35 text-xs font-medium text-[#8B3A2B]"
              >
                <span>{sectionError}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSectionError('');
                      setRetryTick((t) => t + 1);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#1A1410] text-[#FAF7F2] hover:bg-[#9E7B42] transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Réessayer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSectionError('')}
                    aria-label="Fermer le message d’erreur"
                    className="p-1 text-[#8B3A2B] hover:opacity-75 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'catalogue' && isAdmin ? (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl bg-[#EFE8DC] border border-[#1A1410]/10">
                  <div className="space-y-1">
                    <h3 className="font-serif text-xl font-semibold text-[#1A1410]">
                      Synchronisation du catalogue
                    </h3>
                    <p className="text-xs text-[#6B5E51]">
                      Enregistrez ou mettez à jour les {products.length} pièces Héritage — Zinder dans la collection
                      Firestore sans dupliquer aucune photographie.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={seedingCatalog}
                    onClick={() => void handleSeedCatalog()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${seedingCatalog ? 'animate-spin' : ''}`} />
                    <span>
                      {seedingCatalog
                        ? 'Synchronisation...'
                        : `Synchroniser les ${products.length} modèles`}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {products.map((bag) => (
                    <div
                      key={bag.id}
                      className="p-5 rounded-xl bg-white border border-[#1A1410]/12 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h4 className="font-serif text-xl font-semibold text-[#1A1410]">
                            {bag.name}
                          </h4>
                          <p className="text-xs text-[#6B5E51]">
                            {bag.category} · {bag.type} · {bag.sku}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-[#9E7B42] tabular-nums">
                          {formatFcfa(bag.priceFcfa)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label
                            htmlFor={`price-${bag.id}`}
                            className="block text-[11px] font-medium text-[#6B5E51]"
                          >
                            Prix (FCFA)
                          </label>
                          <input
                            id={`price-${bag.id}`}
                            type="number"
                            min={1000}
                            step={500}
                            value={priceDrafts[bag.id] ?? String(bag.priceFcfa)}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({ ...prev, [bag.id]: e.target.value }))
                            }
                            className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/15 rounded-md text-[#1A1410]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor={`sub-${bag.id}`}
                            className="block text-[11px] font-medium text-[#6B5E51]"
                          >
                            Sous-titre
                          </label>
                          <input
                            id={`sub-${bag.id}`}
                            type="text"
                            maxLength={160}
                            value={subtitleDrafts[bag.id] ?? bag.subtitle}
                            onChange={(e) =>
                              setSubtitleDrafts((prev) => ({
                                ...prev,
                                [bag.id]: e.target.value,
                              }))
                            }
                            className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/15 rounded-md text-[#1A1410]"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={savingProductId === bag.id}
                          onClick={() => void handleSaveProduct(bag)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>
                            {savingProductId === bag.id ? 'Enregistrement...' : 'Enregistrer'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : displayedOrders.length === 0 ? (
              <div className="py-14 px-6 text-center bg-[#EFE8DC] rounded-xl border border-[#1A1410]/10 space-y-4">
                <Package className="w-7 h-7 text-[#9E7B42] mx-auto" />
                <p className="font-serif text-2xl text-[#1A1410]">
                  Aucune commande enregistrée pour le moment.
                </p>
                <p className="text-sm text-[#6B5E51] max-w-md mx-auto">
                  Ajoutez une pièce depuis la boutique puis finalisez votre panier pour enregistrer
                  votre commande dans la base de données.
                </p>
                <button
                  type="button"
                  onClick={onEnterBoutique}
                  className="px-5 py-2.5 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer"
                >
                  Ouvrir la boutique
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {displayedOrders.map((order) => {
                  const isExpanded = expandedOrderId === order.id;
                  const lineItems = itemsByOrder[order.id] ?? [];
                  return (
                    <article
                      key={order.id}
                      className="p-6 rounded-xl bg-white border border-[#1A1410]/12 space-y-4"
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-3">
                            <h3 className="font-serif text-xl font-semibold text-[#1A1410]">
                              Commande #{order.orderNumber}
                            </h3>
                            <span className="text-xs font-semibold text-[#9E7B42]">
                              {ORDER_STATUS_LABELS[order.status]}
                            </span>
                          </div>
                          <p className="text-xs text-[#6B5E51]">
                            {order.customerName} · {order.phone} · {order.address}, {order.city}
                          </p>
                          <p className="text-xs text-[#1A1410]/85">{order.itemsSummary}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-4 shrink-0">
                          <div className="text-right">
                            <p className="text-base font-bold text-[#1A1410] tabular-nums">
                              {formatFcfa(order.totalFcfa)}
                            </p>
                            <p className="text-[11px] text-[#6B5E51]">
                              {new Date(order.createdAtMs).toLocaleDateString('fr-FR')}
                            </p>
                          </div>

                          {isAdmin && activeTab === 'atelier-commandes' && (
                            <select
                              aria-label={`Statut de la commande ${order.orderNumber}`}
                              value={order.status}
                              onChange={(e) =>
                                void handleStatusChange(order.id, e.target.value as OrderStatus)
                              }
                              className="px-3 py-2 text-xs font-medium bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md text-[#1A1410] cursor-pointer"
                            >
                              {STATUS_OPTIONS.map((statusOption) => (
                                <option key={statusOption} value={statusOption}>
                                  {ORDER_STATUS_LABELS[statusOption]}
                                </option>
                              ))}
                            </select>
                          )}

                          <button
                            type="button"
                            onClick={() => void handleToggleOrderItems(order)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#EFE8DC] text-[#1A1410] rounded-md hover:bg-[#E3DACB] cursor-pointer"
                          >
                            <span>Détails</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="pt-4 border-t border-[#1A1410]/10">
                          {loadingItemsId === order.id ? (
                            <p className="text-xs text-[#6B5E51]">Chargement des articles...</p>
                          ) : lineItems.length === 0 ? (
                            <p className="text-xs text-[#6B5E51]">{order.itemsSummary}</p>
                          ) : (
                            <ul className="space-y-2 text-xs">
                              {lineItems.map((item) => (
                                <li
                                  key={item.id}
                                  className="flex items-center justify-between py-1.5 border-b border-[#1A1410]/6 last:border-b-0"
                                >
                                  <span className="text-[#1A1410]">
                                    {item.quantity}x <strong>{item.productName}</strong> —{' '}
                                    {item.colorName}
                                  </span>
                                  <span className="font-semibold text-[#1A1410] tabular-nums">
                                    {formatFcfa(item.unitPriceFcfa * item.quantity)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
