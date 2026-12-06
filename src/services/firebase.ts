import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type Auth,
  type User,
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;

if (isFirebaseConfigured) {
  app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
}

export interface AuthUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}

export function subscribeToAuth(cb: (user: AuthUser | null) => void): () => void {
  if (!auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (fbUser: User | null) => {
    if (!fbUser) {
      cb(null);
    } else {
      cb({
        uid: fbUser.uid,
        displayName: fbUser.displayName || 'Rental User',
        email: fbUser.email || '',
        photoURL: fbUser.photoURL || undefined,
      });
    }
  });
}

export async function signInWithGoogle(): Promise<AuthUser> {
  if (!auth) {
    throw new Error('Firebase Web Auth not configured');
  }
  const provider = new GoogleAuthProvider();
  const res = await signInWithPopup(auth, provider);
  return {
    uid: res.user.uid,
    displayName: res.user.displayName || 'Rental User',
    email: res.user.email || '',
    photoURL: res.user.photoURL || undefined,
  };
}

export async function logoutUser(): Promise<void> {
  if (auth) {
    await signOut(auth);
  }
}
