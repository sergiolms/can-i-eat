import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  initializeAuth,
  getAuth,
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
import { isInstalledApp } from './auth-environment';
export const firebaseApp = getApps().length
  ? getApp()
  : initializeApp(
      USE_FIREBASE_EMULATOR
        ? { apiKey: 'demo-api-key', authDomain: 'localhost', projectId: 'demo-can-i-eat' }
        : firebaseConfig
    );
// Match the working Workout Tracker flow in installed apps: initialize the
// official popup resolver before the user taps. Safari can lose the activation
// if the cross-origin auth iframe is first initialized during that tap.
// Normal browser guests keep the deferred resolver. No Firestore is loaded here.
const warmPopup = !USE_FIREBASE_EMULATOR && isInstalledApp();
export const auth = warmPopup ? getAuth(firebaseApp) : initializeAuth(firebaseApp, {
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
  const google = provider();
  // No await, import or persistence change before invoking the popup.
  return warmPopup ? signInWithPopup(auth, google) : signInWithPopup(auth, google, browserPopupRedirectResolver);
}
export function googleSignOut() {
  return signOut(auth);
}
export function reauthenticate(user: User) {
  const google = provider();
  return warmPopup ? reauthenticateWithPopup(user, google) : reauthenticateWithPopup(user, google, browserPopupRedirectResolver);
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
