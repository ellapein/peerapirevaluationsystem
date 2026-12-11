import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, getAuth, GoogleAuthProvider, setPersistence } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
const cleanEnv = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const env = import.meta.env;
const envApiKey = cleanEnv(env.VITE_FIREBASE_API_KEY);
const envProjectId = cleanEnv(env.VITE_FIREBASE_PROJECT_ID);
const envAppId = cleanEnv(env.VITE_FIREBASE_APP_ID);

/** True only when the three required values exist and look like real values (not "NAME=value" typos). */
const envConfigured = Boolean(
  envApiKey && !envApiKey.includes('=') && envProjectId && !envProjectId.includes(':') && envAppId,
);

// The app is configured ONLY through the VITE_FIREBASE_* variables in .env (local) or Vercel (online).
const activeConfig = envConfigured
  ? {
      apiKey: envApiKey,
      authDomain: cleanEnv(env.VITE_FIREBASE_AUTH_DOMAIN) || undefined,
      projectId: envProjectId,
      storageBucket: cleanEnv(env.VITE_FIREBASE_STORAGE_BUCKET) || undefined,
      messagingSenderId: cleanEnv(env.VITE_FIREBASE_MESSAGING_SENDER_ID) || undefined,
      appId: envAppId,
    }
  : { apiKey: 'unset', projectId: 'unset', appId: 'unset' };

// Optional: only when the Firestore database is NOT "(default)". Must be a database id, never a URL.
const rawDatabaseId = cleanEnv(env.VITE_FIREBASE_DATABASE_ID);
const databaseId = rawDatabaseId && !rawDatabaseId.includes('/') && !rawDatabaseId.includes('=') ? rawDatabaseId : undefined;

export const firebaseAppConfig = activeConfig;
export const firestoreDatabaseId = databaseId;

/** True when valid Firebase credentials are supplied via the .env file (VITE_FIREBASE_*). */
export const firebaseConfigured = envConfigured;

const app = initializeApp(activeConfig);
export const auth = getAuth(app);
auth.useDeviceLanguage();

if (firebaseConfigured && typeof window !== 'undefined') {
  void setPersistence(auth, browserLocalPersistence).catch(() => undefined);
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function getAuthEnvironmentInfo() {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  let isEmbeddedFrame = false;
  if (typeof window !== 'undefined') {
    try {
      isEmbeddedFrame = window.self !== window.top;
    } catch {
      isEmbeddedFrame = true;
    }
  }
  return {
    configured: firebaseConfigured,
    projectId: activeConfig.projectId,
    authDomain: activeConfig.authDomain ?? '',
    origin,
    hostname,
    isEmbeddedFrame,
  };
}

export const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection() {
  if (!firebaseConfigured) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
