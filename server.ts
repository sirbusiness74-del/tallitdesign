import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Express, Request, Response, NextFunction } from 'express';

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
}

type AdminRole = 'super_admin' | 'admin';

interface RoleSessionPayload {
  sub: string;
  role: AdminRole;
  nom: string;
  email: string;
  exp: number;
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
}

interface StaffDocRecord {
  uid: string;
  nom: string;
  displayName: string;
  email: string;
  passwordHash: string;
  role: string;
}

const ROOT_ADMIN_EMAIL = 'mahamadousiradji7496@gmail.com';
const PORT =
  process.env.NODE_ENV === 'production' && !process.env.NGINX_PORT
    ? Number(process.env.PORT || 3000)
    : 3000;

function loadFirebaseConfig(): FirebaseAppletConfig {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'firebase-applet-config.json'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return JSON.parse(fs.readFileSync(candidate, 'utf8')) as FirebaseAppletConfig;
    }
  }
  return {
    projectId: process.env.VITE_FIREBASE_PROJECT_ID || 'disco-catfish-vbcxw',
    apiKey: process.env.VITE_FIREBASE_API_KEY || '',
    firestoreDatabaseId:
      process.env.VITE_FIREBASE_DATABASE_ID ||
      'ai-studio-maisontallithrit-45bbbbd1-ce79-4f87-9dd3-3b5c0a2afa3d',
  };
}

const firebaseConfig = loadFirebaseConfig();

const adminStatePath = path.join(os.tmpdir(), 'maison-tallit-admin-state.json');

interface PersistedAdminState {
  sessionSecret: string;
  claimedSuperCodeHash: string | null;
}

function loadOrCreateAdminState(): PersistedAdminState {
  try {
    if (fs.existsSync(adminStatePath)) {
      const parsed = JSON.parse(
        fs.readFileSync(adminStatePath, 'utf8'),
      ) as Partial<PersistedAdminState>;
      if (typeof parsed.sessionSecret === 'string' && parsed.sessionSecret.length >= 32) {
        return {
          sessionSecret: parsed.sessionSecret,
          claimedSuperCodeHash:
            typeof parsed.claimedSuperCodeHash === 'string'
              ? parsed.claimedSuperCodeHash
              : null,
        };
      }
    }
  } catch {
    // Fallback to fresh state
  }
  const initial: PersistedAdminState = {
    sessionSecret:
      process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    claimedSuperCodeHash: null,
  };
  try {
    fs.writeFileSync(adminStatePath, JSON.stringify(initial), { mode: 0o600 });
  } catch {
    // Ignore write failure on read-only tmpfs
  }
  return initial;
}

const persistedAdminState = loadOrCreateAdminState();
const sessionSecret = process.env.ADMIN_SESSION_SECRET || persistedAdminState.sessionSecret;
let claimedSuperCodeHash: string | null = persistedAdminState.claimedSuperCodeHash;

function savePersistedAdminState(): void {
  try {
    fs.writeFileSync(
      adminStatePath,
      JSON.stringify({ sessionSecret, claimedSuperCodeHash }),
      { mode: 0o600 },
    );
  } catch {
    // Ignore non-fatal persistence errors
  }
}

function getConfiguredSuperCode(): string {
  return (process.env.SUPER_ADMIN_CODE || '').trim();
}

function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifySecret(plain: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derivedBuf = crypto.scryptSync(plain, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifySuperCode(candidate: string): boolean {
  const envCode = getConfiguredSuperCode();
  if (envCode.length > 0) {
    return timingSafeCompareStrings(candidate, envCode);
  }
  if (claimedSuperCodeHash) {
    return verifySecret(candidate, claimedSuperCodeHash);
  }
  return false;
}

function signSessionToken(payload: Omit<RoleSessionPayload, 'exp'>): string {
  const fullPayload: RoleSessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 8,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', sessionSecret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): RoleSessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', sessionSecret)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as RoleSessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    if (parsed.role !== 'super_admin' && parsed.role !== 'admin') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function toStaffDocId(email: string): string {
  return `staff_${email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_')}`.slice(0, 128);
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser> {
  if (!idToken || typeof idToken !== 'string' || idToken.length > 8192) {
    throw new Error('Jeton Google manquant ou invalide.');
  }
  const url = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
    firebaseConfig.apiKey,
  )}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });
  if (!resp.ok) {
    throw new Error('Impossible de vérifier la session Google.');
  }
  const data = (await resp.json()) as {
    users?: Array<{
      localId?: string;
      email?: string;
      emailVerified?: boolean;
      displayName?: string;
    }>;
  };
  const user = data.users?.[0];
  if (!user || !user.localId || !user.email || !user.emailVerified) {
    throw new Error('Compte Google non vérifié.');
  }
  return {
    uid: user.localId,
    email: user.email,
    emailVerified: true,
    displayName: user.displayName || user.email.split('@')[0] || 'Utilisateur',
  };
}

