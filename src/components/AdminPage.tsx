import { FormEvent, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  FileText,
  Image as ImageIcon,
  KeyRound,
  Layers,
  LogIn,
  LogOut,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  BAG_COLLECTION,
  BagProduct,
  CATEGORY_LIST,
  ColorwayOption,
  MAISON_PHOTO_URL,
  ProductCategory,
  SilhouetteType,
  formatFcfa,
} from '../data/collections';
import {
  handleMediaImageError,
  resolveMediaSrc,
  uploadPersistentAdminImage,
} from '../utils/imageUpload';
import {
  ARTICLE_CATEGORIES,
  ArticleCategory,
  ArticleRecord,
  AtelierSettingsRecord,
  FirestoreOrder,
  ORDER_STATUS_LABELS,
  OrderStatus,
  StaffRole,
  StaffUserRecord,
  createAdminUserInFirestore,
  createArticleInFirestore,
  createProductInFirestore,
  deleteAdminUserFromFirestore,
  deleteArticleFromFirestore,
  deleteProductFromFirestore,
  fetchAdminUsersFromFirestore,
  fetchAtelierSettingsFromFirestore,
  saveAtelierSettingsInFirestore,
  seedCatalogToFirestore,
  subscribeAdminOrders,
  toFriendlyDatabaseErrorMessage,
  updateArticleInFirestore,
  updateOrderStatusInFirestore,
  updateProductInFirestore,
} from '../services/firestoreShop';

export interface AdminRoleSession {
  token: string;
  role: StaffRole;
  user: {
    nom: string;
    email: string;
    role: StaffRole;
  };
}

interface AdminPageProps {
  user: User | null;
  authReady: boolean;
  products: BagProduct[];
  articles: ArticleRecord[];
  roleSession: AdminRoleSession | null;
  onRoleSessionChange: (session: AdminRoleSession | null) => void;
  onSignInGoogle: () => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  onCatalogUpdated: (nextProducts: BagProduct[]) => void;
  onArticlesUpdated: (nextArticles: ArticleRecord[]) => void;
  onEnterBoutique: () => void;
}

type AdminTab = 'produits' | 'articles' | 'admins' | 'commandes' | 'parametres';

const SILHOUETTES: SilhouetteType[] = ['Sac à main', 'Sac ordinateur'];
const STATUS_OPTIONS: OrderStatus[] = ['en_attente', 'confirmee', 'expediee', 'livree'];

async function parseApiJson<T>(resp: Response): Promise<T> {
  const rawText = await resp.text();
  if (!rawText) {
    return {} as T;
  }
  try {
    return JSON.parse(rawText) as T;
  } catch {
    const cleaned = rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
    throw new Error(
      `Le serveur API n’a pas renvoyé de JSON (HTTP ${resp.status})${cleaned ? ` : ${cleaned}` : ''}.`,
    );
  }
}

