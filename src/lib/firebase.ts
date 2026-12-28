import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth, GoogleAuthProvider } from 'firebase/auth';
import {
  getFirestore,
  connectFirestoreEmulator,
  type Firestore,
  initializeFirestore,
} from 'firebase/firestore';
import { getStorage, connectStorageEmulator, type FirebaseStorage } from 'firebase/storage';

const USE_EMULATOR = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true';

const firebaseConfig = USE_EMULATOR
  ? {
      apiKey: 'demo-staging-api-key',
      authDomain: 'localhost',
      projectId: 'demo-anjalkaran-staging',
      storageBucket: 'demo-anjalkaran-staging.appspot.com',
      messagingSenderId: '000000000000',
      appId: '1:000000000000:web:stagingdemo',
    }
  : {
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyCgHVZAjOL5p2i_CJNY4MOvj6h8RjSg-Bc',
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'anjalkaran.in',
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'quizwiz-be479',
      storageBucket:
        process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'quizwiz-be479.firebasestorage.app',
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '750766638065',
      appId:
        process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||
        '1:750766638065:web:f3bdcc38ca89a7e9e53a50',
    };

if (process.env.NEXT_PUBLIC_APP_ENV === 'staging' && firebaseConfig.projectId === 'quizwiz-be479') {
  throw new Error('ISOLATION_GUARD: Staging build cannot bind to production Firebase project.');
}

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;
let emulatorsConnected = false;
const googleProvider = new GoogleAuthProvider();

function initializeFirebase() {
  if (getApps().length > 0) {
    app = getApp();
    auth = getAuth(app);
    db = getFirestore(app);
    storage = getStorage(app);
  } else {
    try {
      app = initializeApp(firebaseConfig);
      auth = getAuth(app);
      // Do NOT force long-polling against local Firestore emulator (prevents 10s offline stalls).
      db = USE_EMULATOR
        ? getFirestore(app)
        : initializeFirestore(app, {
            experimentalForceLongPolling: true,
            experimentalAutoDetectLongPolling: false,
          });
      storage = getStorage(app);
    } catch (e) {
      console.error('Error initializing Firebase', e);
    }
  }

  if (USE_EMULATOR && !emulatorsConnected && auth && db && storage) {
    try {
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      connectFirestoreEmulator(db, '127.0.0.1', 8080);
      connectStorageEmulator(storage, '127.0.0.1', 9199);
      emulatorsConnected = true;
    } catch {
      emulatorsConnected = true;
    }
  }
}

function getFirebaseAuth(): Auth | null {
  if (!auth) initializeFirebase();
  return auth;
}

function getFirebaseDb(): Firestore | null {
  if (!db) initializeFirebase();
  return db;
}

function getFirebaseStorage(): FirebaseStorage | null {
  if (!storage) initializeFirebase();
  return storage;
}

export { getFirebaseAuth, getFirebaseDb, getFirebaseStorage, googleProvider, USE_EMULATOR };