function parseFirestoreUserDoc(docJson: {
  fields?: Record<string, { stringValue?: string }>;
}): StaffDocRecord | null {
  const f = docJson.fields;
  if (!f) return null;
  return {
    uid: f.uid?.stringValue || '',
    nom: f.nom?.stringValue || f.displayName?.stringValue || '',
    displayName: f.displayName?.stringValue || '',
    email: f.email?.stringValue || '',
    passwordHash: f.passwordHash?.stringValue || '',
    role: f.role?.stringValue || 'client',
  };
}

async function readUserDocViaFirestoreRest(
  docId: string,
  idToken: string,
): Promise<StaffDocRecord | null> {
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId,
  )}/databases/${encodeURIComponent(dbId)}/documents/users/${encodeURIComponent(docId)}`;
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (resp.status === 404 || resp.status === 403) {
    return null;
  }
  if (!resp.ok) {
    return null;
  }
  const json = (await resp.json()) as {
    fields?: Record<string, { stringValue?: string }>;
  };
  return parseFirestoreUserDoc(json);
}

async function listUserDocsViaFirestoreRest(idToken: string): Promise<StaffDocRecord[]> {
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId,
  )}/databases/${encodeURIComponent(dbId)}/documents:runQuery`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'users' }],
        limit: 50,
      },
    }),
  });
  if (!resp.ok) {
    return [];
  }
  const json = (await resp.json()) as Array<{
    document?: { fields?: Record<string, { stringValue?: string }> };
  }>;
  const results: StaffDocRecord[] = [];
  for (const entry of Array.isArray(json) ? json : []) {
    if (!entry.document) continue;
    const parsed = parseFirestoreUserDoc(entry.document);
    if (parsed) results.push(parsed);
  }
  return results;
}

interface AuthedRequest extends Request {
  adminSession?: RoleSessionPayload;
}

function requireAdminRole(requiredRole: AdminRole) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentification requise.' });
      return;
    }
    const token = header.slice('Bearer '.length).trim();
    const session = verifySessionToken(token);
    if (!session) {
      res.status(401).json({ error: 'Session expirée ou invalide.' });
      return;
    }
    if (requiredRole === 'super_admin' && session.role !== 'super_admin') {
      res.status(403).json({ error: 'Accès réservé au Super Admin.' });
      return;
    }
    req.adminSession = session;
    next();
  };
}

async function requireAdminUploadAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const session = verifySessionToken(header.slice('Bearer '.length).trim());
    if (session) {
      req.adminSession = session;
      next();
      return;
    }
  }

  const fbHeader = req.headers['x-firebase-id-token'];
  const fbToken = typeof fbHeader === 'string' ? fbHeader.trim() : '';
  if (fbToken) {
    try {
      const fbUser = await verifyFirebaseIdToken(fbToken);
      const isRoot = fbUser.email.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase();
      if (isRoot) {
        req.adminSession = {
          sub: fbUser.uid,
          role: 'super_admin',
          nom: fbUser.displayName,
          email: fbUser.email,
          exp: Date.now() + 3600000,
        };
        next();
        return;
      }
      const staffDoc = await readUserDocViaFirestoreRest(toStaffDocId(fbUser.email), fbToken);
      if (staffDoc && (staffDoc.role === 'super_admin' || staffDoc.role === 'admin')) {
        req.adminSession = {
          sub: fbUser.uid,
          role: staffDoc.role === 'super_admin' ? 'super_admin' : 'admin',
          nom: staffDoc.nom || fbUser.displayName,
          email: fbUser.email,
          exp: Date.now() + 3600000,
        };
        next();
        return;
      }
    } catch {
      // Fall through to 401
    }
  }

  res.status(401).json({ error: 'Session expirée ou invalide. Veuillez vous reconnecter.' });
}

