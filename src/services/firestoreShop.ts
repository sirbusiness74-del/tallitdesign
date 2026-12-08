import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BAG_COLLECTION,
  BRAND_CONTACT,
  BagProduct,
  ColorwayOption,
  ProductCategory,
  SilhouetteType,
} from '../data/collections';
import { OperationType, auth, db, handleFirestoreError } from '../firebase';

export type OrderStatus = 'en_attente' | 'confirmee' | 'expediee' | 'livree';
export type PaymentMethod = 'cod' | 'mobile';
export type StaffRole = 'super_admin' | 'admin';
export type ArticleCategory = 'Patrimoine' | 'Savoir-faire' | 'Collection' | 'Événement';

export interface FirestoreOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  phone: string;
  address: string;
  city: string;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  totalFcfa: number;
  itemCount: number;
  itemsSummary: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface FirestoreOrderItemInput {
  productId: string;
  productName: string;
  colorName: string;
  quantity: number;
  unitPriceFcfa: number;
}

export interface FirestoreOrderItemRecord extends FirestoreOrderItemInput {
  id: string;
  customerId: string;
}

export interface ArticleRecord {
  id: string;
  title: string;
  category: ArticleCategory;
  excerpt: string;
  content: string;
  image?: string;
  authorName: string;
  createdByUid: string;
  createdAtMs: number;
}

export interface StaffUserRecord {
  uid: string;
  nom: string;
  email: string;
  role: StaffRole;
  createdAtMs: number;
}

export interface AtelierSettingsRecord {
  id: 'atelier';
  atelierName: string;
  supportEmail: string;
  supportPhone: string;
  announcement: string;
  ordersEnabled: boolean;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  en_attente: 'En attente',
  confirmee: 'Confirmée',
  expediee: 'Expédiée',
  livree: 'Livrée',
};

export const ARTICLE_CATEGORIES: ArticleCategory[] = [
  'Patrimoine',
  'Savoir-faire',
  'Collection',
  'Événement',
];

const VALID_TYPES: SilhouetteType[] = ['Sac à main', 'Sac ordinateur'];
const VALID_CATEGORIES: ProductCategory[] = ['Pour Elle', 'Pour Lui'];

const DEFAULT_COLORWAYS: ColorwayOption[] = [
  { id: 'rouge-orange', name: 'Rouge Orangé', swatch: '#D14824', filterCss: 'none' },
  { id: 'marron-clair', name: 'Marron Clair', swatch: '#9E6138', filterCss: 'sepia(0.18) brightness(0.96)' },
  { id: 'bleu-marine', name: 'Bleu Marine', swatch: '#182433', filterCss: 'saturate(0.95) contrast(1.04)' },
];

export function sanitizeId(raw: string, fallback = 'item'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function toStaffDocId(email: string): string {
  const normalized = email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_');
  return `staff_${normalized}`.slice(0, 128);
}

function clampString(raw: string, minLen: number, maxLen: number, fallback: string): string {
  const trimmed = raw.trim().slice(0, maxLen);
  if (trimmed.length >= minLen) return trimmed;
  return fallback.slice(0, maxLen);
}

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  return Date.now();
}

export function isTransientFirestoreError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  return (
    lower.includes('the client is offline') ||
    lower.includes('could not reach cloud firestore backend') ||
    lower.includes('failed to get document because the client is offline') ||
    lower.includes('unavailable') ||
    lower.includes('deadline-exceeded') ||
    lower.includes('aborted') ||
    lower.includes('network-request-failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('timeout')
  );
}

export function toFriendlyDatabaseErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  let detail = raw;
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        detail = parsed.error;
      }
    } catch {
      // Keep raw string
    }
  }
  const lower = detail.toLowerCase();
  if (lower.includes('quota exceeded') || lower.includes('free daily') || lower.includes('resource-exhausted')) {
    return 'La limite quotidienne temporaire de la base de données est atteinte. Veuillez réessayer dans quelques instants.';
  }
  if (lower.includes('permission') || lower.includes('insufficient permissions')) {
    return 'Permissions insuffisantes pour cette action. Vérifiez que vous êtes connecté avec le compte Google autorisé.';
  }
  if (isTransientFirestoreError(detail)) {
    return 'Connexion momentanément instable avec la base de données. Veuillez réessayer.';
  }
  if (lower.includes('unauthenticated') || lower.includes('connexion google')) {
    return 'Veuillez vous connecter avec Google puis réessayer.';
  }
  return detail || 'Une opération avec la base de données a échoué. Veuillez réessayer.';
}

