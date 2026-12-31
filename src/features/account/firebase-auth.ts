import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithCredential,
  signOut,
  deleteUser,
  reauthenticateWithPopup,
  type User,
} from 'firebase/auth';
import { firebaseConfig, USE_FIREBASE_EMULATOR } from './firebase-config';
export const firebaseApp = getApps().length
  ? getApp()
  : initializeApp(
      USE_FIREBASE_EMULATOR
        ? { apiKey: 'demo-api-key', authDomain: 'localhost', projectId: 'demo-can-i-eat' }
        : firebaseConfig
    );
// Restore persisted sessions without preloading the cross-origin Google Auth
// iframe on mobile. Only explicit login/reauthentication needs the resolver.
export const auth = initializeAuth(firebaseApp, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
});
if (USE_FIREBASE_EMULATOR)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
const provider = () => {
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  return p;
};
export function watchAuth(callback: (user: User | null) => void, onError: (error: Error) => void) {
  return onAuthStateChanged(auth, callback, onError);
}
export function googleSignIn() {
  return signInWithPopup(auth, provider(), browserPopupRedirectResolver);
}
export function googleSignOut() {
  return signOut(auth);
}
export function reauthenticate(user: User) {
  return reauthenticateWithPopup(user, provider(), browserPopupRedirectResolver);
}
export function removeAuthUser(user: User) {
  return deleteUser(user);
}

// Only compiled into the opt-in localhost emulator build. Google’s real gapi
// script is not required for deterministic CI sign-in with fictitious accounts.
if (import.meta.env.VITE_FIREBASE_EMULATOR === '1' && USE_FIREBASE_EMULATOR) {
  Object.defineProperty(globalThis, '__cieEmulatorSignIn', {
    value: (id: string) =>
      signInWithCredential(
        auth,
        GoogleAuthProvider.credential(
          JSON.stringify({
            sub: id,
            email: id + '@example.test',
            email_verified: true,
            name: 'Cuenta ' + id,
          })
        )
      ),
    configurable: true,
  });
}