function resolveWritableUploadsDir(): string {
  const preferred = process.env.VERCEL
    ? path.join(os.tmpdir(), 'maison-tallit-uploads')
    : path.resolve(process.cwd(), 'public', 'assets', 'uploads');
  try {
    fs.mkdirSync(preferred, { recursive: true });
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), 'maison-tallit-uploads');
    try {
      fs.mkdirSync(fallback, { recursive: true });
    } catch {
      // Ignore if tmpfs is unavailable; memory cache + Firestore still serve media
    }
    return fallback;
  }
}

const uploadsDir = resolveWritableUploadsDir();

function detectImageExtension(buf: Buffer): 'jpg' | 'png' | 'webp' | 'gif' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  const gifHeader = buf.subarray(0, 6).toString('ascii');
  if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') {
    return 'gif';
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

interface CachedMediaEntry {
  mimeType: string;
  buffer: Buffer;
}

const mediaMemoryCache = new Map<string, CachedMediaEntry>();
const ALLOWED_MEDIA_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

function setMediaCacheEntry(id: string, entry: CachedMediaEntry): void {
  if (mediaMemoryCache.size >= 120) {
    const oldestKey = mediaMemoryCache.keys().next().value;
    if (oldestKey) mediaMemoryCache.delete(oldestKey);
  }
  mediaMemoryCache.set(id, entry);
}

async function fetchMediaFromFirestoreRest(id: string): Promise<CachedMediaEntry | null> {
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId,
  )}/databases/${encodeURIComponent(dbId)}/documents/media/${encodeURIComponent(
    id,
  )}?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const resp = await fetch(url);
  if (!resp.ok) return null;
  const json = (await resp.json()) as {
    fields?: {
      mimeType?: { stringValue?: string };
      dataBase64?: { stringValue?: string };
    };
  };
  const mimeType = json.fields?.mimeType?.stringValue || '';
  const dataBase64 = json.fields?.dataBase64?.stringValue || '';
  if (!ALLOWED_MEDIA_MIME.has(mimeType) || !dataBase64) return null;
  const buffer = Buffer.from(dataBase64, 'base64');
  if (buffer.length < 16) return null;
  return { mimeType, buffer };
}

