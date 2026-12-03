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
  isDemo: boolean;
}

const DEMO_USER_KEY = 'rently_demo_auth_user';

export function subscribeToAuth(cb: (user: AuthUser | null) => void): () => void {
  if (auth) {
    return onAuthStateChanged(auth, (fbUser: User | null) => {
      if (!fbUser) {
        cb(null);
      } else {
        cb({
          uid: fbUser.uid,
          displayName: fbUser.displayName || 'Rently User',
          email: fbUser.email || '',
          photoURL: fbUser.photoURL || undefined,
          isDemo: false,
        });
      }
    });
  }

  // Demo mode check
  try {
    const raw = localStorage.getItem(DEMO_USER_KEY);
    cb(raw ? (JSON.parse(raw) as AuthUser) : null);
  } catch {
    cb(null);
  }
  return () => {};
}

export async function signInWithGoogle(demoEmail?: string): Promise<AuthUser> {
  if (auth) {
    const provider = new GoogleAuthProvider();
    const res = await signInWithPopup(auth, provider);
    return {
      uid: res.user.uid,
      displayName: res.user.displayName || 'Rently User',
      email: res.user.email || '',
      photoURL: res.user.photoURL || undefined,
      isDemo: false,
    };
  }

  // Demo Google Sign-In
  const cleanEmail = (demoEmail || 'rahul.sharma@gmail.com').trim();
  const namePart = cleanEmail.split('@')[0].replace(/[._]/g, ' ');
  const displayName = namePart
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');

  const demoUser: AuthUser = {
    uid: 'demo-' + btoa(cleanEmail).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12),
    displayName: displayName || 'Rently User',
    email: cleanEmail,
    isDemo: true,
  };
  localStorage.setItem(DEMO_USER_KEY, JSON.stringify(demoUser));
  return demoUser;
}

export async function logoutUser(): Promise<void> {
  if (auth) {
    await signOut(auth);
  }
  localStorage.removeItem(DEMO_USER_KEY);
}
