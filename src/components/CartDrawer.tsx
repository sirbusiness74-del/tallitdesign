import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Minus,
  Plus,
  Trash2,
  CheckCircle2,
  ArrowLeft,
  MessageCircle,
  LogIn,
  ClipboardList,
} from 'lucide-react';
import {
  BagProduct,
  ColorwayOption,
  buildWhatsappOrderUrl,
  formatFcfa,
} from '../data/collections';
import { createOrderWithItems } from '../services/firestoreShop';
import { BagSilhouetteIcon } from './BagSilhouetteIcon';

export interface CartItem {
  key: string;
  bag: BagProduct;
  colorway: ColorwayOption;
  quantity: number;
}

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  user: User | null;
  authReady: boolean;
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  onSignIn: () => Promise<void>;
  onOpenOrdersTab: () => void;
  onFatalError: (err: Error) => void;
}

interface OrderConfirmation {
  orderNumber: string;
  customerName: string;
  totalFcfa: number;
  paymentMethod: string;
  whatsappUrl: string;
}

export function CartDrawer({
  isOpen,
  items,
  user,
  authReady,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onSignIn,
  onOpenOrdersTab,
  onFatalError,
}: CartDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Niamey, Niger');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'mobile'>('cod');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);

  useEffect(() => {
    if (user?.displayName && !fullName.trim()) {
      setFullName(user.displayName);
    }
  }, [user?.displayName, fullName]);

  const subtotal = items.reduce((sum, item) => sum + item.bag.priceFcfa * item.quantity, 0);

  const whatsappCartSummary = (orderNum?: string) => {
    const lines = items
      .map(
        (item) =>
          `- ${item.quantity}x ${item.bag.name} (${item.colorway.name}) : ${formatFcfa(
            item.bag.priceFcfa * item.quantity,
          )}`,
      )
      .join('\n');
    const prefix = orderNum
      ? `Bonjour Maison TALLIT, je confirme ma commande #${orderNum} :`
      : 'Bonjour Maison TALLIT, je souhaite commander :';
    return buildWhatsappOrderUrl(
      `${prefix}\n${lines}\nTotal : ${formatFcfa(subtotal)}`,
    );
  };

  const handleClose = () => {
    if (step === 'confirmed') {
      setStep('bag');
    }
    setFormError('');
    onClose();
  };

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setFormError('');
    try {
      await onSignIn();
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Impossible d’ouvrir la connexion Google.',
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanAddr = address.trim();
    const cleanCity = city.trim();

    if (cleanName.length < 2) {
      setFormError('Veuillez indiquer votre nom complet (au moins 2 caractères).');
      return;
    }
    if (cleanPhone.length < 6) {
      setFormError('Veuillez renseigner un numéro de téléphone ou WhatsApp valide.');
      return;
    }
    if (cleanAddr.length < 3 || cleanCity.length < 2) {
      setFormError('Veuillez compléter votre adresse et votre ville de livraison.');
      return;
    }
    if (!user || !user.emailVerified) {
      setFormError(
        'Connectez-vous avec Google ci-dessus pour enregistrer la commande dans la base de données.',
      );
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      const result = await createOrderWithItems({
        customerName: cleanName,
        phone: cleanPhone,
        address: cleanAddr,
        city: cleanCity,
        paymentMethod,
        items: items.map((item) => ({
          productId: item.bag.id,
          productName: item.bag.name,
          colorName: item.colorway.name,
          quantity: item.quantity,
          unitPriceFcfa: item.bag.priceFcfa,
        })),
      });

      setConfirmation({
        orderNumber: result.orderNumber,
        customerName: cleanName,
        totalFcfa: result.totalFcfa,
        paymentMethod:
          paymentMethod === 'cod' ? 'Paiement à la livraison' : 'Mobile Money / Virement',
        whatsappUrl: whatsappCartSummary(result.orderNumber),
      });
      onClearCart();
      setStep('confirmed');
    } catch (error) {
      onFatalError(error instanceof Error ? error : new Error(String(error)));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-label="Panier et commande Maison TALLIT"
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] h-full bg-[#FAF7F2] border-l border-[#1A1410]/12 flex flex-col justify-between shadow-2xl"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-[#1A1410]/10 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {step === 'checkout' && (
                  <button
                    type="button"
                    onClick={() => {
                      setStep('bag');
                      setFormError('');
                    }}
                    aria-label="Retour au panier"
                    className="p-1.5 rounded hover:bg-[#EFE8DC] text-[#1A1410] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <h2 className="font-serif text-2xl font-semibold text-[#1A1410]">
                  {step === 'bag' && 'Votre Panier'}
                  {step === 'checkout' && 'Finaliser la commande'}
                  {step === 'confirmed' && 'Commande enregistrée'}
                </h2>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Fermer le panier"
                className="w-9 h-9 flex items-center justify-center rounded-md border border-[#1A1410]/15 bg-white hover:bg-[#EFE8DC] text-[#1A1410] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {step === 'confirmed' && confirmation ? (
                <div className="py-6 space-y-5">
                  <div className="p-6 rounded-xl bg-[#EFE8DC] border border-[#1A1410]/10 space-y-4">
                    <div className="flex items-center gap-3 text-[#1A1410]">
                      <CheckCircle2 className="w-6 h-6 text-[#9E7B42] shrink-0" />
                      <div>
                        <p className="text-xs text-[#6B5E51]">Enregistrée dans la base de données</p>
                        <p className="font-serif text-xl font-semibold text-[#1A1410]">
                          Commande #{confirmation.orderNumber}
                        </p>
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-[#6B5E51]">
                      Merci {confirmation.customerName}. Votre commande Maison TALLIT est enregistrée
                      avec son code d&apos;authentification TZ-H-01-2026.
                    </p>

                    <div className="pt-4 border-t border-[#1A1410]/12 space-y-1.5 text-xs text-[#6B5E51]">
                      <div className="flex justify-between">
                        <span>Statut</span>
                        <span className="font-medium text-[#1A1410]">En attente de confirmation</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Règlement</span>
                        <span className="font-medium text-[#1A1410]">{confirmation.paymentMethod}</span>
                      </div>
                      <div className="flex justify-between text-sm pt-1">
                        <span className="font-medium text-[#1A1410]">Montant total</span>
                        <span className="font-bold text-[#1A1410] tabular-nums">
                          {formatFcfa(confirmation.totalFcfa)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        handleClose();
                        onOpenOrdersTab();
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 py-3.5 text-sm font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer"
                    >
                      <ClipboardList className="w-4 h-4" />
                      <span>Suivre mes commandes</span>
                    </button>

                    <a
                      href={confirmation.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 py-3 text-xs font-semibold bg-[#EFE8DC] text-[#1A1410] rounded-md hover:bg-[#E3DACB] transition-colors"
                    >
                      <MessageCircle className="w-4 h-4 text-[#9E7B42]" />
                      <span>Notifier l&apos;atelier sur WhatsApp</span>
                    </a>
                  </div>
                </div>
              ) : items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16 space-y-4">
                  <p className="font-serif text-2xl text-[#1A1410]">Votre panier est vide.</p>
                  <p className="text-sm text-[#6B5E51] max-w-[30ch]">
                    Explorez la collection Héritage — Zinder et sélectionnez vos pièces en cuir
                    brodé.
                  </p>
                  <div className="flex flex-col gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="px-5 py-2.5 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] cursor-pointer"
                    >
                      Découvrir la boutique
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleClose();
                        onOpenOrdersTab();
                      }}
                      className="px-5 py-2 text-xs font-medium text-[#9E7B42] hover:text-[#1A1410] underline underline-offset-4 cursor-pointer"
                    >
                      Consulter mes commandes
                    </button>
                  </div>
                </div>
              ) : step === 'bag' ? (
                <div className="space-y-6">
                  <ul className="divide-y divide-[#1A1410]/10">
                    {items.map((item) => (
                      <li key={item.key} className="py-5 first:pt-0 flex items-start gap-4">
                        <BagSilhouetteIcon
                          silhouette={item.bag.type}
                          swatchColor={item.colorway.swatch}
                          className="w-16 h-16 shrink-0"
                        />
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-serif text-lg font-semibold text-[#1A1410] leading-snug">
                                {item.bag.name}
                              </h3>
                              <p className="text-xs text-[#6B5E51]">
                                {item.bag.category} · {item.colorway.name}
                              </p>
                            </div>
                            <span className="text-sm font-bold text-[#1A1410] tabular-nums shrink-0">
                              {formatFcfa(item.bag.priceFcfa * item.quantity)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between pt-2">
                            <div className="inline-flex items-center border border-[#1A1410]/15 rounded-md bg-white">
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.key, -1)}
                                aria-label={`Diminuer la quantité de ${item.bag.name}`}
                                className="w-8 h-8 flex items-center justify-center text-[#1A1410] hover:bg-[#EFE8DC] cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-8 text-center text-xs font-medium tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.key, 1)}
                                aria-label={`Augmenter la quantité de ${item.bag.name}`}
                                className="w-8 h-8 flex items-center justify-center text-[#1A1410] hover:bg-[#EFE8DC] cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.key)}
                              aria-label={`Retirer ${item.bag.name}`}
                              className="inline-flex items-center gap-1 text-xs text-[#6B5E51] hover:text-[#1A1410] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Retirer</span>
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onOpenOrdersTab();
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9E7B42] hover:text-[#1A1410] underline underline-offset-4 cursor-pointer"
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    <span>Voir mes commandes précédentes</span>
                  </button>
                </div>
              ) : (
                <form id="checkout-form" onSubmit={handleConfirmOrder} className="space-y-4">
                  <div className="p-4 rounded-lg bg-[#EFE8DC] border border-[#1A1410]/10 text-xs space-y-2.5">
                    {!authReady ? (
                      <p className="text-[#6B5E51]">Vérification de votre session...</p>
                    ) : user ? (
                      <div className="space-y-0.5">
                        <p className="font-medium text-[#1A1410]">
                          Compte connecté : {user.displayName || user.email}
                        </p>
                        <p className="text-[#6B5E51]">
                          Votre commande sera sauvegardée dans la base de données Maison TALLIT.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <p className="font-medium text-[#1A1410]">
                          Connexion Google requise pour enregistrer la commande
                        </p>
                        <p className="text-[#6B5E51]">
                          Connectez-vous en un clic ou envoyez votre panier directement par
                          WhatsApp ci-dessous.
                        </p>
                        <button
                          type="button"
                          disabled={signingIn}
                          onClick={() => void handleGoogleSignIn()}
                          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>{signingIn ? 'Connexion...' : 'Se connecter avec Google'}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="chk-name" className="block text-xs font-medium text-[#1A1410]">
                      Nom complet
                    </label>
                    <input
                      id="chk-name"
                      type="text"
                      required
                      maxLength={120}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Votre nom et prénom"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#1A1410]/20 rounded-md text-[#1A1410] focus-visible:outline-2 focus-visible:outline-[#9E7B42]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="chk-phone" className="block text-xs font-medium text-[#1A1410]">
                      Téléphone / WhatsApp
                    </label>
                    <input
                      id="chk-phone"
                      type="tel"
                      required
                      maxLength={32}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+227 00 00 00 00"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#1A1410]/20 rounded-md text-[#1A1410] focus-visible:outline-2 focus-visible:outline-[#9E7B42]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="chk-addr" className="block text-xs font-medium text-[#1A1410]">
                      Adresse ou quartier
                    </label>
                    <input
                      id="chk-addr"
                      type="text"
                      required
                      maxLength={200}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Quartier Plateau"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#1A1410]/20 rounded-md text-[#1A1410] focus-visible:outline-2 focus-visible:outline-[#9E7B42]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="chk-city" className="block text-xs font-medium text-[#1A1410]">
                      Ville et pays
                    </label>
                    <input
                      id="chk-city"
                      type="text"
                      required
                      maxLength={100}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#1A1410]/20 rounded-md text-[#1A1410] focus-visible:outline-2 focus-visible:outline-[#9E7B42]"
                    />
                  </div>

                  <div className="space-y-2 pt-2">
                    <span className="block text-xs font-medium text-[#1A1410]">
                      Mode de règlement
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('cod')}
                        className={`px-3 py-2.5 text-xs font-medium rounded-md border text-left transition-colors cursor-pointer ${
                          paymentMethod === 'cod'
                            ? 'bg-[#1A1410] text-[#FAF7F2] border-[#1A1410]'
                            : 'bg-white text-[#1A1410] border-[#1A1410]/20'
                        }`}
                      >
                        À la livraison
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('mobile')}
                        className={`px-3 py-2.5 text-xs font-medium rounded-md border text-left transition-colors cursor-pointer ${
                          paymentMethod === 'mobile'
                            ? 'bg-[#1A1410] text-[#FAF7F2] border-[#1A1410]'
                            : 'bg-white text-[#1A1410] border-[#1A1410]/20'
                        }`}
                      >
                        Mobile Money
                      </button>
                    </div>
                  </div>

                  {formError && (
                    <p role="alert" className="text-xs font-medium text-[#8B3A2B]">
                      {formError}
                    </p>
                  )}
                </form>
              )}
            </div>

            {/* Footer Totals & Actions */}
            {items.length > 0 && step !== 'confirmed' && (
              <div className="px-6 py-5 border-t border-[#1A1410]/10 bg-white space-y-3">
                <div className="flex justify-between text-base font-bold text-[#1A1410]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatFcfa(subtotal)}</span>
                </div>

                {step === 'bag' ? (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setStep('checkout')}
                      className="w-full py-3.5 text-sm font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer"
                    >
                      Valider la commande
                    </button>
                    <a
                      href={whatsappCartSummary()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 py-3 text-xs font-semibold bg-[#EFE8DC] text-[#1A1410] rounded-md hover:bg-[#E3DACB] transition-colors"
                    >
                      <MessageCircle className="w-4 h-4 text-[#9E7B42]" />
                      <span>Envoyer le panier sur WhatsApp</span>
                    </a>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="submit"
                      form="checkout-form"
                      disabled={submitting || !user}
                      className="w-full py-3.5 text-sm font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {submitting
                        ? 'Enregistrement en cours...'
                        : `Enregistrer la commande — ${formatFcfa(subtotal)}`}
                    </button>
                    {!user && (
                      <a
                        href={whatsappCartSummary()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold bg-[#EFE8DC] text-[#1A1410] rounded-md hover:bg-[#E3DACB] transition-colors"
                      >
                        <MessageCircle className="w-4 h-4 text-[#9E7B42]" />
                        <span>Commander via WhatsApp sans compte</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