async function withFirestoreRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (!isTransientFirestoreError(err) || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 450 * attempt));
    }
  }
  throw lastError;
}

const REMOVED_OR_MERGED_IDS = new Set([
  'arewa',
  'belbedji',
  'tanout-terracotta',
  'goure-soleil',
  'dungass-portail',
  'dungass-arche',
  'dungass-bureau',
  'dungass-sourire',
  'sultanat-rosace',
  'sultanat-tranche',
  'sultanat-porte',
  'sultanat-terrasse',
]);

function isSafeImagePath(url: string): boolean {
  const trimmed = url.trim();
  return trimmed.length > 0 && trimmed.length <= 300 && !/^(javascript|data|vbscript):/i.test(trimmed);
}

export function serializeColorVariants(colorways: ColorwayOption[]): string[] {
  return colorways
    .slice(0, 8)
    .map((cw, idx) => {
      const id = sanitizeId(cw.id || `var-${idx + 1}`, `var-${idx + 1}`).slice(0, 32);
      const name = clampString(cw.name || 'Classique', 1, 50, 'Classique');
      const swatch = /^#[0-9a-fA-F]{3,8}$/.test((cw.swatch || '').trim())
        ? cw.swatch.trim()
        : '#9E6138';
      const image =
        typeof cw.image === 'string' && isSafeImagePath(cw.image) ? cw.image.trim() : '';
      const filterCss =
        typeof cw.filterCss === 'string' && cw.filterCss.trim() !== 'none'
          ? cw.filterCss.trim().slice(0, 80)
          : '';
      return JSON.stringify({
        id,
        name,
        swatch,
        ...(image ? { image } : {}),
        ...(filterCss ? { filterCss } : {}),
      });
    })
    .filter((entry) => entry.length <= 450);
}

export function parseColorVariants(raw: unknown): ColorwayOption[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const parsed: ColorwayOption[] = [];
  for (const item of raw.slice(0, 8)) {
    if (typeof item !== 'string') continue;
    try {
      const obj = JSON.parse(item) as Partial<ColorwayOption>;
      if (!obj || typeof obj.name !== 'string') continue;
      const image =
        typeof obj.image === 'string' && isSafeImagePath(obj.image)
          ? obj.image.trim()
          : undefined;
      parsed.push({
        id: sanitizeId(typeof obj.id === 'string' ? obj.id : `var-${parsed.length + 1}`, 'var'),
        name: clampString(obj.name, 1, 50, 'Classique'),
        swatch:
          typeof obj.swatch === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(obj.swatch.trim())
            ? obj.swatch.trim()
            : '#9E6138',
        filterCss: typeof obj.filterCss === 'string' && obj.filterCss.trim() ? obj.filterCss : 'none',
        ...(image ? { image } : {}),
      });
    } catch {
      // Ignore malformed variant entry
    }
  }
  return parsed.length > 0 ? parsed : null;
}

function buildCustomProductFromDoc(id: string, data: Record<string, unknown>): BagProduct {
  const type = VALID_TYPES.includes(data.type as SilhouetteType)
    ? (data.type as SilhouetteType)
    : 'Sac à main';
  const category = VALID_CATEGORIES.includes(data.category as ProductCategory)
    ? (data.category as ProductCategory)
    : 'Pour Elle';
  const name = typeof data.name === 'string' ? data.name : 'Création TALLIT';
  const image =
    typeof data.image === 'string' && isSafeImagePath(data.image)
      ? data.image.trim()
      : '/assets/tallit/damagaram.jpeg';
  const parsedVariants = parseColorVariants(data.colorVariants);
  const colorways = parsedVariants ?? DEFAULT_COLORWAYS.map((cw) => ({ ...cw, image }));
  const colorsLabel =
    typeof data.colorsLabel === 'string' && data.colorsLabel.trim().length > 0
      ? data.colorsLabel
      : colorways.map((c) => c.name).join(', ').slice(0, 140) || 'Rouge Orangé, Marron Clair';

  return {
    id,
    name,
    type,
    category,
    priceFcfa:
      typeof data.priceFcfa === 'number' && Number.isInteger(data.priceFcfa)
        ? data.priceFcfa
        : 50000,
    colorsLabel,
    subtitle: typeof data.subtitle === 'string' ? data.subtitle : 'Édition Héritage — Zinder',
    description:
      typeof data.description === 'string'
        ? data.description
        : 'Pièce artisanale brodée à la main par Maison TALLIT.',
    sku: typeof data.sku === 'string' ? data.sku : 'TZ-H-01-2026',
    image,
    imageFit: 'cover',
    imageAlt: `${name} — Maison TALLIT`,
    colorways,
    inspectionPresets: [
      { id: 'overview', label: "Vue d'ensemble", scale: 1, origin: '50% 50%' },
      { id: 'embroidery', label: 'Motifs brodés', scale: 1.9, origin: '50% 50%' },
      { id: 'detail', label: 'Détail cuir', scale: 2.3, origin: '55% 60%' },
    ],
  };
}

