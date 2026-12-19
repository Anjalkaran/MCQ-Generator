import * as admin from 'firebase-admin';

let isInitialized = false;

/**
 * Ensures the Firebase Admin SDK is initialized exactly once.
 * In staging emulator mode, strictly binds to `demo-anjalkaran-staging`
 * and never loads production service account credentials.
 */
export function initializeFirebaseAdmin() {
  if (isInitialized || admin.apps.length > 0) {
    isInitialized = true;
    return admin;
  }

  const useEmulator =
    process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true' ||
    Boolean(process.env.FIRESTORE_EMULATOR_HOST);

  if (useEmulator) {
    if (!process.env.FIRESTORE_EMULATOR_HOST) {
      process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
    }
    if (!process.env.FIREBASE_AUTH_EMULATOR_HOST) {
      process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
    }
    admin.initializeApp({
      projectId: 'demo-anjalkaran-staging',
      storageBucket: 'demo-anjalkaran-staging.appspot.com',
    });
    isInitialized = true;
    return admin;
  }

  const isCloudStaging = process.env.NEXT_PUBLIC_APP_ENV === 'staging';

  if (isCloudStaging) {
    const stagingProjectId =
      process.env.FIREBASE_PROJECT_ID ||
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
      process.env.GOOGLE_CLOUD_PROJECT ||
      'anjalkaran-staging';
    if (stagingProjectId === 'quizwiz-be479') {
      throw new Error('ISOLATION_GUARD: Staging environment cannot initialize production Firebase Admin project.');
    }
    admin.initializeApp({
      credential: admin.credential.applicationDefault(),
      projectId: stagingProjectId,
      storageBucket:
        process.env.FIREBASE_STORAGE_BUCKET ||
        process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
        `${stagingProjectId}.firebasestorage.app`,
    });
    isInitialized = true;
    return admin;
  }

  try {
    let serviceAccount: any = null;

    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      try {
        serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
      } catch {
        // Ignore parse error
      }
    } else if (
      process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_PRIVATE_KEY &&
      process.env.FIREBASE_CLIENT_EMAIL
    ) {
      serviceAccount = {
        projectId: process.env.FIREBASE_PROJECT_ID,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      };
    }

    if (!serviceAccount) {
      try {
        const fs = require('fs');
        const path = require('path');
        const paths = [
          path.join(process.cwd(), 'src', 'lib', 'serviceAccountKey.json'),
          path.join(process.cwd(), 'serviceAccountKey.json'),
          './serviceAccountKey.json',
        ];
        for (const p of paths) {
          if (fs.existsSync(p)) {
            serviceAccount = JSON.parse(fs.readFileSync(p, 'utf8'));
            break;
          }
        }
      } catch {
        // Fallback to applicationDefault
      }
    }

    if (serviceAccount && (serviceAccount.projectId || serviceAccount.project_id)) {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET || 'quizwiz-be479.appspot.com',
      });
    } else {
      admin.initializeApp({
        credential: admin.credential.applicationDefault(),
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET || 'quizwiz-be479.appspot.com',
      });
    }
  } catch (e) {
    console.error('Firebase Admin initialization failed:', e);
  }

  isInitialized = true;
  return admin;
}

const initializedAdmin = initializeFirebaseAdmin();
export { initializedAdmin as admin };

export const getFirebaseDb = () => initializeFirebaseAdmin().firestore();
export const getFirebaseStorage = () => initializeFirebaseAdmin().storage();
export const getFirebaseAuth = () => initializeFirebaseAdmin().auth();