export async function createServerApp(options?: {
  serveFrontend?: boolean;
}): Promise<Express> {
  const app = express();
  const serveFrontend = options?.serveFrontend !== false;

  app.use(
    '/assets/uploads',
    express.static(uploadsDir, {
      maxAge: '365d',
      immutable: true,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    }),
  );
  app.use('/assets/uploads', (_req, res) => {
    res.status(404).end();
  });

  app.get('/api/media/:id', async (req, res) => {
    const rawId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!/^[a-zA-Z0-9_-]{3,64}$/.test(rawId)) {
      res.status(400).end();
      return;
    }

    const sendEntry = (entry: CachedMediaEntry) => {
      res.setHeader('Content-Type', entry.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(entry.buffer);
    };

    const memHit = mediaMemoryCache.get(rawId);
    if (memHit) {
      sendEntry(memHit);
      return;
    }

    const binPath = path.resolve(uploadsDir, `${rawId}.bin`);
    const metaPath = path.resolve(uploadsDir, `${rawId}.json`);
    if (
      binPath.startsWith(uploadsDir + path.sep) &&
      metaPath.startsWith(uploadsDir + path.sep) &&
      fs.existsSync(binPath) &&
      fs.existsSync(metaPath)
    ) {
      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as { mimeType?: string };
        const buf = await fs.promises.readFile(binPath);
        if (meta.mimeType && ALLOWED_MEDIA_MIME.has(meta.mimeType) && buf.length >= 16) {
          const entry = { mimeType: meta.mimeType, buffer: buf };
          setMediaCacheEntry(rawId, entry);
          sendEntry(entry);
          return;
        }
      } catch {
        // Fall through to Firestore lookup
      }
    }

    try {
      const firestoreEntry = await fetchMediaFromFirestoreRest(rawId);
      if (!firestoreEntry) {
        res.status(404).end();
        return;
      }
      setMediaCacheEntry(rawId, firestoreEntry);
      if (
        binPath.startsWith(uploadsDir + path.sep) &&
        metaPath.startsWith(uploadsDir + path.sep)
      ) {
        void fs.promises.writeFile(binPath, firestoreEntry.buffer).catch(() => {});
        void fs.promises
          .writeFile(metaPath, JSON.stringify({ mimeType: firestoreEntry.mimeType }))
          .catch(() => {});
      }
      sendEntry(firestoreEntry);
    } catch {
      res.status(502).end();
    }
  });

  app.post(
    '/api/media/cache',
    requireAdminUploadAuth,
    express.json({ limit: '1mb' }),
    async (req, res) => {
      try {
        const id = typeof req.body?.id === 'string' ? req.body.id.trim() : '';
        const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : '';
        const dataBase64 =
          typeof req.body?.dataBase64 === 'string'
            ? req.body.dataBase64.replace(/\s+/g, '')
            : '';
        if (
          !/^[a-zA-Z0-9_-]{3,64}$/.test(id) ||
          !ALLOWED_MEDIA_MIME.has(mimeType) ||
          !dataBase64 ||
          !/^[A-Za-z0-9+/=]+$/.test(dataBase64)
        ) {
          res.status(400).json({ error: 'Données média invalides.' });
          return;
        }
        const buffer = Buffer.from(dataBase64, 'base64');
        if (buffer.length < 16 || buffer.length > 500 * 1024) {
          res.status(400).json({ error: 'Taille média hors limite.' });
          return;
        }
        setMediaCacheEntry(id, { mimeType, buffer });
        const binPath = path.resolve(uploadsDir, `${id}.bin`);
        const metaPath = path.resolve(uploadsDir, `${id}.json`);
        if (
          binPath.startsWith(uploadsDir + path.sep) &&
          metaPath.startsWith(uploadsDir + path.sep)
        ) {
          void fs.promises.writeFile(binPath, buffer).catch(() => {});
          void fs.promises.writeFile(metaPath, JSON.stringify({ mimeType })).catch(() => {});
        }
        res.json({ ok: true, url: `/api/media/${id}` });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Erreur interne du cache média.',
        });
      }
    },
  );

  app.post(
    '/api/admin/upload-image',
    requireAdminUploadAuth,
    express.raw({ type: ['image/*', 'application/octet-stream'], limit: '8mb' }),
    express.json({ limit: '8mb' }),
    async (req, res) => {
      try {
        let buffer: Buffer;
        if (Buffer.isBuffer(req.body)) {
          buffer = req.body;
        } else {
          const rawDataUrl =
            typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';
          if (!rawDataUrl) {
            res.status(400).json({ error: 'Aucune image reçue.' });
            return;
          }

          let base64Body = rawDataUrl;
          if (rawDataUrl.startsWith('data:')) {
            const commaIdx = rawDataUrl.indexOf(',');
            const header = commaIdx > 0 ? rawDataUrl.slice(0, commaIdx) : '';
            const payload =
              commaIdx > 0 ? rawDataUrl.slice(commaIdx + 1).replace(/\s+/g, '') : '';
            if (
              !/^data:image\/(jpeg|jpg|png|webp|gif);base64$/i.test(header) ||
              !/^[A-Za-z0-9+/=]+$/.test(payload)
            ) {
              res.status(400).json({
                error:
                  'Format non pris en charge. Veuillez choisir un fichier JPG, PNG, WEBP ou GIF.',
              });
              return;
            }
            base64Body = payload;
          } else {
            base64Body = base64Body.replace(/\s+/g, '');
            if (!/^[A-Za-z0-9+/=]+$/.test(base64Body)) {
              res.status(400).json({ error: 'Données image invalides.' });
              return;
            }
          }
          buffer = Buffer.from(base64Body, 'base64');
        }

        const maxBytes = 6 * 1024 * 1024;
        if (buffer.length < 16 || buffer.length > maxBytes) {
          res.status(400).json({
            error: 'La taille de l’image doit être comprise entre 16 octets et 6 Mo.',
          });
          return;
        }

        const ext = detectImageExtension(buffer);
        if (!ext) {
          res.status(400).json({
            error: 'Fichier image non reconnu. Utilisez JPG, PNG, WEBP ou GIF.',
          });
          return;
        }

        const safeFileName = `tallit-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
        const targetPath = path.resolve(uploadsDir, safeFileName);
        if (!targetPath.startsWith(uploadsDir + path.sep)) {
          res.status(400).json({ error: 'Chemin de fichier invalide.' });
          return;
        }

        await fs.promises.writeFile(targetPath, buffer);
        res.json({ url: `/assets/uploads/${safeFileName}` });
      } catch {
        res.status(500).json({ error: 'Impossible d’enregistrer la photo sur le serveur.' });
      }
    },
  );

  app.use('/api', express.json({ limit: '64kb' }));

  app.get('/api/admin/status', (_req, res) => {
    try {
      const envConfigured = getConfiguredSuperCode().length > 0;
      res.json({
        envConfigured,
        needsBootstrap: !envConfigured && !claimedSuperCodeHash,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Erreur de statut serveur.',
      });
    }
  });

  app.post('/api/admin/bootstrap', async (req, res) => {
    try {
      if (getConfiguredSuperCode().length > 0 || claimedSuperCodeHash) {
        res.status(409).json({
          error: 'Le code spécial Super Admin est déjà configuré.',
        });
        return;
      }
      const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
      const firebaseIdToken =
        typeof req.body?.firebaseIdToken === 'string' ? req.body.firebaseIdToken.trim() : '';

      if (code.length < 4 || code.length > 64) {
        res.status(400).json({
          error: 'Le code spécial doit contenir entre 4 et 64 caractères.',
        });
        return;
      }

      const fbUser = await verifyFirebaseIdToken(firebaseIdToken);
      const isRoot = fbUser.email.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase();
      let isFirestoreSuper = isRoot;
      if (!isFirestoreSuper) {
        const staffDoc = await readUserDocViaFirestoreRest(
          toStaffDocId(fbUser.email),
          firebaseIdToken,
        );
        isFirestoreSuper = staffDoc?.role === 'super_admin';
      }
      if (!isFirestoreSuper) {
        res.status(403).json({
          error: 'Seul le compte Super Admin peut initialiser ce code.',
        });
        return;
      }

      claimedSuperCodeHash = hashSecret(code);
      savePersistedAdminState();
      const token = signSessionToken({
        sub: fbUser.uid,
        role: 'super_admin',
        nom: fbUser.displayName,
        email: fbUser.email,
      });

      res.json({
        token,
        role: 'super_admin',
        user: {
          nom: fbUser.displayName,
          email: fbUser.email,
          role: 'super_admin',
        },
      });
    } catch (error) {
      res.status(401).json({
        error: error instanceof Error ? error.message : 'Erreur d’initialisation.',
      });
    }
  });

  app.post('/api/admin/login', async (req, res) => {
    try {
      const mode =
        req.body?.mode ||
        (typeof req.body?.code === 'string' && !req.body?.email ? 'super_admin' : undefined);
      const firebaseIdToken =
        typeof req.body?.firebaseIdToken === 'string' ? req.body.firebaseIdToken.trim() : '';

      const fbUser = await verifyFirebaseIdToken(firebaseIdToken);
      const isRoot = fbUser.email.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase();

      if (mode === 'super_admin') {
        const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
        if (!code || code.length > 128) {
          res.status(400).json({ error: 'Veuillez saisir le code spécial Super Admin.' });
          return;
        }
        if (getConfiguredSuperCode().length === 0 && !claimedSuperCodeHash) {
          res.status(409).json({
            error: 'Aucun code Super Admin initialisé.',
            needsBootstrap: true,
          });
          return;
        }

        let isSuperAllowed = isRoot;
        let superName = fbUser.displayName;
        if (!isSuperAllowed) {
          const staffDoc = await readUserDocViaFirestoreRest(
            toStaffDocId(fbUser.email),
            firebaseIdToken,
          );
          if (staffDoc?.role === 'super_admin') {
            isSuperAllowed = true;
            superName = staffDoc.nom || superName;
          }
        }
        if (!isSuperAllowed) {
          res.status(403).json({ error: 'Compte non autorisé en tant que Super Admin.' });
          return;
        }

        if (!verifySuperCode(code)) {
          res.status(401).json({ error: 'Code spécial Super Admin incorrect.' });
          return;
        }

        const token = signSessionToken({
          sub: fbUser.uid,
          role: 'super_admin',
          nom: superName,
          email: fbUser.email,
        });
        res.json({
          token,
          role: 'super_admin',
          user: { nom: superName, email: fbUser.email, role: 'super_admin' },
        });
        return;
      }

      if (mode === 'admin') {
        const emailInput =
          typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const passwordInput =
          typeof req.body?.password === 'string'
            ? req.body.password
            : typeof req.body?.code === 'string'
              ? req.body.code
              : '';

        if (!passwordInput || passwordInput.length > 128) {
          res.status(400).json({ error: 'Veuillez saisir le code ou mot de passe Admin.' });
          return;
        }

        let matchedStaff: StaffDocRecord | null = null;
        if (emailInput) {
          const docRec = await readUserDocViaFirestoreRest(
            toStaffDocId(emailInput),
            firebaseIdToken,
          );
          if (
            docRec &&
            (docRec.role === 'admin' || docRec.role === 'super_admin') &&
            docRec.passwordHash &&
            verifySecret(passwordInput, docRec.passwordHash)
          ) {
            matchedStaff = docRec;
          }
        } else {
          // Check caller's own staff record first, then Super Admin lookup if testing in same browser
          const selfRec = await readUserDocViaFirestoreRest(
            toStaffDocId(fbUser.email),
            firebaseIdToken,
          );
          if (
            selfRec &&
            (selfRec.role === 'admin' || selfRec.role === 'super_admin') &&
            selfRec.passwordHash &&
            verifySecret(passwordInput, selfRec.passwordHash)
          ) {
            matchedStaff = selfRec;
          } else if (isRoot) {
            const allUsers = await listUserDocsViaFirestoreRest(firebaseIdToken);
            matchedStaff =
              allUsers.find(
                (u) =>
                  (u.role === 'admin' || u.role === 'super_admin') &&
                  Boolean(u.passwordHash) &&
                  verifySecret(passwordInput, u.passwordHash),
              ) || null;
          }
        }

        if (!matchedStaff) {
          res.status(401).json({
            error: 'Identifiants Admin invalides ou compte introuvable dans la base.',
          });
          return;
        }

        const effectiveRole: AdminRole =
          matchedStaff.role === 'super_admin' ? 'super_admin' : 'admin';
        const token = signSessionToken({
          sub: matchedStaff.uid || fbUser.uid,
          role: effectiveRole,
          nom: matchedStaff.nom || matchedStaff.displayName || 'Admin',
          email: matchedStaff.email,
        });

        res.json({
          token,
          role: effectiveRole,
          user: {
            nom: matchedStaff.nom || matchedStaff.displayName || 'Admin',
            email: matchedStaff.email,
            role: effectiveRole,
          },
        });
        return;
      }

      res.status(400).json({ error: 'Mode de connexion non reconnu.' });
    } catch (error) {
      res.status(401).json({
        error: error instanceof Error ? error.message : 'Échec de connexion.',
      });
    }
  });

  app.post('/api/admin/hash-password', requireAdminRole('super_admin'), (req, res) => {
    try {
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (password.length < 4 || password.length > 128) {
        res.status(400).json({
          error: 'Le mot de passe doit contenir entre 4 et 128 caractères.',
        });
        return;
      }
      res.json({ passwordHash: hashSecret(password) });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Erreur lors du chiffrement.',
      });
    }
  });

  app.post('/api/admin/session/verify', (req, res) => {
    try {
      const header = req.headers.authorization;
      if (!header || !header.startsWith('Bearer ')) {
        res.status(401).json({ valid: false, error: 'Jeton manquant.' });
        return;
      }
      const session = verifySessionToken(header.slice('Bearer '.length).trim());
      if (!session) {
        res.status(401).json({ valid: false, error: 'Session expirée ou invalide.' });
        return;
      }
      res.json({
        valid: true,
        role: session.role,
        user: { nom: session.nom, email: session.email, role: session.role },
      });
    } catch (err) {
      res.status(500).json({
        valid: false,
        error: err instanceof Error ? err.message : 'Erreur de vérification de session.',
      });
    }
  });

  // Never let unmatched /api/* requests fall through to HTML SPA fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Route API introuvable.' });
  });

  // Never let Express middleware/parser errors on /api/* return HTML
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      typeof (err as { status?: number })?.status === 'number'
        ? (err as { status: number }).status
        : 500;
    const message =
      err instanceof SyntaxError
        ? 'Requête JSON invalide.'
        : err instanceof Error && err.message
          ? err.message
          : 'Erreur interne de l’API.';
    if (!res.headersSent) {
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
    }
  });

  if (serveFrontend) {
    if (process.env.NODE_ENV !== 'production') {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distDir = path.resolve(process.cwd(), 'dist');
      app.use(express.static(distDir));
      app.use('/assets', (_req, res) => {
        res.status(404).end();
      });
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  return app;
}

if (!process.env.VERCEL) {
  void createServerApp({ serveFrontend: true }).then((app) => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Maison TALLIT server listening on http://0.0.0.0:${PORT}`);
    });
  });
}