export async function fetchCatalogFromFirestore(): Promise<BagProduct[]> {
  const productsPath = 'products';
  try {
    const [snap, catalogStateSnap] = await withFirestoreRetry(() =>
      Promise.all([
        getDocs(query(collection(db, productsPath), limit(50))),
        getDoc(doc(db, 'settings', 'catalog_state')).catch(() => null),
      ]),
    );

    const deletedBuiltInIds = new Set<string>();
    if (catalogStateSnap && catalogStateSnap.exists()) {
      const rawDeleted = catalogStateSnap.data()?.deletedBuiltInIds;
      if (Array.isArray(rawDeleted)) {
        rawDeleted.forEach((id) => {
          if (typeof id === 'string') deletedBuiltInIds.add(id);
        });
      }
    }

    if (snap.empty && deletedBuiltInIds.size === 0) {
      return BAG_COLLECTION;
    }

    const overrides = new Map<string, Record<string, unknown>>();
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      const id = typeof data.id === 'string' ? data.id : docSnap.id;
      overrides.set(id, data);
    });

    const builtInIds = new Set(BAG_COLLECTION.map((b) => b.id));
    const mergedBuiltIns = BAG_COLLECTION.filter((b) => !deletedBuiltInIds.has(b.id)).map(
      (baseBag) => {
        const patch = overrides.get(baseBag.id);
        if (!patch) return baseBag;
        const type = VALID_TYPES.includes(patch.type as SilhouetteType)
          ? (patch.type as SilhouetteType)
          : baseBag.type;
        const category = VALID_CATEGORIES.includes(patch.category as ProductCategory)
          ? (patch.category as ProductCategory)
          : baseBag.category;
        const parsedVariants = parseColorVariants(patch.colorVariants);
        const resolvedImage =
          typeof patch.image === 'string' && isSafeImagePath(patch.image)
            ? patch.image.trim()
            : baseBag.image;
        const baseOrParsed = parsedVariants ?? baseBag.colorways;
        const syncedColorways =
          resolvedImage !== baseBag.image
            ? baseOrParsed.map((cw, idx) =>
                idx === 0 || !cw.image || cw.image === baseBag.image
                  ? { ...cw, image: resolvedImage }
                  : cw,
              )
            : baseOrParsed;
        return {
          ...baseBag,
          name: typeof patch.name === 'string' ? patch.name : baseBag.name,
          type,
          category,
          priceFcfa:
            typeof patch.priceFcfa === 'number' && Number.isInteger(patch.priceFcfa)
              ? patch.priceFcfa
              : baseBag.priceFcfa,
          colorsLabel:
            typeof patch.colorsLabel === 'string' ? patch.colorsLabel : baseBag.colorsLabel,
          subtitle: typeof patch.subtitle === 'string' ? patch.subtitle : baseBag.subtitle,
          description:
            typeof patch.description === 'string' ? patch.description : baseBag.description,
          sku: typeof patch.sku === 'string' ? patch.sku : baseBag.sku,
          image: resolvedImage,
          colorways: syncedColorways,
        };
      },
    );

    const customProducts: BagProduct[] = [];
    overrides.forEach((data, id) => {
      const lowerName = typeof data.name === 'string' ? data.name.toLowerCase() : '';
      const isRemovedBrand =
        REMOVED_OR_MERGED_IDS.has(id.toLowerCase()) ||
        lowerName.includes('arewa') ||
        lowerName.includes('belbedji') ||
        lowerName.includes('belbédji');
      if (!builtInIds.has(id) && !isRemovedBrand) {
        customProducts.push(buildCustomProductFromDoc(id, data));
      }
    });

    return [...customProducts, ...mergedBuiltIns];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, productsPath);
  }
}

