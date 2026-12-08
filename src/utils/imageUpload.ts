import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';

const localPreviewCache = new Map<string, string>();
const inflightMediaLookups = new Map<string, Promise<string | null>>();

export function registerMediaPreview(canonicalUrl: string, previewUrl: string): void {
  if (!canonicalUrl || !previewUrl) return;
  localPreviewCache.set(canonicalUrl, previewUrl);
}

export function resolveMediaSrc(url?: string | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  return localPreviewCache.get(trimmed) || trimmed;
}

export function handleMediaImageError(
  img: HTMLImageElement,
  rawUrl?: string | null,
  fallbackUrl?: string,
): void {
  const stage = img.dataset.mediaFallbackStage || '';
  const trimmed = rawUrl?.trim() || '';

  if (stage === '' && /^\/api\/media\/[a-zA-Z0-9_-]{3,64}$/.test(trimmed)) {
    img.dataset.mediaFallbackStage = 'firestore';
    void fetchMediaFallbackDataUrl(trimmed).then((dataUrl) => {
      if (!img.isConnected) return;
      if (dataUrl) {
        img.src = dataUrl;
      } else if (fallbackUrl && img.dataset.mediaFallbackStage !== 'fallback') {
        img.dataset.mediaFallbackStage = 'fallback';
        img.src = fallbackUrl;
      }
    });
    return;
  }

  if (stage !== 'fallback' && fallbackUrl) {
    img.dataset.mediaFallbackStage = 'fallback';
    img.src = fallbackUrl;
  }
}

export async function fetchMediaFallbackDataUrl(url?: string | null): Promise<string | null> {
  if (!url) return null;
  const trimmed = url.trim();
  const cached = localPreviewCache.get(trimmed);
  if (cached) return cached;

  const match = trimmed.match(/^\/api\/media\/([a-zA-Z0-9_-]{3,64})$/);
  if (!match) return null;
  const mediaId = match[1];

  const existingPromise = inflightMediaLookups.get(mediaId);
  if (existingPromise) return existingPromise;

  const lookupPromise = (async () => {
    try {
      const snap = await getDoc(doc(db, 'media', mediaId));
      if (!snap.exists()) return null;
      const data = snap.data() as { mimeType?: unknown; dataBase64?: unknown };
      if (
        typeof data.mimeType === 'string' &&
        typeof data.dataBase64 === 'string' &&
        data.dataBase64.length >= 16
      ) {
        const dataUrl = `data:${data.mimeType};base64,${data.dataBase64}`;
        registerMediaPreview(trimmed, dataUrl);
        return dataUrl;
      }
      return null;
    } catch {
      return null;
    } finally {
      inflightMediaLookups.delete(mediaId);
    }
  })();

  inflightMediaLookups.set(mediaId, lookupPromise);
  return lookupPromise;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Impossible de lire le fichier image.'));
      }
    };
    reader.onerror = () => reject(new Error('Lecture du fichier interrompue.'));
    reader.readAsDataURL(file);
  });
}

async function decodeFileToCanvas(
  file: File,
  maxDimension: number,
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number }> {
  let sourceWidth = 0;
  let sourceHeight = 0;
  let drawFn: ((ctx: CanvasRenderingContext2D, w: number, h: number) => void) | null = null;
  let bitmap: ImageBitmap | null = null;

  if (typeof createImageBitmap === 'function') {
    try {
      bitmap = await createImageBitmap(file);
      sourceWidth = bitmap.width;
      sourceHeight = bitmap.height;
      drawFn = (ctx, w, h) => ctx.drawImage(bitmap!, 0, 0, w, h);
    } catch {
      bitmap = null;
    }
  }

  if (!drawFn) {
    const dataUrl = await readFileAsDataUrl(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error('Format image non reconnu. Choisissez un fichier JPG, PNG ou WEBP.'));
      el.src = dataUrl;
    });
    sourceWidth = img.naturalWidth || 800;
    sourceHeight = img.naturalHeight || 600;
    drawFn = (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h);
  }

  try {
    const ratio = Math.min(1, maxDimension / Math.max(sourceWidth || 1, sourceHeight || 1));
    const width = Math.max(1, Math.round((sourceWidth || 800) * ratio));
    const height = Math.max(1, Math.round((sourceHeight || 600) * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Traitement graphique indisponible.');
    }
    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, width, height);
    drawFn(ctx, width, height);
    return { canvas, width, height };
  } finally {
    bitmap?.close();
  }
}

export async function compressImageForStorage(file: File): Promise<{
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
  dataBase64: string;
  previewDataUrl: string;
}> {
  if (file.size > 35 * 1024 * 1024) {
    throw new Error('La photo est trop volumineuse (maximum 35 Mo).');
  }

  // Keep small animated GIFs intact
  if (file.type === 'image/gif' && file.size <= 260 * 1024) {
    const dataUrl = await readFileAsDataUrl(file);
    const commaIdx = dataUrl.indexOf(',');
    const dataBase64 = commaIdx > 0 ? dataUrl.slice(commaIdx + 1) : '';
    if (dataBase64.length >= 16 && dataBase64.length <= 360_000) {
      return { mimeType: 'image/gif', dataBase64, previewDataUrl: dataUrl };
    }
  }

  const maxChars = 350_000;
  const dimensionSteps = [960, 760, 580];
  const qualitySteps = [0.82, 0.7, 0.58, 0.46];

  for (const maxDim of dimensionSteps) {
    const { canvas } = await decodeFileToCanvas(file, maxDim);
    for (const quality of qualitySteps) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      const commaIdx = dataUrl.indexOf(',');
      const dataBase64 = commaIdx > 0 ? dataUrl.slice(commaIdx + 1) : '';
      if (dataBase64.length >= 16 && dataBase64.length <= maxChars) {
        return {
          mimeType: 'image/jpeg',
          dataBase64,
          previewDataUrl: dataUrl,
        };
      }
    }
  }

  throw new Error('Impossible de compresser suffisamment cette image. Essayez une autre photo.');
}

export async function uploadPersistentAdminImage(
  file: File,
  authHeaders?: { roleToken?: string; firebaseIdToken?: string },
): Promise<{ url: string; previewDataUrl: string }> {
  const { mimeType, dataBase64, previewDataUrl } = await compressImageForStorage(file);

  const randomHex = Math.random().toString(16).slice(2, 8);
  const mediaId = `m_${Date.now().toString(36)}_${randomHex}`.slice(0, 64);
  const canonicalUrl = `/api/media/${mediaId}`;

  registerMediaPreview(canonicalUrl, previewDataUrl);

  const cachePromise = fetch('/api/media/cache', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(authHeaders?.roleToken ? { Authorization: `Bearer ${authHeaders.roleToken}` } : {}),
      ...(authHeaders?.firebaseIdToken
        ? { 'X-Firebase-Id-Token': authHeaders.firebaseIdToken }
        : {}),
    },
    body: JSON.stringify({ id: mediaId, mimeType, dataBase64 }),
  }).catch(() => null);

  try {
    await setDoc(doc(db, 'media', mediaId), {
      id: mediaId,
      mimeType,
      dataBase64,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `media/${mediaId}`);
  }

  await cachePromise;

  return { url: canonicalUrl, previewDataUrl };
}
