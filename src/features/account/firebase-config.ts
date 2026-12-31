// These web SDK identifiers are injected by Vite at build time; they are public in the bundle.
// Authorization is enforced by Firebase rules, not by hiding the web SDK configuration.
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '',
};
export const USE_FIREBASE_EMULATOR =
  import.meta.env.VITE_FIREBASE_EMULATOR === '1' &&
  typeof location !== 'undefined' &&
  ['localhost', '127.0.0.1'].includes(location.hostname);
export const FIREBASE_AVAILABLE =
  USE_FIREBASE_EMULATOR || Object.values(firebaseConfig).every(Boolean);
// Production rules have been published by the project owner. No Analytics is initialized.
export const CLOUD_SYNC_AVAILABLE = FIREBASE_AVAILABLE;