export async function seedCatalogToFirestore(bags: BagProduct[]): Promise<void> {
  const path = 'products';
  try {
    const batch = writeBatch(db);
    bags.slice(0, 50).forEach((bag) => {
      const safeId = sanitizeId(bag.id, 'modele');
      const ref = doc(db, path, safeId);
      const colorVariants = serializeColorVariants(bag.colorways);
      batch.set(ref, {
        id: safeId,
        name: clampString(bag.name, 2, 80, 'Modèle TALLIT'),
        type: bag.type,
        category: bag.category,
        priceFcfa: Math.max(1000, Math.min(10000000, Math.round(bag.priceFcfa))),
        colorsLabel: clampString(bag.colorsLabel, 2, 140, 'Sur demande'),
        subtitle: clampString(bag.subtitle, 2, 160, 'Collection Héritage Zinder'),
        description: clampString(bag.description, 10, 1500, 'Pièce artisanale Maison TALLIT.'),
        sku: clampString(bag.sku.toUpperCase().replace(/[^A-Z0-9-]/g, ''), 3, 32, 'TZ-H-01-2026'),
        image: clampString(bag.image, 1, 300, '/assets/tallit/damagaram.jpeg'),
        ...(colorVariants.length > 0 ? { colorVariants } : {}),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createProductInFirestore(input: {
  name: string;
  type: SilhouetteType;
  category: ProductCategory;
  priceFcfa: number;
  colorsLabel: string;
  subtitle: string;
  description: string;
  sku: string;
  image: string;
  colorways?: ColorwayOption[];
}): Promise<BagProduct> {
  const slugBase = input.name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  const id = sanitizeId(`${slugBase || 'piece'}-${Date.now().toString(36)}`, 'piece');
  const productPath = `products/${id}`;

  const trimmedImage = input.image.trim();
  if (trimmedImage.length > 300) {
    throw new Error(
      'L’adresse de la photo dépasse 300 caractères. Importez plutôt la photo depuis votre ordinateur.',
    );
  }
  const safeImage = clampString(trimmedImage, 1, 300, '/assets/tallit/damagaram.jpeg');
  if (/^(javascript|data|vbscript):/i.test(safeImage)) {
    throw new Error("URL d'image invalide. Utilisez l'importation depuis l'ordinateur.");
  }

  const colorVariants =
    input.colorways && input.colorways.length > 0
      ? serializeColorVariants(input.colorways)
      : [];

  const payload = {
    id,
    name: clampString(input.name, 2, 80, 'Modèle TALLIT'),
    type: input.type,
    category: input.category,
    priceFcfa: Math.max(1000, Math.min(10000000, Math.round(input.priceFcfa))),
    colorsLabel: clampString(input.colorsLabel, 2, 140, 'Rouge Orangé, Marron Clair'),
    subtitle: clampString(input.subtitle, 2, 160, 'Collection Héritage Zinder'),
    description: clampString(input.description, 10, 1500, 'Pièce artisanale Maison TALLIT.'),
    sku: clampString(input.sku.toUpperCase().replace(/[^A-Z0-9-]/g, ''), 3, 32, 'TZ-H-01-2026'),
    image: safeImage,
    ...(colorVariants.length > 0 ? { colorVariants } : {}),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'products', id), payload);
    return buildCustomProductFromDoc(id, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, productPath);
  }
}

export async function updateProductInFirestore(bag: BagProduct): Promise<void> {
  const safeId = sanitizeId(bag.id, 'modele');
  const productPath = `products/${safeId}`;
  const trimmedImage = bag.image.trim();
  if (trimmedImage.length > 300) {
    throw new Error(
      'L’adresse de la photo dépasse 300 caractères. Importez plutôt la photo depuis votre ordinateur.',
    );
  }
  const safeImage = clampString(trimmedImage, 1, 300, '/assets/tallit/damagaram.jpeg');
  if (/^(javascript|data|vbscript):/i.test(safeImage)) {
    throw new Error("URL d'image invalide. Utilisez l'importation depuis l'ordinateur.");
  }

  const colorVariants = serializeColorVariants(bag.colorways);

  const fields = {
    name: clampString(bag.name, 2, 80, 'Modèle TALLIT'),
    type: bag.type,
    category: bag.category,
    priceFcfa: Math.max(1000, Math.min(10000000, Math.round(bag.priceFcfa))),
    colorsLabel: clampString(bag.colorsLabel, 2, 140, 'Sur demande'),
    subtitle: clampString(bag.subtitle, 2, 160, 'Collection Héritage Zinder'),
    description: clampString(bag.description, 10, 1500, 'Pièce artisanale Maison TALLIT.'),
    sku: clampString(bag.sku.toUpperCase().replace(/[^A-Z0-9-]/g, ''), 3, 32, 'TZ-H-01-2026'),
    image: safeImage,
    colorVariants,
    updatedAt: serverTimestamp(),
  };

  try {
    const productRef = doc(db, 'products', safeId);
    await setDoc(productRef, { id: safeId, ...fields }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, productPath);
  }
}

export async function deleteProductFromFirestore(productId: string): Promise<void> {
  const safeId = sanitizeId(productId, 'modele');
  const productPath = `products/${safeId}`;
  try {
    await deleteDoc(doc(db, 'products', safeId));

    const isBuiltIn = BAG_COLLECTION.some((b) => b.id === safeId);
    if (isBuiltIn) {
      const stateRef = doc(db, 'settings', 'catalog_state');
      const stateSnap = await getDoc(stateRef);
      const prevIds: string[] = Array.isArray(stateSnap.data()?.deletedBuiltInIds)
        ? (stateSnap.data()?.deletedBuiltInIds as unknown[]).filter(
            (v): v is string => typeof v === 'string',
          )
        : [];
      if (!prevIds.includes(safeId)) {
        const nextIds = [...prevIds, safeId].slice(0, 50);
        await setDoc(stateRef, {
          id: 'catalog_state',
          deletedBuiltInIds: nextIds,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, productPath);
  }
}

export async function fetchArticlesFromFirestore(): Promise<ArticleRecord[]> {
  const path = 'articles';
  try {
    const snap = await withFirestoreRetry(() => getDocs(query(collection(db, path), limit(30))));
    const list: ArticleRecord[] = [];
    snap.forEach((d) => {
      const data = d.data();
      const category = ARTICLE_CATEGORIES.includes(data.category as ArticleCategory)
        ? (data.category as ArticleCategory)
        : 'Patrimoine';
      const rawImage = typeof data.image === 'string' ? data.image.trim() : '';
      const safeImage =
        rawImage && !/^(javascript|data|vbscript):/i.test(rawImage) ? rawImage : undefined;
      list.push({
        id: typeof data.id === 'string' ? data.id : d.id,
        title: typeof data.title === 'string' ? data.title : 'Article Maison TALLIT',
        category,
        excerpt: typeof data.excerpt === 'string' ? data.excerpt : '',
        content: typeof data.content === 'string' ? data.content : '',
        ...(safeImage ? { image: safeImage } : {}),
        authorName: typeof data.authorName === 'string' ? data.authorName : 'Maison TALLIT',
        createdByUid: typeof data.createdByUid === 'string' ? data.createdByUid : '',
        createdAtMs: toMillis(data.createdAt),
      });
    });
    list.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createArticleInFirestore(input: {
  title: string;
  category: ArticleCategory;
  excerpt: string;
  content: string;
  image?: string;
  authorName: string;
}): Promise<ArticleRecord> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    throw new Error('Connexion Google vérifiée requise.');
  }
  const id = sanitizeId(`art-${Date.now().toString(36)}`, 'article');
  const articlePath = `articles/${id}`;
  const title = clampString(input.title, 3, 120, 'Récit du Damagaram');
  const excerpt = clampString(
    input.excerpt,
    10,
    280,
    input.content.slice(0, 140) || 'Récit artisanal Maison TALLIT.',
  );
  const content = clampString(input.content, 20, 4000, 'Texte patrimonial Maison TALLIT.');
  const authorName = clampString(input.authorName, 2, 120, 'Atelier TALLIT');
  const rawArtImg = typeof input.image === 'string' ? input.image.trim() : '';
  if (rawArtImg.length > 300) {
    throw new Error(
      'L’adresse de la photo dépasse 300 caractères. Importez plutôt la photo depuis votre ordinateur.',
    );
  }
  const safeImage = rawArtImg;
  if (safeImage && /^(javascript|data|vbscript):/i.test(safeImage)) {
    throw new Error("URL d'image invalide. Utilisez l'importation depuis l'ordinateur.");
  }

  try {
    await setDoc(doc(db, 'articles', id), {
      id,
      title,
      category: input.category,
      excerpt,
      content,
      ...(safeImage ? { image: safeImage } : {}),
      authorName,
      createdByUid: currentUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      title,
      category: input.category,
      excerpt,
      content,
      ...(safeImage ? { image: safeImage } : {}),
      authorName,
      createdByUid: currentUser.uid,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, articlePath);
  }
}

export async function updateArticleInFirestore(article: ArticleRecord): Promise<ArticleRecord> {
  const safeId = sanitizeId(article.id, 'article');
  const articlePath = `articles/${safeId}`;
  const title = clampString(article.title, 3, 120, 'Récit du Damagaram');
  const excerpt = clampString(
    article.excerpt,
    10,
    280,
    article.content.slice(0, 140) || 'Récit artisanal Maison TALLIT.',
  );
  const content = clampString(article.content, 20, 4000, 'Texte patrimonial Maison TALLIT.');
  const authorName = clampString(article.authorName, 2, 120, 'Atelier TALLIT');
  const rawArtImg = typeof article.image === 'string' ? article.image.trim() : '';
  if (rawArtImg.length > 300) {
    throw new Error(
      'L’adresse de la photo dépasse 300 caractères. Importez plutôt la photo depuis votre ordinateur.',
    );
  }
  const safeImage = rawArtImg;
  if (safeImage && /^(javascript|data|vbscript):/i.test(safeImage)) {
    throw new Error("URL d'image invalide. Utilisez l'importation depuis l'ordinateur.");
  }

  try {
    await updateDoc(doc(db, 'articles', safeId), {
      title,
      category: article.category,
      excerpt,
      content,
      image: safeImage,
      authorName,
      updatedAt: serverTimestamp(),
    });
    return {
      ...article,
      id: safeId,
      title,
      excerpt,
      content,
      authorName,
      image: safeImage || undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, articlePath);
  }
}

export async function deleteArticleFromFirestore(articleId: string): Promise<void> {
  const safeId = sanitizeId(articleId, 'article');
  const path = `articles/${safeId}`;
  try {
    await deleteDoc(doc(db, 'articles', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAdminUsersFromFirestore(): Promise<StaffUserRecord[]> {
  const path = 'users';
  try {
    const q = query(
      collection(db, path),
      where('role', 'in', ['super_admin', 'admin']),
      limit(50),
    );
    const snap = await withFirestoreRetry(() => getDocs(q));
    const list: StaffUserRecord[] = [];
    snap.forEach((d) => {
      const data = d.data();
      const role: StaffRole = data.role === 'super_admin' ? 'super_admin' : 'admin';
      list.push({
        uid: typeof data.uid === 'string' ? data.uid : d.id,
        nom:
          typeof data.nom === 'string'
            ? data.nom
            : typeof data.displayName === 'string'
              ? data.displayName
              : 'Administrateur',
        email: typeof data.email === 'string' ? data.email : '',
        role,
        createdAtMs: toMillis(data.createdAt),
      });
    });
    list.sort((a, b) => (a.role === b.role ? b.createdAtMs - a.createdAtMs : a.role === 'super_admin' ? -1 : 1));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAdminUserInFirestore(input: {
  nom: string;
  email: string;
  passwordHash: string;
}): Promise<StaffUserRecord> {
  const cleanEmail = clampString(input.email.toLowerCase(), 3, 160, 'admin@tallit.ne');
  const cleanNom = clampString(input.nom, 1, 120, 'Admin TALLIT');
  const staffId = sanitizeId(toStaffDocId(cleanEmail), 'staff_admin');
  const path = `users/${staffId}`;

  try {
    await setDoc(doc(db, 'users', staffId), {
      uid: staffId,
      nom: cleanNom,
      displayName: cleanNom,
      email: cleanEmail,
      passwordHash: clampString(input.passwordHash, 16, 256, ''),
      role: 'admin',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      uid: staffId,
      nom: cleanNom,
      email: cleanEmail,
      role: 'admin',
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAdminUserFromFirestore(uid: string): Promise<void> {
  const safeId = sanitizeId(uid, 'staff_admin');
  const path = `users/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAtelierSettingsFromFirestore(): Promise<AtelierSettingsRecord> {
  const path = 'settings/atelier';
  const fallback: AtelierSettingsRecord = {
    id: 'atelier',
    atelierName: 'Maison TALLIT — Atelier Niamey',
    supportEmail: BRAND_CONTACT.email,
    supportPhone: BRAND_CONTACT.phoneDisplay,
    announcement: 'Collection Héritage — Zinder disponible en édition maîtrisée.',
    ordersEnabled: true,
  };
  try {
    const snap = await withFirestoreRetry(() => getDoc(doc(db, 'settings', 'atelier')));
    if (!snap.exists()) return fallback;
    const data = snap.data();
    return {
      id: 'atelier',
      atelierName:
        typeof data.atelierName === 'string' ? data.atelierName : fallback.atelierName,
      supportEmail:
        typeof data.supportEmail === 'string' ? data.supportEmail : fallback.supportEmail,
      supportPhone:
        typeof data.supportPhone === 'string' ? data.supportPhone : fallback.supportPhone,
      announcement:
        typeof data.announcement === 'string' ? data.announcement : fallback.announcement,
      ordersEnabled:
        typeof data.ordersEnabled === 'boolean' ? data.ordersEnabled : fallback.ordersEnabled,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveAtelierSettingsInFirestore(
  settings: AtelierSettingsRecord,
): Promise<AtelierSettingsRecord> {
  const path = 'settings/atelier';
  const payload = {
    id: 'atelier' as const,
    atelierName: clampString(settings.atelierName, 2, 120, 'Maison TALLIT'),
    supportEmail: clampString(settings.supportEmail, 3, 160, BRAND_CONTACT.email),
    supportPhone: clampString(settings.supportPhone, 6, 32, BRAND_CONTACT.phoneDisplay),
    announcement: clampString(settings.announcement, 0, 240, ''),
    ordersEnabled: Boolean(settings.ordersEnabled),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'settings', 'atelier'), payload);
    return {
      id: 'atelier',
      atelierName: payload.atelierName,
      supportEmail: payload.supportEmail,
      supportPhone: payload.supportPhone,
      announcement: payload.announcement,
      ordersEnabled: payload.ordersEnabled,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface CreateOrderPayload {
  customerName: string;
  phone: string;
  address: string;
  city: string;
  paymentMethod: PaymentMethod;
  items: FirestoreOrderItemInput[];
}

export async function createOrderWithItems(
  payload: CreateOrderPayload,
): Promise<{ orderId: string; orderNumber: string; totalFcfa: number }> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    throw new Error('Veuillez vous connecter avec Google pour enregistrer votre commande.');
  }

  const uid = currentUser.uid;
  const orderRef = doc(collection(db, 'orders'));
  const orderPath = `orders/${orderRef.id}`;
  const orderNumber = `TZ-${Math.floor(100000 + Math.random() * 899999)}`;

  const boundedItems = payload.items.slice(0, 20).map((item, idx) => {
    const qty = Math.max(1, Math.min(20, Math.round(item.quantity)));
    const unitPrice = Math.max(1, Math.min(10000000, Math.round(item.unitPriceFcfa)));
    return {
      itemId: `${sanitizeId(item.productId, 'item')}_${idx + 1}`,
      productId: sanitizeId(item.productId, 'item'),
      productName: clampString(item.productName, 2, 80, 'Pièce TALLIT'),
      colorName: clampString(item.colorName, 2, 60, 'Classique'),
      quantity: qty,
      unitPriceFcfa: unitPrice,
    };
  });

  const itemCount = Math.max(
    1,
    Math.min(
      50,
      boundedItems.reduce((sum, i) => sum + i.quantity, 0),
    ),
  );
  const totalFcfa = Math.max(
    1,
    Math.min(
      50000000,
      boundedItems.reduce((sum, i) => sum + i.unitPriceFcfa * i.quantity, 0),
    ),
  );
  const itemsSummary = clampString(
    boundedItems.map((i) => `${i.quantity}x ${i.productName} (${i.colorName})`).join(', '),
    2,
    400,
    'Commande Maison TALLIT',
  );

  const batch = writeBatch(db);
  batch.set(orderRef, {
    orderNumber,
    customerId: uid,
    customerName: clampString(payload.customerName, 2, 120, 'Client TALLIT'),
    phone: clampString(payload.phone, 6, 32, '+227 00 00 00'),
    address: clampString(payload.address, 3, 200, 'Niamey'),
    city: clampString(payload.city, 2, 100, 'Niamey, Niger'),
    paymentMethod: payload.paymentMethod,
    status: 'en_attente',
    totalFcfa,
    itemCount,
    itemsSummary,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  boundedItems.forEach((item) => {
    const itemRef = doc(db, 'orders', orderRef.id, 'items', item.itemId);
    batch.set(itemRef, {
      productId: item.productId,
      productName: item.productName,
      colorName: item.colorName,
      quantity: item.quantity,
      unitPriceFcfa: item.unitPriceFcfa,
      customerId: uid,
    });
  });

  try {
    await batch.commit();
    return { orderId: orderRef.id, orderNumber, totalFcfa };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, orderPath);
  }
}

function mapOrderDoc(id: string, data: Record<string, unknown>): FirestoreOrder {
  return {
    id,
    orderNumber: typeof data.orderNumber === 'string' ? data.orderNumber : 'TZ-0000',
    customerId: typeof data.customerId === 'string' ? data.customerId : '',
    customerName: typeof data.customerName === 'string' ? data.customerName : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    address: typeof data.address === 'string' ? data.address : '',
    city: typeof data.city === 'string' ? data.city : '',
    paymentMethod: data.paymentMethod === 'mobile' ? 'mobile' : 'cod',
    status:
      data.status === 'confirmee' ||
      data.status === 'expediee' ||
      data.status === 'livree'
        ? data.status
        : 'en_attente',
    totalFcfa: typeof data.totalFcfa === 'number' ? data.totalFcfa : 0,
    itemCount: typeof data.itemCount === 'number' ? data.itemCount : 0,
    itemsSummary: typeof data.itemsSummary === 'string' ? data.itemsSummary : '',
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export function subscribeMyOrders(
  uid: string,
  onOrders: (orders: FirestoreOrder[]) => void,
  onFatalError: (err: Error) => void,
): () => void {
  const path = 'orders';
  const q = query(collection(db, path), where('customerId', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: FirestoreOrder[] = [];
      snapshot.forEach((docSnap) => {
        list.push(mapOrderDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onOrders(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeAdminOrders(
  onOrders: (orders: FirestoreOrder[]) => void,
  onFatalError: (err: Error) => void,
): () => void {
  const path = 'orders';
  const q = query(collection(db, path), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: FirestoreOrder[] = [];
      snapshot.forEach((docSnap) => {
        list.push(mapOrderDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onOrders(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function updateOrderStatusInFirestore(
  orderId: string,
  status: OrderStatus,
): Promise<void> {
  const safeOrderId = sanitizeId(orderId, 'order');
  const path = `orders/${safeOrderId}`;
  try {
    await updateDoc(doc(db, 'orders', safeOrderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchOrderItems(
  orderId: string,
  customerId: string,
  isAdmin: boolean,
): Promise<FirestoreOrderItemRecord[]> {
  const safeOrderId = sanitizeId(orderId, 'order');
  const path = `orders/${safeOrderId}/items`;
  try {
    const itemsCol = collection(db, 'orders', safeOrderId, 'items');
    const q = isAdmin
      ? query(itemsCol, limit(25))
      : query(itemsCol, where('customerId', '==', customerId), limit(25));
    const snap = await getDocs(q);
    const items: FirestoreOrderItemRecord[] = [];
    snap.forEach((d) => {
      const data = d.data();
      items.push({
        id: d.id,
        productId: typeof data.productId === 'string' ? data.productId : '',
        productName: typeof data.productName === 'string' ? data.productName : '',
        colorName: typeof data.colorName === 'string' ? data.colorName : '',
        quantity: typeof data.quantity === 'number' ? data.quantity : 1,
        unitPriceFcfa: typeof data.unitPriceFcfa === 'number' ? data.unitPriceFcfa : 0,
        customerId: typeof data.customerId === 'string' ? data.customerId : '',
      });
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