export function AdminPage({
  user,
  authReady,
  products,
  articles,
  roleSession,
  onRoleSessionChange,
  onSignInGoogle,
  onSignOutGoogle,
  onCatalogUpdated,
  onArticlesUpdated,
  onEnterBoutique,
}: AdminPageProps) {
  const [loginMode, setLoginMode] = useState<StaffRole>('super_admin');
  const [superCode, setSuperCode] = useState('');
  const [bootstrapCode, setBootstrapCode] = useState('');
  const [bootstrapConfirm, setBootstrapConfirm] = useState('');
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('produits');

  // Products state
  const [showAddProductForm, setShowAddProductForm] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdType, setNewProdType] = useState<SilhouetteType>('Sac à main');
  const [newProdCategory, setNewProdCategory] = useState<ProductCategory>('Pour Elle');
  const [newProdPrice, setNewProdPrice] = useState('50000');
  const [newProdColors, setNewProdColors] = useState('Rouge Orangé, Bleu Marine, Marron Clair');
  const [newProdSubtitle, setNewProdSubtitle] = useState('');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdImage, setNewProdImage] = useState('/assets/tallit/damagaram.jpeg');
  const [newProdVariants, setNewProdVariants] = useState<ColorwayOption[]>([]);
  const [prodBusy, setProdBusy] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    name: string;
    priceFcfa: string;
    category: ProductCategory;
    type: SilhouetteType;
    subtitle: string;
    description: string;
    image: string;
    colorways: ColorwayOption[];
  } | null>(null);
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);

  // Grouping multiple models / colors into one single card
  const [showGroupPanel, setShowGroupPanel] = useState(false);
  const [groupPrimaryId, setGroupPrimaryId] = useState<string>('');
  const [groupSelectedIds, setGroupSelectedIds] = useState<string[]>([]);
  const [groupDeleteMerged, setGroupDeleteMerged] = useState(true);

  // Articles state
  const [showAddArticleForm, setShowAddArticleForm] = useState(true);
  const [artTitle, setArtTitle] = useState('');
  const [artCategory, setArtCategory] = useState<ArticleCategory>('Patrimoine');
  const [artExcerpt, setArtExcerpt] = useState('');
  const [artContent, setArtContent] = useState('');
  const [artImage, setArtImage] = useState('');
  const [artBusy, setArtBusy] = useState(false);
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [artEditDraft, setArtEditDraft] = useState<{
    title: string;
    category: ArticleCategory;
    excerpt: string;
    content: string;
    image: string;
  } | null>(null);
  const [confirmDeleteArtId, setConfirmDeleteArtId] = useState<string | null>(null);
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState('');

  // Super Admin: Admins list & create form
  const [staffUsers, setStaffUsers] = useState<StaffUserRecord[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [showAddAdminForm, setShowAddAdminForm] = useState(false);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [adminCreateBusy, setAdminCreateBusy] = useState(false);
  const [confirmDeleteAdminUid, setConfirmDeleteAdminUid] = useState<string | null>(null);

  // Super Admin: Orders & Settings
  const [orders, setOrders] = useState<FirestoreOrder[]>([]);
  const [atelierSettings, setAtelierSettings] = useState<AtelierSettingsRecord | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [seedingCatalog, setSeedingCatalog] = useState(false);
  const [staffLoadError, setStaffLoadError] = useState('');
  const [staffRetryTick, setStaffRetryTick] = useState(0);

  const isSuperAdmin = roleSession?.role === 'super_admin';

  // Enforce strict tab isolation for Admin Simple
  useEffect(() => {
    if (roleSession?.role === 'admin' && activeTab !== 'produits' && activeTab !== 'articles') {
      setActiveTab('produits');
    }
  }, [roleSession?.role, activeTab]);

  // Check server status for Super Admin code setup
  useEffect(() => {
    let active = true;
    void fetch('/api/admin/status', { headers: { Accept: 'application/json' } })
      .then((res) => parseApiJson<{ envConfigured?: boolean; needsBootstrap?: boolean }>(res))
      .then((data) => {
        if (!active) return;
        setEnvConfigured(Boolean(data.envConfigured));
        setNeedsBootstrap(Boolean(data.needsBootstrap));
      })
      .catch(() => {
        // Ignore transient status fetch issues
      });
    return () => {
      active = false;
    };
  }, [roleSession]);

  // Load Super Admin only resources (Admins list, Orders, Atelier Settings)
  useEffect(() => {
    if (!user?.uid || !user.emailVerified || roleSession?.role !== 'super_admin') {
      setStaffUsers([]);
      setOrders([]);
      setStaffLoadError('');
      return;
    }

    setStaffLoadError('');
    setLoadingStaff(true);
    void fetchAdminUsersFromFirestore()
      .then((list) => setStaffUsers(list))
      .catch((err) => setStaffLoadError(toFriendlyDatabaseErrorMessage(err)))
      .finally(() => setLoadingStaff(false));

    void fetchAtelierSettingsFromFirestore()
      .then((cfg) => setAtelierSettings(cfg))
      .catch((err) => setStaffLoadError(toFriendlyDatabaseErrorMessage(err)));

    const unsubOrders = subscribeAdminOrders(
      (list) => setOrders(list),
      (err) => setStaffLoadError(toFriendlyDatabaseErrorMessage(err)),
    );
    return unsubOrders;
  }, [user?.uid, user?.emailVerified, roleSession?.role, staffRetryTick]);

  const handleGoogleConnect = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      await onSignInGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'La connexion Google a été annulée.',
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleBootstrapSuperAdmin = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setAuthError('');
    if (bootstrapCode.trim().length < 4) {
      setAuthError('Le code spécial doit contenir au moins 4 caractères.');
      return;
    }
    if (bootstrapCode.trim() !== bootstrapConfirm.trim()) {
      setAuthError('Les deux saisies du code spécial ne correspondent pas.');
      return;
    }

    setAuthBusy(true);
    try {
      const firebaseIdToken = await user.getIdToken();
      const resp = await fetch('/api/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          code: bootstrapCode.trim(),
          firebaseIdToken,
        }),
      });
      const data = await parseApiJson<Partial<AdminRoleSession> & { error?: string }>(resp);
      if (!resp.ok || !data.token || !data.role || !data.user) {
        setAuthError(data.error || 'Initialisation impossible.');
        return;
      }
      setNeedsBootstrap(false);
      setBootstrapCode('');
      setBootstrapConfirm('');
      onRoleSessionChange({
        token: data.token,
        role: data.role,
        user: data.user,
      });
      setFeedback('Code spécial Super Admin initialisé. Session ouverte.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erreur réseau.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRoleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setAuthError('');
    setFeedback('');
    setAuthBusy(true);

    try {
      const firebaseIdToken = await user.getIdToken();
      const body =
        loginMode === 'super_admin'
          ? {
              mode: 'super_admin',
              code: superCode.trim(),
              firebaseIdToken,
            }
          : {
              mode: 'admin',
              email: adminEmailInput.trim(),
              password: adminPasswordInput.trim(),
              firebaseIdToken,
            };

      const resp = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await parseApiJson<
        Partial<AdminRoleSession> & {
          error?: string;
          needsBootstrap?: boolean;
        }
      >(resp);
      if (data.needsBootstrap) {
        setNeedsBootstrap(true);
      }
      if (!resp.ok || !data.token || !data.role || !data.user) {
        setAuthError(data.error || 'Code ou identifiants invalides.');
        return;
      }

      setSuperCode('');
      setAdminPasswordInput('');
      setActiveTab('produits');
      onRoleSessionChange({
        token: data.token,
        role: data.role,
        user: data.user,
      });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erreur de connexion.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRoleLogout = () => {
    onRoleSessionChange(null);
    setFeedback('');
    setAuthError('');
    setActiveTab('produits');
  };

  const formatUploadErrorMessage = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err);
    if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw) as { error?: string };
        if (parsed.error && /permission|denied/i.test(parsed.error)) {
          return 'Accès Firestore refusé : vérifiez que votre compte Google connecté est bien autorisé comme administrateur.';
        }
        return parsed.error || 'Erreur lors de la sauvegarde dans la base de données.';
      } catch {
        return 'Erreur lors de la sauvegarde dans la base de données.';
      }
    }
    return raw || 'Erreur lors de l’importation de la photo.';
  };

  const uploadImageFromComputer = async (
    file: File,
    target: string,
    onUrl: (url: string) => void | Promise<void>,
    successMessage?: string,
  ) => {
    setUploadError('');
    setFeedback('');
    if (!user || !user.emailVerified) {
      setUploadError('Veuillez d’abord vous connecter avec Google pour enregistrer une photo.');
      return;
    }

    setUploadingTarget(target);
    try {
      const firebaseIdToken = await user.getIdToken().catch(() => '');
      const { url } = await uploadPersistentAdminImage(file, {
        roleToken: roleSession?.token,
        firebaseIdToken,
      });

      await onUrl(url);
      setFeedback(successMessage || 'Photo enregistrée de façon permanente et visible sur le site.');
    } catch (err) {
      setUploadError(formatUploadErrorMessage(err));
    } finally {
      setUploadingTarget(null);
    }
  };

  // --- Product Handlers ---
  const handleCreateProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!newProdName.trim()) return;
    const price = Number.parseInt(newProdPrice, 10);
    if (!Number.isFinite(price) || price < 1000) {
      setFeedback('Veuillez saisir un prix valide en FCFA (minimum 1 000).');
      return;
    }

    setProdBusy(true);
    setFeedback('');
    try {
      const mainImg = newProdImage.trim() || '/assets/tallit/damagaram.jpeg';
      const cleanedVariants: ColorwayOption[] =
        newProdVariants.length > 0
          ? [
              {
                id: 'principale',
                name: 'Couleur principale',
                swatch: '#D14824',
                filterCss: 'none',
                image: mainImg,
              },
              ...newProdVariants.slice(0, 7),
            ]
          : [
              { id: 'rouge-orange', name: 'Rouge Orangé', swatch: '#D14824', filterCss: 'none', image: mainImg },
              { id: 'marron-clair', name: 'Marron Clair', swatch: '#9E6138', filterCss: 'sepia(0.18) brightness(0.96)', image: mainImg },
            ];

      const created = await createProductInFirestore({
        name: newProdName.trim(),
        type: newProdType,
        category: newProdCategory,
        priceFcfa: price,
        colorsLabel:
          newProdVariants.length > 0
            ? cleanedVariants.map((v) => v.name).join(', ').slice(0, 140)
            : newProdColors.trim() || 'Rouge Orangé, Marron Clair',
        subtitle: newProdSubtitle.trim() || 'Édition Héritage — Zinder',
        description:
          newProdDesc.trim() ||
          'Création artisanale brodée à la main inspirée du patrimoine du Damagaram.',
        sku: 'TZ-H-01-2026',
        image: mainImg,
        colorways: cleanedVariants,
      });
      onCatalogUpdated([created, ...products]);
      setNewProdName('');
      setNewProdSubtitle('');
      setNewProdDesc('');
      setNewProdImage('/assets/tallit/damagaram.jpeg');
      setNewProdVariants([]);
      setUploadError('');
      setShowAddProductForm(false);
      setFeedback(`Produit « ${created.name} » ajouté à la boutique.`);
    } catch (err) {
      setUploadError(toFriendlyDatabaseErrorMessage(err));
    } finally {
      setProdBusy(false);
    }
  };

  const handleQuickReplaceProductImage = async (bag: BagProduct, nextImageUrl: string) => {
    const previousProducts = products;
    const updatedColorways = bag.colorways.map((cw, idx) =>
      idx === 0 || !cw.image || cw.image === bag.image ? { ...cw, image: nextImageUrl } : cw,
    );
    const updated: BagProduct = {
      ...bag,
      image: nextImageUrl,
      colorways: updatedColorways,
    };
    onCatalogUpdated(previousProducts.map((p) => (p.id === bag.id ? updated : p)));
    try {
      await updateProductInFirestore(updated);
      setFeedback(`Photo principale de « ${bag.name} » remplacée et visible en boutique.`);
    } catch (err) {
      onCatalogUpdated(previousProducts);
      throw err;
    }
  };

  const startEditingProduct = (bag: BagProduct) => {
    setEditingProductId(bag.id);
    setEditDraft({
      name: bag.name,
      priceFcfa: String(bag.priceFcfa),
      category: bag.category,
      type: bag.type,
      subtitle: bag.subtitle,
      description: bag.description,
      image: bag.image,
      colorways: bag.colorways.map((c) => ({ ...c })),
    });
  };

  const handleSaveEditedProduct = async (bag: BagProduct) => {
    if (!editDraft) return;
    const parsedPrice = Number.parseInt(editDraft.priceFcfa, 10);
    const nextMainImg = editDraft.image.trim() || bag.image;
    const mainChanged = nextMainImg !== bag.image;
    const nextColorways =
      editDraft.colorways.length > 0
        ? editDraft.colorways.slice(0, 8).map((cw, idx) => {
            const currentCwImg = cw.image?.trim() || '';
            const shouldSyncToMain =
              !currentCwImg || (mainChanged && (idx === 0 || currentCwImg === bag.image));
            return {
              ...cw,
              id: cw.id || `col-${idx + 1}`,
              name: cw.name.trim() || `Couleur ${idx + 1}`,
              image: shouldSyncToMain ? nextMainImg : currentCwImg,
            };
          })
        : bag.colorways;
    const updated: BagProduct = {
      ...bag,
      name: editDraft.name.trim() || bag.name,
      priceFcfa:
        Number.isFinite(parsedPrice) && parsedPrice >= 1000 ? parsedPrice : bag.priceFcfa,
      category: editDraft.category,
      type: editDraft.type,
      subtitle: editDraft.subtitle.trim() || bag.subtitle,
      description: editDraft.description.trim() || bag.description,
      image: nextMainImg,
      colorways: nextColorways,
      colorsLabel: nextColorways.map((c) => c.name).join(', ').slice(0, 140) || bag.colorsLabel,
    };

    setProdBusy(true);
    setFeedback('');
    setUploadError('');
    try {
      await updateProductInFirestore(updated);
      onCatalogUpdated(products.map((p) => (p.id === bag.id ? updated : p)));
      setEditingProductId(null);
      setEditDraft(null);
      setFeedback(`Produit « ${updated.name} » mis à jour sur le site.`);
    } catch (err) {
      setUploadError(toFriendlyDatabaseErrorMessage(err));
    } finally {
      setProdBusy(false);
    }
  };

  const handleGroupProducts = async (e: FormEvent) => {
    e.preventDefault();
    const primary = products.find((p) => p.id === groupPrimaryId);
    const targets = products.filter(
      (p) => groupSelectedIds.includes(p.id) && p.id !== groupPrimaryId,
    );
    if (!primary || targets.length === 0) {
      setFeedback('Sélectionnez un modèle principal et au moins un autre modèle à regrouper.');
      return;
    }

    setProdBusy(true);
    setFeedback('');
    try {
      const mergedColorways: ColorwayOption[] = primary.colorways.map((cw) => ({
        ...cw,
        image: cw.image || primary.image,
      }));

      for (const target of targets) {
        const targetVariants: ColorwayOption[] =
          target.colorways.some((c) => c.image && c.image !== target.image)
            ? target.colorways.map((c, idx) => ({
                ...c,
                id: `${target.id}-${c.id}-${idx + 1}`.slice(0, 32),
                name: `${target.name} · ${c.name}`.slice(0, 50),
                image: c.image || target.image,
              }))
            : [
                {
                  id: `${target.id}-v`.slice(0, 32),
                  name: target.name.slice(0, 50),
                  swatch: target.colorways[0]?.swatch || '#9E6138',
                  filterCss: 'none',
                  image: target.image,
                },
              ];

        for (const variant of targetVariants) {
          if (mergedColorways.length >= 8) break;
          if (!mergedColorways.some((existing) => existing.image === variant.image && existing.name === variant.name)) {
            mergedColorways.push(variant);
          }
        }
      }

      const updatedPrimary: BagProduct = {
        ...primary,
        colorways: mergedColorways.slice(0, 8),
        colorsLabel: mergedColorways
          .slice(0, 8)
          .map((c) => c.name)
          .join(', ')
          .slice(0, 140),
      };

      await updateProductInFirestore(updatedPrimary);

      let nextProducts = products.map((p) => (p.id === primary.id ? updatedPrimary : p));
      if (groupDeleteMerged) {
        for (const target of targets) {
          await deleteProductFromFirestore(target.id);
        }
        const removedSet = new Set(targets.map((t) => t.id));
        nextProducts = nextProducts.filter((p) => !removedSet.has(p.id));
      }

      onCatalogUpdated(nextProducts);
      setGroupSelectedIds([]);
      setShowGroupPanel(false);
      setFeedback(
        `${targets.length} modèle(s) regroupé(s) dans « ${updatedPrimary.name} » (${updatedPrimary.colorways.length} couleurs/vues visibles dans Détails).`,
      );
    } catch (err) {
      setUploadError(toFriendlyDatabaseErrorMessage(err));
    } finally {
      setProdBusy(false);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    setProdBusy(true);
    setFeedback('');
    setUploadError('');
    try {
      await deleteProductFromFirestore(productId);
      onCatalogUpdated(products.filter((p) => p.id !== productId));
      setConfirmDeleteProdId(null);
      setFeedback('Produit supprimé de la boutique.');
    } catch (err) {
      setUploadError(toFriendlyDatabaseErrorMessage(err));
    } finally {
      setProdBusy(false);
    }
  };

  // --- Article Handlers ---
  const handleCreateArticle = async (e: FormEvent) => {
    e.preventDefault();
    if (!artTitle.trim() || !artContent.trim()) return;
    setArtBusy(true);
    setFeedback('');
    setUploadError('');
    try {
      const created = await createArticleInFirestore({
        title: artTitle.trim(),
        category: artCategory,
        excerpt: artExcerpt.trim() || artContent.trim().slice(0, 140),
        content: artContent.trim(),
        image: artImage.trim() || undefined,
        authorName: roleSession?.user.nom || 'Maison TALLIT',
      });
      onArticlesUpdated([created, ...articles]);
      setArtTitle('');
      setArtExcerpt('');
      setArtContent('');
      setArtImage('');
      setFeedback(`Article « ${created.title} » publié dans La Maison.`);
    } catch (err) {
      setUploadError(toFriendlyDatabaseErrorMessage(err));
    } finally {
      setArtBusy(false);
    }
  };

  const handleQuickReplaceArticleImage = async (art: ArticleRecord, nextImageUrl: string) => {
    const previousArticles = articles;
    const optimistic = { ...art, image: nextImageUrl };
    onArticlesUpdated(previousArticles.map((a) => (a.id === art.id ? optimistic : a)));
    try {
      const saved = await updateArticleInFirestore(optimistic);
      onArticlesUpdated(previousArticles.map((a) => (a.id === art.id ? saved : a)));
      setFeedback(`Photo de l’article « ${art.title} » remplacée.`);
    } catch (err) {
      onArticlesUpdated(previousArticles);
      throw err;
    }
  };

  const startEditingArticle = (art: ArticleRecord) => {
    setEditingArticleId(art.id);
    setArtEditDraft({
      title: art.title,
      category: art.category,
      excerpt: art.excerpt,
      content: art.content,
      image: art.image || '',
    });
  };

  const handleSaveEditedArticle = async (art: ArticleRecord) => {
    if (!artEditDraft) return;
    setArtBusy(true);
    setFeedback('');
    try {
      const saved = await updateArticleInFirestore({
        ...art,
        title: artEditDraft.title.trim() || art.title,
        category: artEditDraft.category,
        excerpt: artEditDraft.excerpt.trim() || artEditDraft.content.trim().slice(0, 140),
        content: artEditDraft.content.trim() || art.content,
        image: artEditDraft.image.trim() || undefined,
      });
      onArticlesUpdated(articles.map((a) => (a.id === art.id ? saved : a)));
      setEditingArticleId(null);
      setArtEditDraft(null);
      setFeedback(`Article « ${saved.title} » mis à jour.`);
    } catch (err) {
      setUploadError(toFriendlyDatabaseErrorMessage(err));
    } finally {
      setArtBusy(false);
    }
  };

  const handleDeleteArticle = async (articleId: string) => {
    setArtBusy(true);
    setFeedback('');
    setUploadError('');
    try {
      await deleteArticleFromFirestore(articleId);
      onArticlesUpdated(articles.filter((a) => a.id !== articleId));
      setConfirmDeleteArtId(null);
      setFeedback('Article supprimé.');
    } catch (err) {
      setUploadError(toFriendlyDatabaseErrorMessage(err));
    } finally {
      setArtBusy(false);
    }
  };

  // --- Super Admin Only: Create / Delete Admin in `users` table ---
  const handleCreateAdminUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !roleSession) return;
    if (!newAdminName.trim() || !newAdminEmail.trim() || newAdminPassword.trim().length < 4) {
      setFeedback('Nom, email et mot de passe (4 caractères minimum) sont requis.');
      return;
    }

    setAdminCreateBusy(true);
    setFeedback('');
    try {
      const hashResp = await fetch('/api/admin/hash-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${roleSession.token}`,
        },
        body: JSON.stringify({ password: newAdminPassword.trim() }),
      });
      const hashData = await parseApiJson<{ passwordHash?: string; error?: string }>(hashResp);
      if (!hashResp.ok || !hashData.passwordHash) {
        setFeedback(hashData.error || 'Erreur lors du chiffrement du mot de passe.');
        return;
      }

      const created = await createAdminUserInFirestore({
        nom: newAdminName.trim(),
        email: newAdminEmail.trim().toLowerCase(),
        passwordHash: hashData.passwordHash,
      });

      setStaffUsers((prev) => [
        ...prev.filter((u) => u.uid !== created.uid),
        created,
      ]);
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      setShowAddAdminForm(false);
      setFeedback(
        `Admin Simple « ${created.nom} » (${created.email}) créé dans la table users.`,
      );
    } catch (err) {
      setUploadError(toFriendlyDatabaseErrorMessage(err));
    } finally {
      setAdminCreateBusy(false);
    }
  };

  const handleDeleteAdminUser = async (uid: string) => {
    if (!isSuperAdmin) return;
    setAdminCreateBusy(true);
    setFeedback('');
    setUploadError('');
    try {
      await deleteAdminUserFromFirestore(uid);
      setStaffUsers((prev) => prev.filter((u) => u.uid !== uid));
      setConfirmDeleteAdminUid(null);
      setFeedback('Compte Admin supprimé de la base de données.');
    } catch (err) {
      setUploadError(toFriendlyDatabaseErrorMessage(err));
    } finally {
      setAdminCreateBusy(false);
    }
  };

  // --- Super Admin Only: Orders & Settings ---
  const handleStatusChange = async (orderId: string, status: OrderStatus) => {
    if (!isSuperAdmin) return;
    setUploadError('');
    try {
      await updateOrderStatusInFirestore(orderId, status);
      setFeedback(`Statut commande mis à jour : ${ORDER_STATUS_LABELS[status]}.`);
    } catch (err) {
      setUploadError(toFriendlyDatabaseErrorMessage(err));
    }
  };

  const handleSeedCatalog = async () => {
    if (!isSuperAdmin) return;
    setSeedingCatalog(true);
    setFeedback('');
    setUploadError('');
    try {
      await seedCatalogToFirestore(products);
      setFeedback(`${products.length} produits synchronisés dans Firestore.`);
    } catch (err) {
      setUploadError(toFriendlyDatabaseErrorMessage(err));
    } finally {
      setSeedingCatalog(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !atelierSettings) return;
    setSavingSettings(true);
    setFeedback('');
    setUploadError('');
    try {
      const saved = await saveAtelierSettingsInFirestore(atelierSettings);
      setAtelierSettings(saved);
      setFeedback('Paramètres de la Maison enregistrés.');
    } catch (err) {
      setUploadError(toFriendlyDatabaseErrorMessage(err));
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <section id="admin" className="bg-[#FAF7F2] border-b border-[#1A1410]/10">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 py-14 md:py-20 space-y-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#1A1410]/10 pb-8">
          <div className="space-y-3 max-w-2xl">
            <p className="text-xs tracking-[0.14em] text-[#9E7B42] font-semibold">
              Administration · Contrôle d&apos;accès par rôle
            </p>
            <h1 className="font-serif text-[clamp(2rem,3.4vw,3rem)] leading-[1.08] font-semibold text-[#1A1410]">
              Espace /admin Maison TALLIT
            </h1>
            <p className="text-sm md:text-[15px] text-[#6B5E51]">
              Gestion sécurisée des produits, articles et accès administrateurs dans la base de
              données Firestore.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {roleSession && (
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#EFE8DC] border border-[#1A1410]/12 text-xs">
                {isSuperAdmin ? (
                  <ShieldCheck className="w-4 h-4 text-[#9E7B42]" />
                ) : (
                  <Shield className="w-4 h-4 text-[#6B5E51]" />
                )}
                <div>
                  <p className="font-semibold text-[#1A1410]">
                    {roleSession.user.nom} ·{' '}
                    <span className="text-[#9E7B42]">
                      {isSuperAdmin ? 'Super Admin' : 'Admin Simple'}
                    </span>
                  </p>
                  <p className="text-[#6B5E51]">{roleSession.user.email}</p>
                </div>
              </div>
            )}

            {roleSession && (
              <button
                type="button"
                onClick={handleRoleLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#1A1410]/20 rounded-md text-[#1A1410] hover:bg-[#EFE8DC] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Changer de rôle</span>
              </button>
            )}

            {user && (
              <button
                type="button"
                onClick={() => {
                  onRoleSessionChange(null);
                  void onSignOutGoogle();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#1A1410]/15 rounded-md text-[#6B5E51] hover:text-[#1A1410] cursor-pointer"
              >
                <span>Déconnexion Google</span>
              </button>
            )}
          </div>
        </div>

        {/* Step 1: Google Database Auth Gate */}
        {!authReady ? (
          <div className="py-12 text-sm text-[#6B5E51]">Initialisation de la session...</div>
        ) : !user ? (
          <div className="max-w-xl bg-[#EFE8DC] border border-[#1A1410]/12 rounded-xl p-8 space-y-5">
            <div className="flex items-center gap-3">
              <KeyRound className="w-5 h-5 text-[#9E7B42]" />
              <h2 className="font-serif text-2xl font-semibold text-[#1A1410]">
                Étape 1 · Connexion à la base de données
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-[#6B5E51]">
              Connectez votre compte Google vérifié pour authentifier les échanges avec Firestore,
              puis entrez votre code d&apos;accès Super Admin ou Admin Simple.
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
                onClick={() => void handleGoogleConnect()}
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
        ) : !roleSession ? (
          /* Step 2: Role-Based Passcode Login Gate */
          <div className="max-w-xl bg-white border border-[#1A1410]/12 rounded-xl p-8 space-y-6 shadow-sm">
            <div className="space-y-1">
              <p className="text-xs text-[#9E7B42] font-semibold">
                Session Google active : {user.email}
              </p>
              <h2 className="font-serif text-2xl font-semibold text-[#1A1410]">
                Connexion par Rôle (/admin)
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 bg-[#EFE8DC] rounded-lg" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={loginMode === 'super_admin'}
                onClick={() => {
                  setLoginMode('super_admin');
                  setAuthError('');
                }}
                className={`px-4 py-2.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  loginMode === 'super_admin'
                    ? 'bg-white text-[#1A1410] shadow-sm'
                    : 'text-[#6B5E51] hover:text-[#1A1410]'
                }`}
              >
                Super Admin (Code spécial)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={loginMode === 'admin'}
                onClick={() => {
                  setLoginMode('admin');
                  setAuthError('');
                }}
                className={`px-4 py-2.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  loginMode === 'admin'
                    ? 'bg-white text-[#1A1410] shadow-sm'
                    : 'text-[#6B5E51] hover:text-[#1A1410]'
                }`}
              >
                Admin Simple (Code / Mot de passe)
              </button>
            </div>

            {authError && (
              <p role="alert" className="text-xs font-medium text-[#8B3A2B] bg-[#8B3A2B]/8 px-3.5 py-2.5 rounded-md">
                {authError}
              </p>
            )}

            {loginMode === 'super_admin' ? (
              needsBootstrap ? (
                <form onSubmit={(e) => void handleBootstrapSuperAdmin(e)} className="space-y-4">
                  <div className="p-3.5 rounded-lg bg-[#EFE8DC] text-xs text-[#6B5E51] leading-relaxed">
                    Premier accès Super Admin : définissez votre <strong>code spécial</strong>{' '}
                    (ou configurez la variable serveur <code>SUPER_ADMIN_CODE</code> dans les
                    paramètres).
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bootstrap-super-code"
                      className="block text-xs font-medium text-[#1A1410]"
                    >
                      Nouveau code spécial Super Admin
                    </label>
                    <input
                      id="bootstrap-super-code"
                      type="password"
                      required
                      minLength={4}
                      value={bootstrapCode}
                      onChange={(e) => setBootstrapCode(e.target.value)}
                      placeholder="Minimum 4 caractères"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bootstrap-super-confirm"
                      className="block text-xs font-medium text-[#1A1410]"
                    >
                      Confirmer le code spécial
                    </label>
                    <input
                      id="bootstrap-super-confirm"
                      type="password"
                      required
                      minLength={4}
                      value={bootstrapConfirm}
                      onChange={(e) => setBootstrapConfirm(e.target.value)}
                      placeholder="Répétez le code spécial"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {authBusy ? 'Enregistrement...' : 'Initialiser & entrer en Super Admin'}
                    </span>
                  </button>
                </form>
              ) : (
                <form onSubmit={(e) => void handleRoleLogin(e)} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="super-admin-code"
                      className="block text-xs font-medium text-[#1A1410]"
                    >
                      Code spécial Super Admin
                    </label>
                    <input
                      id="super-admin-code"
                      type="password"
                      required
                      value={superCode}
                      onChange={(e) => setSuperCode(e.target.value)}
                      placeholder="Saisissez le code spécial"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{authBusy ? 'Vérification...' : 'Connexion Super Admin'}</span>
                  </button>
                </form>
              )
            ) : (
              <form onSubmit={(e) => void handleRoleLogin(e)} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="simple-admin-email"
                    className="block text-xs font-medium text-[#1A1410]"
                  >
                    Email de l&apos;Admin (optionnel si code unique)
                  </label>
                  <input
                    id="simple-admin-email"
                    type="email"
                    value={adminEmailInput}
                    onChange={(e) => setAdminEmailInput(e.target.value)}
                    placeholder="exemple@tallit.ne"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="simple-admin-code"
                    className="block text-xs font-medium text-[#1A1410]"
                  >
                    Code / Mot de passe donné par le Super Admin
                  </label>
                  <input
                    id="simple-admin-code"
                    type="password"
                    required
                    value={adminPasswordInput}
                    onChange={(e) => setAdminPasswordInput(e.target.value)}
                    placeholder="Saisissez votre code d'accès"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                  />
                </div>
                {adminEmailInput.trim() &&
                  user.email &&
                  adminEmailInput.trim().toLowerCase() !== user.email.toLowerCase() &&
                  user.email.toLowerCase() !== 'mahamadousiradji7496@gmail.com' && (
                    <p className="text-[11px] text-[#8B5E2A] bg-[#EFE8DC] px-3 py-2 rounded-md">
                      Astuce : pour modifier les photos et produits, l&apos;email Admin créé par le
                      Super Admin doit correspondre à votre adresse Google ({user.email}).
                    </p>
                  )}
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Shield className="w-4 h-4" />
                  <span>{authBusy ? 'Vérification...' : 'Connexion Admin Simple'}</span>
                </button>
              </form>
            )}
          </div>
        ) : (
          /* Authenticated Role Workspace */
          <div className="space-y-8">
            {/* Role-Filtered Navigation Tabs */}
            <div
              className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#EFE8DC] rounded-lg w-fit"
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'produits'}
                onClick={() => setActiveTab('produits')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'produits'
                    ? 'bg-white text-[#1A1410] shadow-sm'
                    : 'text-[#6B5E51] hover:text-[#1A1410]'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                <span>Produits ({products.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'articles'}
                onClick={() => setActiveTab('articles')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'articles'
                    ? 'bg-white text-[#1A1410] shadow-sm'
                    : 'text-[#6B5E51] hover:text-[#1A1410]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Articles ({articles.length})</span>
              </button>

              {/* Super Admin ONLY tabs — completely absent from DOM for Admin Simple */}
              {isSuperAdmin && (
                <>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'admins'}
                    onClick={() => setActiveTab('admins')}
                    className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      activeTab === 'admins'
                        ? 'bg-white text-[#1A1410] shadow-sm'
                        : 'text-[#6B5E51] hover:text-[#1A1410]'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Administrateurs ({staffUsers.length})</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'commandes'}
                    onClick={() => setActiveTab('commandes')}
                    className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      activeTab === 'commandes'
                        ? 'bg-white text-[#1A1410] shadow-sm'
                        : 'text-[#6B5E51] hover:text-[#1A1410]'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Commandes ({orders.length})</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'parametres'}
                    onClick={() => setActiveTab('parametres')}
                    className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      activeTab === 'parametres'
                        ? 'bg-white text-[#1A1410] shadow-sm'
                        : 'text-[#6B5E51] hover:text-[#1A1410]'
                    }`}
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Paramètres</span>
                  </button>
                </>
              )}
            </div>

            {feedback && (
              <div className="px-4 py-3 rounded-lg bg-[#EFE8DC] border border-[#9E7B42]/40 text-xs font-medium text-[#1A1410]">
                {feedback}
              </div>
            )}

            {staffLoadError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg bg-[#8B3A2B]/10 border border-[#8B3A2B]/35 text-xs font-medium text-[#8B3A2B]"
              >
                <span>{staffLoadError}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStaffLoadError('');
                      setStaffRetryTick((t) => t + 1);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#1A1410] text-[#FAF7F2] hover:bg-[#9E7B42] transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Réessayer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStaffLoadError('')}
                    aria-label="Fermer le message d’erreur"
                    className="p-1 text-[#8B3A2B] hover:opacity-75 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {uploadError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-[#8B3A2B]/10 border border-[#8B3A2B]/35 text-xs font-medium text-[#8B3A2B]"
              >
                <span>{uploadError}</span>
                <button
                  type="button"
                  onClick={() => setUploadError('')}
                  aria-label="Fermer le message d’erreur"
                  className="p-1 text-[#8B3A2B] hover:opacity-75 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* TAB 1: PRODUITS (Super Admin + Admin Simple) */}
            {activeTab === 'produits' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h2 className="font-serif text-2xl font-semibold text-[#1A1410]">
                    Gestion des Produits
                  </h2>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowGroupPanel((v) => !v);
                        if (!groupPrimaryId && products[0]) {
                          setGroupPrimaryId(products[0].id);
                        }
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#EFE8DC] text-[#1A1410] border border-[#1A1410]/20 rounded-md hover:bg-[#E4DAC9] transition-colors cursor-pointer"
                    >
                      <Layers className="w-4 h-4 text-[#9E7B42]" />
                      <span>
                        {showGroupPanel ? 'Fermer le regroupement' : 'Regrouper des modèles'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddProductForm((v) => !v)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{showAddProductForm ? 'Fermer le formulaire' : 'Ajouter un produit'}</span>
                    </button>
                  </div>
                </div>

                {showGroupPanel && (
                  <form
                    onSubmit={(e) => void handleGroupProducts(e)}
                    className="p-6 rounded-xl bg-white border border-[#9E7B42]/35 space-y-4"
                  >
                    <div className="space-y-1">
                      <h3 className="font-serif text-xl font-semibold text-[#1A1410]">
                        Regrouper plusieurs modèles / couleurs au même endroit
                      </h3>
                      <p className="text-xs text-[#6B5E51]">
                        La boutique n&apos;affichera qu&apos;une seule photo pour le modèle principal, et le
                        client verra toutes les autres couleurs et photos regroupées lorsqu&apos;il appuie sur Détails.
                      </p>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="group-primary" className="block text-xs font-medium text-[#6B5E51]">
                        1. Choisir le modèle principal (photo affichée en boutique)
                      </label>
                      <select
                        id="group-primary"
                        value={groupPrimaryId}
                        onChange={(e) => {
                          setGroupPrimaryId(e.target.value);
                          setGroupSelectedIds((prev) => prev.filter((id) => id !== e.target.value));
                        }}
                        className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} — {p.category} ({p.colorways.length} vue(s))
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <span className="block text-xs font-medium text-[#6B5E51]">
                        2. Cocher les modèles / photos à regrouper dans «{' '}
                        {products.find((p) => p.id === groupPrimaryId)?.name || 'Modèle'} »
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto p-1">
                        {products
                          .filter((p) => p.id !== groupPrimaryId)
                          .map((p) => {
                            const checked = groupSelectedIds.includes(p.id);
                            return (
                              <label
                                key={p.id}
                                className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                                  checked
                                    ? 'bg-[#EFE8DC] border-[#9E7B42]'
                                    : 'bg-[#FAF7F2] border-[#1A1410]/15 hover:bg-[#EFE8DC]/60'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setGroupSelectedIds((prev) =>
                                      prev.includes(p.id)
                                        ? prev.filter((id) => id !== p.id)
                                        : [...prev, p.id],
                                    )
                                  }
                                />
                                <img
                                  src={resolveMediaSrc(p.image)}
                                  alt={p.name}
                                  onError={(e) => {
                                    const fallback =
                                      BAG_COLLECTION.find((b) => b.id === p.id)?.image ||
                                      '/assets/tallit/damagaram.jpeg';
                                    handleMediaImageError(e.currentTarget, p.image, fallback);
                                  }}
                                  className="w-9 h-9 rounded object-cover shrink-0 bg-[#E6DDD0]"
                                />
                                <span className="font-medium text-[#1A1410] truncate">
                                  {p.name}
                                </span>
                              </label>
                            );
                          })}
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-[#6B5E51] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={groupDeleteMerged}
                        onChange={(e) => setGroupDeleteMerged(e.target.checked)}
                      />
                      <span>
                        Retirer les cartes séparées après regroupement (éviter toute répétition)
                      </span>
                    </label>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowGroupPanel(false)}
                        className="px-4 py-2 text-xs font-medium bg-white border border-[#1A1410]/20 rounded-md cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="submit"
                        disabled={prodBusy || groupSelectedIds.length === 0}
                        className="inline-flex items-center gap-2 px-5 py-2 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] cursor-pointer disabled:opacity-60"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>
                          {prodBusy
                            ? 'Regroupement...'
                            : `Regrouper (${groupSelectedIds.length} sélectionné(s))`}
                        </span>
                      </button>
                    </div>
                  </form>
                )}

                {showAddProductForm && (
                  <form
                    onSubmit={(e) => void handleCreateProduct(e)}
                    className="p-6 rounded-xl bg-white border border-[#1A1410]/15 space-y-4"
                  >
                    <h3 className="font-serif text-xl font-semibold text-[#1A1410]">
                      Nouveau produit
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="space-y-1">
                        <label htmlFor="new-prod-name" className="block text-xs font-medium text-[#6B5E51]">
                          Nom du modèle
                        </label>
                        <input
                          id="new-prod-name"
                          type="text"
                          required
                          minLength={2}
                          maxLength={80}
                          value={newProdName}
                          onChange={(e) => setNewProdName(e.target.value)}
                          placeholder="Ex. Zinder Royal"
                          className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                        />
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="new-prod-cat" className="block text-xs font-medium text-[#6B5E51]">
                          Collection
                        </label>
                        <select
                          id="new-prod-cat"
                          value={newProdCategory}
                          onChange={(e) => setNewProdCategory(e.target.value as ProductCategory)}
                          className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                        >
                          {CATEGORY_LIST.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="new-prod-type" className="block text-xs font-medium text-[#6B5E51]">
                          Type de pièce
                        </label>
                        <select
                          id="new-prod-type"
                          value={newProdType}
                          onChange={(e) => setNewProdType(e.target.value as SilhouetteType)}
                          className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                        >
                          {SILHOUETTES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="new-prod-price" className="block text-xs font-medium text-[#6B5E51]">
                          Prix (FCFA)
                        </label>
                        <input
                          id="new-prod-price"
                          type="number"
                          required
                          min={1000}
                          step={500}
                          value={newProdPrice}
                          onChange={(e) => setNewProdPrice(e.target.value)}
                          className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label htmlFor="new-prod-sub" className="block text-xs font-medium text-[#6B5E51]">
                          Sous-titre
                        </label>
                        <input
                          id="new-prod-sub"
                          type="text"
                          maxLength={160}
                          value={newProdSubtitle}
                          onChange={(e) => setNewProdSubtitle(e.target.value)}
                          placeholder="Cuir pleine fleur et broderies du Damagaram"
                          className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                        />
                      </div>
                      <div className="space-y-2">
                        <label htmlFor="new-prod-img" className="block text-xs font-medium text-[#6B5E51]">
                          Photo du produit (depuis l&apos;ordinateur ou URL)
                        </label>
                        <div className="flex items-center gap-3">
                          {newProdImage && (
                            <img
                              src={resolveMediaSrc(newProdImage)}
                              alt="Aperçu produit"
                              className="w-11 h-11 rounded-md object-cover bg-[#EFE8DC] border border-[#1A1410]/15 shrink-0"
                            />
                          )}
                          <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium bg-[#EFE8DC] text-[#1A1410] rounded-md border border-[#1A1410]/20 hover:bg-[#E4DAC9] cursor-pointer shrink-0">
                            <Upload className="w-3.5 h-3.5" />
                            <span>
                              {uploadingTarget === 'new_product'
                                ? 'Importation...'
                                : 'Choisir depuis l’ordinateur'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              disabled={uploadingTarget !== null}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (file) {
                                  void uploadImageFromComputer(
                                    file,
                                    'new_product',
                                    (url) => setNewProdImage(url),
                                    'Photo chargée ! Cliquez sur « Enregistrer le produit » pour la publier.',
                                  );
                                }
                              }}
                            />
                          </label>
                          <input
                            id="new-prod-img"
                            type="text"
                            required
                            maxLength={300}
                            value={newProdImage}
                            onChange={(e) => setNewProdImage(e.target.value)}
                            placeholder="/assets/tallit/..."
                            className="w-full min-w-0 px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                          />
                        </div>
                        {uploadError && uploadingTarget === null && (
                          <p className="text-[11px] text-[#8B3A2B]">{uploadError}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label htmlFor="new-prod-colors" className="block text-xs font-medium text-[#6B5E51]">
                          Coloris disponibles
                        </label>
                        <input
                          id="new-prod-colors"
                          type="text"
                          value={newProdColors}
                          onChange={(e) => setNewProdColors(e.target.value)}
                          className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="new-prod-desc" className="block text-xs font-medium text-[#6B5E51]">
                          Description patrimoniale
                        </label>
                        <textarea
                          id="new-prod-desc"
                          rows={2}
                          maxLength={1500}
                          value={newProdDesc}
                          onChange={(e) => setNewProdDesc(e.target.value)}
                          placeholder="Histoire du modèle et détails artisanaux..."
                          className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                        />
                      </div>
                    </div>

                    {/* Other colors & photos grouped in Détails */}
                    <div className="p-4 rounded-lg bg-[#FAF7F2] border border-[#1A1410]/12 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-[#1A1410]">
                            Autres couleurs / photos de cette marque (visibles dans Détails)
                          </p>
                          <p className="text-[11px] text-[#6B5E51]">
                            Ajoutez 2, 3 ou plusieurs couleurs pour ce même produit sans créer de répétition.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={newProdVariants.length >= 7}
                          onClick={() =>
                            setNewProdVariants((prev) => [
                              ...prev,
                              {
                                id: `col-${Date.now().toString(36)}`,
                                name: `Couleur ${prev.length + 2}`,
                                swatch: '#9E6138',
                                filterCss: 'none',
                                image: newProdImage,
                              },
                            ])
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#EFE8DC] text-[#1A1410] rounded-md border border-[#1A1410]/15 hover:bg-[#E4DAC9] cursor-pointer disabled:opacity-50"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Ajouter une couleur / photo</span>
                        </button>
                      </div>

                      {newProdVariants.map((variant, idx) => (
                        <div
                          key={variant.id}
                          className="flex flex-wrap items-center gap-2.5 p-2.5 bg-white rounded-md border border-[#1A1410]/10"
                        >
                          {variant.image && (
                            <img
                              src={resolveMediaSrc(variant.image)}
                              alt={variant.name}
                              className="w-10 h-10 rounded object-cover bg-[#EFE8DC] shrink-0"
                            />
                          )}
                          <input
                            type="color"
                            value={variant.swatch}
                            onChange={(e) =>
                              setNewProdVariants((prev) =>
                                prev.map((v, i) => (i === idx ? { ...v, swatch: e.target.value } : v)),
                              )
                            }
                            aria-label="Couleur de pastille"
                            className="w-8 h-8 rounded cursor-pointer border border-[#1A1410]/20 bg-white shrink-0"
                          />
                          <input
                            type="text"
                            maxLength={50}
                            value={variant.name}
                            onChange={(e) =>
                              setNewProdVariants((prev) =>
                                prev.map((v, i) => (i === idx ? { ...v, name: e.target.value } : v)),
                              )
                            }
                            placeholder="Nom couleur (ex. Bleu Marine)"
                            className="w-40 px-2.5 py-1.5 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded"
                          />
                          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[#EFE8DC] text-[#1A1410] rounded border border-[#1A1410]/15 hover:bg-[#E4DAC9] cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>
                              {uploadingTarget === `new_var_${idx}` ? 'Import...' : 'Photo ordinateur'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              disabled={uploadingTarget !== null}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (file) {
                                  void uploadImageFromComputer(file, `new_var_${idx}`, (url) =>
                                    setNewProdVariants((prev) =>
                                      prev.map((v, i) => (i === idx ? { ...v, image: url } : v)),
                                    ),
                                  );
                                }
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setNewProdVariants((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="ml-auto px-2 py-1.5 text-xs text-[#8B3A2B] hover:underline cursor-pointer"
                          >
                            Retirer
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-end gap-3">
                      <button
                        type="submit"
                        disabled={prodBusy || uploadingTarget !== null}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] cursor-pointer disabled:opacity-60"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{prodBusy ? 'Ajout...' : 'Enregistrer le produit'}</span>
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {products.map((bag) => {
                    const isEditing = editingProductId === bag.id && editDraft !== null;
                    const isConfirmingDelete = confirmDeleteProdId === bag.id;

                    return (
                      <article
                        key={bag.id}
                        className="p-5 rounded-xl bg-white border border-[#1A1410]/12 space-y-4"
                      >
                        {!isEditing ? (
                          <>
                            <div className="flex items-start gap-4">
                              <img
                                src={resolveMediaSrc(bag.image)}
                                alt={bag.name}
                                onError={(e) => {
                                  const fallback =
                                    BAG_COLLECTION.find((b) => b.id === bag.id)?.image ||
                                    '/assets/tallit/damagaram.jpeg';
                                  handleMediaImageError(e.currentTarget, bag.image, fallback);
                                }}
                                className="w-16 h-16 rounded-md object-cover bg-[#EFE8DC] shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="font-serif text-xl font-semibold text-[#1A1410] truncate">
                                    {bag.name}
                                  </h3>
                                  <span className="text-xs font-bold text-[#9E7B42] tabular-nums shrink-0">
                                    {formatFcfa(bag.priceFcfa)}
                                  </span>
                                </div>
                                <p className="text-xs text-[#6B5E51]">
                                  {bag.category} · {bag.type}
                                </p>
                                <p className="text-xs text-[#6B5E51] mt-1 line-clamp-2">
                                  {bag.subtitle}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#1A1410]/8">
                              <span className="text-[11px] text-[#6B5E51]">
                                {bag.colorways.length} couleur(s) / vue(s)
                              </span>
                              <div className="flex flex-wrap items-center justify-end gap-2">
                                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#FAF7F2] text-[#1A1410] border border-[#1A1410]/20 rounded-md hover:bg-[#EFE8DC] cursor-pointer">
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>
                                    {uploadingTarget === `replace_prod_${bag.id}`
                                      ? 'Remplacement...'
                                      : 'Remplacer l’image'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    disabled={uploadingTarget !== null || prodBusy}
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      e.target.value = '';
                                      if (file) {
                                        void uploadImageFromComputer(
                                          file,
                                          `replace_prod_${bag.id}`,
                                          (url) => handleQuickReplaceProductImage(bag, url),
                                          `Photo de « ${bag.name} » remplacée et visible en boutique.`,
                                        );
                                      }
                                    }}
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() => startEditingProduct(bag)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#EFE8DC] text-[#1A1410] rounded-md hover:bg-[#E3DACB] cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Modifier</span>
                                </button>

                                {isConfirmingDelete ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={prodBusy}
                                      onClick={() => void handleDeleteProduct(bag.id)}
                                      className="px-3 py-1.5 text-xs font-medium bg-[#8B3A2B] text-white rounded-md cursor-pointer disabled:opacity-60"
                                    >
                                      Confirmer
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteProdId(null)}
                                      className="px-3 py-1.5 text-xs font-medium bg-white border border-[#1A1410]/20 text-[#1A1410] rounded-md cursor-pointer"
                                    >
                                      Annuler
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteProdId(bag.id)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-[#8B3A2B]/35 text-[#8B3A2B] rounded-md hover:bg-[#8B3A2B]/8 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Supprimer</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <label className="block text-[11px] font-medium text-[#6B5E51]">
                                  Nom
                                </label>
                                <input
                                  type="text"
                                  value={editDraft.name}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, name: e.target.value })
                                  }
                                  className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="block text-[11px] font-medium text-[#6B5E51]">
                                  Prix (FCFA)
                                </label>
                                <input
                                  type="number"
                                  min={1000}
                                  step={500}
                                  value={editDraft.priceFcfa}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, priceFcfa: e.target.value })
                                  }
                                  className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <label className="block text-[11px] font-medium text-[#6B5E51]">
                                  Catégorie
                                </label>
                                <select
                                  value={editDraft.category}
                                  onChange={(e) =>
                                    setEditDraft({
                                      ...editDraft,
                                      category: e.target.value as ProductCategory,
                                    })
                                  }
                                  className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                                >
                                  {CATEGORY_LIST.map((c) => (
                                    <option key={c} value={c}>
                                      {c}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="space-y-1">
                                <label className="block text-[11px] font-medium text-[#6B5E51]">
                                  Type
                                </label>
                                <select
                                  value={editDraft.type}
                                  onChange={(e) =>
                                    setEditDraft({
                                      ...editDraft,
                                      type: e.target.value as SilhouetteType,
                                    })
                                  }
                                  className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                                >
                                  {SILHOUETTES.map((s) => (
                                    <option key={s} value={s}>
                                      {s}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div className="space-y-1">
                              <label className="block text-[11px] font-medium text-[#6B5E51]">
                                Sous-titre
                              </label>
                              <input
                                type="text"
                                maxLength={160}
                                value={editDraft.subtitle}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, subtitle: e.target.value })
                                }
                                className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="block text-[11px] font-medium text-[#6B5E51]">
                                Photo du produit (depuis l&apos;ordinateur ou URL)
                              </label>
                              <div className="flex items-center gap-2.5">
                                {editDraft.image && (
                                  <img
                                    src={resolveMediaSrc(editDraft.image)}
                                    alt={editDraft.name}
                                    onError={(e) => {
                                      const fallback =
                                        BAG_COLLECTION.find((b) => b.id === bag.id)?.image ||
                                        '/assets/tallit/damagaram.jpeg';
                                      handleMediaImageError(
                                        e.currentTarget,
                                        editDraft.image,
                                        fallback,
                                      );
                                    }}
                                    className="w-10 h-10 rounded-md object-cover bg-[#EFE8DC] border border-[#1A1410]/15 shrink-0"
                                  />
                                )}
                                <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#EFE8DC] text-[#1A1410] rounded-md border border-[#1A1410]/20 hover:bg-[#E4DAC9] cursor-pointer shrink-0">
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>
                                    {uploadingTarget === 'edit_product'
                                      ? 'Import...'
                                      : 'Photo ordinateur'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    disabled={uploadingTarget !== null}
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      e.target.value = '';
                                      if (file) {
                                        void uploadImageFromComputer(
                                          file,
                                          'edit_product',
                                          (url) =>
                                            setEditDraft((prev) => {
                                              if (!prev) return prev;
                                              const oldMain = prev.image;
                                              return {
                                                ...prev,
                                                image: url,
                                                colorways: prev.colorways.map((cw, idx) =>
                                                  idx === 0 || !cw.image || cw.image === oldMain
                                                    ? { ...cw, image: url }
                                                    : cw,
                                                ),
                                              };
                                            }),
                                          'Nouvelle photo chargée ! Cliquez sur « Enregistrer » pour valider.',
                                        );
                                      }
                                    }}
                                  />
                                </label>
                                <input
                                  type="text"
                                  maxLength={300}
                                  value={editDraft.image}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, image: e.target.value })
                                  }
                                  className="w-full min-w-0 px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                                />
                              </div>
                            </div>

                            <div className="space-y-1">
                              <label className="block text-[11px] font-medium text-[#6B5E51]">
                                Description
                              </label>
                              <textarea
                                rows={2}
                                maxLength={1500}
                                value={editDraft.description}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, description: e.target.value })
                                }
                                className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                              />
                            </div>

                            {/* Grouped colors & photos visible in Détails */}
                            <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#1A1410]/12 space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-[#1A1410]">
                                  Couleurs &amp; photos dans Détails ({editDraft.colorways.length}/8)
                                </span>
                                <button
                                  type="button"
                                  disabled={editDraft.colorways.length >= 8}
                                  onClick={() =>
                                    setEditDraft((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            colorways: [
                                              ...prev.colorways,
                                              {
                                                id: `col-${Date.now().toString(36)}`,
                                                name: `Couleur ${prev.colorways.length + 1}`,
                                                swatch: '#9E6138',
                                                filterCss: 'none',
                                                image: prev.image,
                                              },
                                            ],
                                          }
                                        : prev,
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-[#EFE8DC] text-[#1A1410] rounded border border-[#1A1410]/15 hover:bg-[#E4DAC9] cursor-pointer disabled:opacity-50"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>Ajouter couleur / photo</span>
                                </button>
                              </div>

                              <div className="space-y-2">
                                {editDraft.colorways.map((cw, idx) => (
                                  <div
                                    key={cw.id}
                                    className="flex flex-wrap items-center gap-2 p-2 bg-white rounded border border-[#1A1410]/10"
                                  >
                                    <img
                                      src={resolveMediaSrc(cw.image || editDraft.image)}
                                      alt={cw.name}
                                      className="w-9 h-9 rounded object-cover bg-[#EFE8DC] shrink-0"
                                    />
                                    <input
                                      type="color"
                                      value={cw.swatch}
                                      onChange={(e) =>
                                        setEditDraft((prev) =>
                                          prev
                                            ? {
                                                ...prev,
                                                colorways: prev.colorways.map((item, i) =>
                                                  i === idx ? { ...item, swatch: e.target.value } : item,
                                                ),
                                              }
                                            : prev,
                                        )
                                      }
                                      aria-label="Pastille couleur"
                                      className="w-7 h-7 rounded cursor-pointer border border-[#1A1410]/20 bg-white shrink-0"
                                    />
                                    <input
                                      type="text"
                                      maxLength={50}
                                      value={cw.name}
                                      onChange={(e) =>
                                        setEditDraft((prev) =>
                                          prev
                                            ? {
                                                ...prev,
                                                colorways: prev.colorways.map((item, i) =>
                                                  i === idx ? { ...item, name: e.target.value } : item,
                                                ),
                                              }
                                            : prev,
                                        )
                                      }
                                      className="flex-1 min-w-[110px] px-2 py-1 text-[11px] bg-[#FAF7F2] border border-[#1A1410]/20 rounded"
                                    />
                                    <label className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-[#EFE8DC] text-[#1A1410] rounded border border-[#1A1410]/15 hover:bg-[#E4DAC9] cursor-pointer shrink-0">
                                      <Upload className="w-3 h-3" />
                                      <span>
                                        {uploadingTarget === `edit_var_${bag.id}_${idx}`
                                          ? 'Import...'
                                          : 'Remplacer photo'}
                                      </span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        disabled={uploadingTarget !== null}
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          e.target.value = '';
                                          if (file) {
                                            void uploadImageFromComputer(
                                              file,
                                              `edit_var_${bag.id}_${idx}`,
                                              (url) =>
                                                setEditDraft((prev) =>
                                                  prev
                                                    ? {
                                                        ...prev,
                                                        colorways: prev.colorways.map((item, i) =>
                                                          i === idx ? { ...item, image: url } : item,
                                                        ),
                                                      }
                                                    : prev,
                                                ),
                                              'Photo de couleur chargée ! Cliquez sur « Enregistrer » pour valider.',
                                            );
                                          }
                                        }}
                                      />
                                    </label>
                                    {editDraft.colorways.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setEditDraft((prev) =>
                                            prev
                                              ? {
                                                  ...prev,
                                                  colorways: prev.colorways.filter((_, i) => i !== idx),
                                                }
                                              : prev,
                                          )
                                        }
                                        className="px-2 py-1 text-[11px] text-[#8B3A2B] hover:underline cursor-pointer"
                                      >
                                        Supprimer
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProductId(null);
                                  setEditDraft(null);
                                }}
                                className="px-3.5 py-2 text-xs font-medium bg-white border border-[#1A1410]/20 rounded-md cursor-pointer"
                              >
                                Annuler
                              </button>
                              <button
                                type="button"
                                disabled={prodBusy}
                                onClick={() => void handleSaveEditedProduct(bag)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] cursor-pointer disabled:opacity-60"
                              >
                                <Save className="w-3.5 h-3.5" />
                                <span>Enregistrer</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: ARTICLES (Super Admin + Admin Simple) */}
            {activeTab === 'articles' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h2 className="font-serif text-2xl font-semibold text-[#1A1410]">
                    Articles &amp; Récits de la Maison
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowAddArticleForm((v) => !v)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{showAddArticleForm ? 'Masquer le formulaire' : 'Ajouter un article'}</span>
                  </button>
                </div>

                {showAddArticleForm && (
                  <form
                    onSubmit={(e) => void handleCreateArticle(e)}
                    className="p-6 rounded-xl bg-white border border-[#1A1410]/15 space-y-4"
                  >
                    <h3 className="font-serif text-xl font-semibold text-[#1A1410]">
                      Publier un article
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="sm:col-span-2 space-y-1">
                        <label htmlFor="art-title" className="block text-xs font-medium text-[#6B5E51]">
                          Titre de l&apos;article
                        </label>
                        <input
                          id="art-title"
                          type="text"
                          required
                          minLength={3}
                          maxLength={120}
                          value={artTitle}
                          onChange={(e) => setArtTitle(e.target.value)}
                          placeholder="Ex. Les broderies royales du Damagaram"
                          className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="art-cat" className="block text-xs font-medium text-[#6B5E51]">
                          Rubrique
                        </label>
                        <select
                          id="art-cat"
                          value={artCategory}
                          onChange={(e) => setArtCategory(e.target.value as ArticleCategory)}
                          className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                        >
                          {ARTICLE_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="art-excerpt" className="block text-xs font-medium text-[#6B5E51]">
                        Résumé court
                      </label>
                      <input
                        id="art-excerpt"
                        type="text"
                        maxLength={280}
                        value={artExcerpt}
                        onChange={(e) => setArtExcerpt(e.target.value)}
                        placeholder="Phrase d'accroche affichée dans La Maison"
                        className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                      />
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="art-img" className="block text-xs font-medium text-[#6B5E51]">
                        Photo de l&apos;article (depuis l&apos;ordinateur, optionnelle)
                      </label>
                      <div className="flex flex-wrap items-center gap-3">
                        {artImage ? (
                          <img
                            src={resolveMediaSrc(artImage)}
                            alt="Aperçu article"
                            className="w-16 h-12 rounded-md object-cover bg-[#EFE8DC] border border-[#1A1410]/15 shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-12 rounded-md bg-[#EFE8DC] border border-dashed border-[#1A1410]/20 flex items-center justify-center text-[#6B5E51] shrink-0">
                            <ImageIcon className="w-4 h-4" />
                          </div>
                        )}
                        <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#EFE8DC] text-[#1A1410] rounded-md border border-[#1A1410]/20 hover:bg-[#E4DAC9] cursor-pointer shrink-0">
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {uploadingTarget === 'new_article'
                              ? 'Importation...'
                              : 'Choisir une photo depuis l’ordinateur'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={uploadingTarget !== null}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (file) {
                                void uploadImageFromComputer(
                                  file,
                                  'new_article',
                                  (url) => setArtImage(url),
                                  'Photo d’article chargée ! Cliquez sur « Publier l’article » pour l’afficher.',
                                );
                              }
                            }}
                          />
                        </label>
                        <input
                          id="art-img"
                          type="text"
                          maxLength={300}
                          value={artImage}
                          onChange={(e) => setArtImage(e.target.value)}
                          placeholder="Ou chemin / URL de la photo (optionnel)"
                          className="flex-1 min-w-[200px] px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                        />
                        {artImage && (
                          <button
                            type="button"
                            onClick={() => setArtImage('')}
                            className="px-2.5 py-2 text-xs font-medium text-[#8B3A2B] bg-white border border-[#8B3A2B]/30 rounded-md hover:bg-[#8B3A2B]/8 cursor-pointer"
                          >
                            Retirer
                          </button>
                        )}
                      </div>
                      {uploadError && uploadingTarget === null && (
                        <p className="text-[11px] text-[#8B3A2B]">{uploadError}</p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="art-content" className="block text-xs font-medium text-[#6B5E51]">
                        Contenu complet (minimum 20 caractères)
                      </label>
                      <textarea
                        id="art-content"
                        rows={4}
                        required
                        minLength={20}
                        maxLength={4000}
                        value={artContent}
                        onChange={(e) => setArtContent(e.target.value)}
                        placeholder="Rédigez le récit, l'actualité ou la note de savoir-faire..."
                        className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={artBusy || uploadingTarget !== null}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] cursor-pointer disabled:opacity-60"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{artBusy ? 'Publication...' : 'Publier l’article'}</span>
                      </button>
                    </div>
                  </form>
                )}

                {articles.length === 0 ? (
                  <div className="p-8 rounded-xl bg-[#EFE8DC] border border-[#1A1410]/10 text-center text-sm text-[#6B5E51]">
                    Aucun article publié pour le moment. Utilisez le formulaire ci-dessus pour
                    ajouter votre premier article.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {articles.map((art) => {
                      const isEditingArt = editingArticleId === art.id && artEditDraft !== null;
                      return (
                        <article
                          key={art.id}
                          className="p-5 rounded-xl bg-white border border-[#1A1410]/12 flex flex-col justify-between gap-4"
                        >
                          {!isEditingArt ? (
                            <>
                              <div className="space-y-2.5">
                                {art.image && (
                                  <div className="rounded-lg overflow-hidden bg-[#EFE8DC]">
                                    <img
                                      src={resolveMediaSrc(art.image)}
                                      alt={art.title}
                                      onError={(e) =>
                                        handleMediaImageError(
                                          e.currentTarget,
                                          art.image,
                                          MAISON_PHOTO_URL,
                                        )
                                      }
                                      className="w-full aspect-[16/9] object-cover object-center"
                                    />
                                  </div>
                                )}
                                <div className="flex items-center justify-between text-xs text-[#9E7B42] font-semibold">
                                  <span>{art.category}</span>
                                  <span className="text-[#6B5E51] font-normal">
                                    {new Date(art.createdAtMs).toLocaleDateString('fr-FR')}
                                  </span>
                                </div>
                                <h3 className="font-serif text-xl font-semibold text-[#1A1410]">
                                  {art.title}
                                </h3>
                                <p className="text-xs text-[#6B5E51] leading-relaxed">{art.excerpt}</p>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#1A1410]/8 text-xs">
                                <span className="text-[#6B5E51]">Par {art.authorName}</span>
                                <div className="flex flex-wrap items-center gap-2">
                                  <label className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FAF7F2] border border-[#1A1410]/20 text-[#1A1410] rounded hover:bg-[#EFE8DC] cursor-pointer">
                                    <Upload className="w-3 h-3" />
                                    <span>
                                      {uploadingTarget === `replace_art_${art.id}`
                                        ? 'Import...'
                                        : 'Remplacer l’image'}
                                    </span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      disabled={uploadingTarget !== null || artBusy}
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        e.target.value = '';
                                        if (file) {
                                          void uploadImageFromComputer(
                                            file,
                                            `replace_art_${art.id}`,
                                            (url) => handleQuickReplaceArticleImage(art, url),
                                            `Photo de l’article « ${art.title} » remplacée.`,
                                          );
                                        }
                                      }}
                                    />
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => startEditingArticle(art)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#EFE8DC] text-[#1A1410] rounded hover:bg-[#E4DAC9] cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>Modifier</span>
                                  </button>
                                  {confirmDeleteArtId === art.id ? (
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={artBusy}
                                        onClick={() => void handleDeleteArticle(art.id)}
                                        className="px-2.5 py-1 bg-[#8B3A2B] text-white rounded cursor-pointer"
                                      >
                                        Confirmer
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteArtId(null)}
                                        className="px-2.5 py-1 bg-[#EFE8DC] text-[#1A1410] rounded cursor-pointer"
                                      >
                                        Annuler
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteArtId(art.id)}
                                      className="inline-flex items-center gap-1 text-[#8B3A2B] hover:underline cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Supprimer</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            </>
                          ) : (
                            <div className="space-y-3">
                              <input
                                type="text"
                                maxLength={120}
                                value={artEditDraft.title}
                                onChange={(e) =>
                                  setArtEditDraft({ ...artEditDraft, title: e.target.value })
                                }
                                className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                              />
                              <select
                                value={artEditDraft.category}
                                onChange={(e) =>
                                  setArtEditDraft({
                                    ...artEditDraft,
                                    category: e.target.value as ArticleCategory,
                                  })
                                }
                                className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                              >
                                {ARTICLE_CATEGORIES.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                              <div className="flex items-center gap-2">
                                {artEditDraft.image && (
                                  <img
                                    src={resolveMediaSrc(artEditDraft.image)}
                                    alt={artEditDraft.title}
                                    className="w-12 h-9 rounded object-cover bg-[#EFE8DC] shrink-0"
                                  />
                                )}
                                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#EFE8DC] text-[#1A1410] rounded border border-[#1A1410]/20 hover:bg-[#E4DAC9] cursor-pointer shrink-0">
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>
                                    {uploadingTarget === `edit_art_${art.id}`
                                      ? 'Import...'
                                      : 'Remplacer la photo'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    disabled={uploadingTarget !== null}
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      e.target.value = '';
                                      if (file) {
                                        void uploadImageFromComputer(
                                          file,
                                          `edit_art_${art.id}`,
                                          (url) =>
                                            setArtEditDraft((prev) =>
                                              prev ? { ...prev, image: url } : prev,
                                            ),
                                          'Photo chargée ! Cliquez sur « Enregistrer » pour valider.',
                                        );
                                      }
                                    }}
                                  />
                                </label>
                                <input
                                  type="text"
                                  maxLength={300}
                                  value={artEditDraft.image}
                                  onChange={(e) =>
                                    setArtEditDraft({ ...artEditDraft, image: e.target.value })
                                  }
                                  placeholder="Chemin ou URL image"
                                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                                />
                              </div>
                              <textarea
                                rows={3}
                                maxLength={4000}
                                value={artEditDraft.content}
                                onChange={(e) =>
                                  setArtEditDraft({ ...artEditDraft, content: e.target.value })
                                }
                                className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingArticleId(null);
                                    setArtEditDraft(null);
                                  }}
                                  className="px-3 py-1.5 text-xs bg-white border border-[#1A1410]/20 rounded cursor-pointer"
                                >
                                  Annuler
                                </button>
                                <button
                                  type="button"
                                  disabled={artBusy}
                                  onClick={() => void handleSaveEditedArticle(art)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded hover:bg-[#9E7B42] cursor-pointer"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                  <span>Enregistrer</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: ADMINISTRATEURS (SUPER ADMIN UNIQUEMENT) */}
            {activeTab === 'admins' && isSuperAdmin && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-[#1A1410]">
                      Gestion des Administrateurs (table users)
                    </h2>
                    <p className="text-xs text-[#6B5E51] mt-1">
                      Créez des accès Admin Simple limités aux produits et aux articles.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddAdminForm((v) => !v)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{showAddAdminForm ? 'Fermer' : 'Ajouter un Admin'}</span>
                  </button>
                </div>

                {showAddAdminForm && (
                  <form
                    onSubmit={(e) => void handleCreateAdminUser(e)}
                    className="p-6 rounded-xl bg-white border border-[#1A1410]/15 space-y-4 max-w-2xl"
                  >
                    <h3 className="font-serif text-xl font-semibold text-[#1A1410]">
                      Créer un nouvel Admin Simple
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1">
                        <label htmlFor="admin-nom" className="block text-xs font-medium text-[#6B5E51]">
                          Nom complet
                        </label>
                        <input
                          id="admin-nom"
                          type="text"
                          required
                          value={newAdminName}
                          onChange={(e) => setNewAdminName(e.target.value)}
                          placeholder="Ex. Aminata Diallo"
                          className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="admin-email" className="block text-xs font-medium text-[#6B5E51]">
                          Email
                        </label>
                        <input
                          id="admin-email"
                          type="email"
                          required
                          value={newAdminEmail}
                          onChange={(e) => setNewAdminEmail(e.target.value)}
                          placeholder="aminata@tallit.ne"
                          className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="admin-pass" className="block text-xs font-medium text-[#6B5E51]">
                          Mot de passe / Code
                        </label>
                        <input
                          id="admin-pass"
                          type="password"
                          required
                          minLength={4}
                          value={newAdminPassword}
                          onChange={(e) => setNewAdminPassword(e.target.value)}
                          placeholder="Code à lui communiquer"
                          className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={adminCreateBusy}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] cursor-pointer disabled:opacity-60"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>{adminCreateBusy ? 'Création...' : 'Créer cet Admin'}</span>
                      </button>
                    </div>
                  </form>
                )}

                {loadingStaff ? (
                  <p className="text-xs text-[#6B5E51]">Chargement de la liste des Admins...</p>
                ) : staffUsers.length === 0 ? (
                  <div className="p-8 rounded-xl bg-[#EFE8DC] border border-[#1A1410]/10 text-sm text-[#6B5E51]">
                    Aucun autre administrateur enregistré pour le moment.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {staffUsers.map((staff) => {
                      const isConfirming = confirmDeleteAdminUid === staff.uid;
                      return (
                        <div
                          key={staff.uid}
                          className="p-4 rounded-xl bg-white border border-[#1A1410]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2.5">
                              <span className="font-serif text-lg font-semibold text-[#1A1410]">
                                {staff.nom}
                              </span>
                              <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-[#EFE8DC] text-[#9E7B42]">
                                {staff.role === 'super_admin' ? 'super_admin' : 'admin'}
                              </span>
                            </div>
                            <p className="text-xs text-[#6B5E51]">{staff.email}</p>
                          </div>

                          {staff.role === 'admin' && (
                            <div className="shrink-0">
                              {isConfirming ? (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={adminCreateBusy}
                                    onClick={() => void handleDeleteAdminUser(staff.uid)}
                                    className="px-3 py-1.5 text-xs font-medium bg-[#8B3A2B] text-white rounded-md cursor-pointer"
                                  >
                                    Confirmer suppression
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteAdminUid(null)}
                                    className="px-3 py-1.5 text-xs font-medium bg-[#EFE8DC] text-[#1A1410] rounded-md cursor-pointer"
                                  >
                                    Annuler
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteAdminUid(staff.uid)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-[#8B3A2B]/35 text-[#8B3A2B] rounded-md hover:bg-[#8B3A2B]/8 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Supprimer</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: COMMANDES (SUPER ADMIN UNIQUEMENT) */}
            {activeTab === 'commandes' && isSuperAdmin && (
              <div className="space-y-4">
                <h2 className="font-serif text-2xl font-semibold text-[#1A1410]">
                  Toutes les commandes clients
                </h2>
                {orders.length === 0 ? (
                  <div className="p-8 rounded-xl bg-[#EFE8DC] text-sm text-[#6B5E51]">
                    Aucune commande enregistrée pour l&apos;instant.
                  </div>
                ) : (
                  orders.map((order) => (
                    <article
                      key={order.id}
                      className="p-5 rounded-xl bg-white border border-[#1A1410]/12 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-3">
                          <h3 className="font-serif text-lg font-semibold text-[#1A1410]">
                            #{order.orderNumber}
                          </h3>
                          <span className="text-xs font-semibold text-[#9E7B42]">
                            {ORDER_STATUS_LABELS[order.status]}
                          </span>
                        </div>
                        <p className="text-xs text-[#6B5E51]">
                          {order.customerName} · {order.phone} · {order.address}, {order.city}
                        </p>
                        <p className="text-xs text-[#1A1410]">{order.itemsSummary}</p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-sm font-bold text-[#1A1410] tabular-nums">
                          {formatFcfa(order.totalFcfa)}
                        </span>
                        <select
                          aria-label={`Statut commande ${order.orderNumber}`}
                          value={order.status}
                          onChange={(e) =>
                            void handleStatusChange(order.id, e.target.value as OrderStatus)
                          }
                          className="px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md cursor-pointer"
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {ORDER_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </article>
                  ))
                )}
              </div>
            )}

            {/* TAB 5: PARAMÈTRES (SUPER ADMIN UNIQUEMENT) */}
            {activeTab === 'parametres' && isSuperAdmin && (
              <div className="space-y-6 max-w-2xl">
                <h2 className="font-serif text-2xl font-semibold text-[#1A1410]">
                  Paramètres de l&apos;Atelier &amp; Base de données
                </h2>

                <div className="p-5 rounded-xl bg-[#EFE8DC] border border-[#1A1410]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="font-serif text-lg font-semibold text-[#1A1410]">
                      Synchronisation Firestore ({products.length} pièces)
                    </p>
                    <p className="text-xs text-[#6B5E51]">
                      Code spécial Super Admin :{' '}
                      {envConfigured
                        ? 'Configuré via variable SUPER_ADMIN_CODE'
                        : 'Initialisé pour la session serveur active'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={seedingCatalog}
                    onClick={() => void handleSeedCatalog()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${seedingCatalog ? 'animate-spin' : ''}`} />
                    <span>Synchroniser le catalogue</span>
                  </button>
                </div>

                {atelierSettings && (
                  <form
                    onSubmit={(e) => void handleSaveSettings(e)}
                    className="p-6 rounded-xl bg-white border border-[#1A1410]/12 space-y-4"
                  >
                    <div className="space-y-1">
                      <label htmlFor="set-name" className="block text-xs font-medium text-[#6B5E51]">
                        Nom de l&apos;atelier
                      </label>
                      <input
                        id="set-name"
                        type="text"
                        required
                        value={atelierSettings.atelierName}
                        onChange={(e) =>
                          setAtelierSettings({ ...atelierSettings, atelierName: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label htmlFor="set-email" className="block text-xs font-medium text-[#6B5E51]">
                          Email atelier
                        </label>
                        <input
                          id="set-email"
                          type="email"
                          required
                          value={atelierSettings.supportEmail}
                          onChange={(e) =>
                            setAtelierSettings({ ...atelierSettings, supportEmail: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="set-phone" className="block text-xs font-medium text-[#6B5E51]">
                          Téléphone / WhatsApp
                        </label>
                        <input
                          id="set-phone"
                          type="text"
                          required
                          value={atelierSettings.supportPhone}
                          onChange={(e) =>
                            setAtelierSettings({ ...atelierSettings, supportPhone: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="set-ann" className="block text-xs font-medium text-[#6B5E51]">
                        Message d&apos;atelier
                      </label>
                      <input
                        id="set-ann"
                        type="text"
                        maxLength={240}
                        value={atelierSettings.announcement}
                        onChange={(e) =>
                          setAtelierSettings({ ...atelierSettings, announcement: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs bg-[#FAF7F2] border border-[#1A1410]/20 rounded-md"
                      />
                    </div>

                    <label className="flex items-center gap-2.5 text-xs text-[#1A1410] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={atelierSettings.ordersEnabled}
                        onChange={(e) =>
                          setAtelierSettings({
                            ...atelierSettings,
                            ordersEnabled: e.target.checked,
                          })
                        }
                      />
                      <span>Accepter les nouvelles commandes en ligne</span>
                    </label>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingSettings}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] cursor-pointer disabled:opacity-60"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{savingSettings ? 'Enregistrement...' : 'Enregistrer les paramètres'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
