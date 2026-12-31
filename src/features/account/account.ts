import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { FIREBASE_AVAILABLE } from './firebase-config';
export type AccountUser = Pick<User, 'uid' | 'displayName' | 'email'>;
type AuthModule = typeof import('./firebase-auth');
export function authMessage(error: unknown) {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Inicio de sesión cancelado.';
    case 'auth/popup-blocked':
      return 'El navegador ha bloqueado la ventana de Google. Permite ventanas emergentes o abre la aplicación en Safari/Chrome y vuelve a intentarlo.';
    case 'auth/unauthorized-domain':
      return 'Este dominio no está autorizado en Firebase Authentication.';
    case 'auth/network-request-failed':
      return 'No se pudo conectar con Google. Comprueba tu conexión e inténtalo de nuevo.';
    case 'auth/operation-not-allowed':
      return 'El acceso con Google no está activado en Firebase.';
    case 'auth/web-storage-unsupported':
      return 'Este navegador no permite guardar la sesión. Prueba fuera del modo privado.';
    case 'auth/requires-recent-login':
      return 'Por seguridad, vuelve a identificarte con Google.';
    default:
      return 'No se pudo completar la operación de cuenta. Inténtalo de nuevo.';
  }
}
export function useAccount() {
  const [user, setUser] = useState<AccountUser | null>(null),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0);
  const sdk = useRef<AuthModule | null>(null),
    working = useRef(false);
  useEffect(() => {
    let active = true;
    let stop: (() => void) | undefined;
    if (!FIREBASE_AVAILABLE) {
      setReady(true);
      return;
    }
    setReady(false);
    setError('');
    void import('./firebase-auth')
      .then((module) => {
        if (!active) return;
        sdk.current = module;
        stop = module.watchAuth(
          (u) => {
            if (active) {
              setUser(u ? { uid: u.uid, email: u.email, displayName: u.displayName } : null);
              setReady(true);
            }
          },
          (err) => {
            if (active) {
              setReady(true);
              setError(authMessage(err));
              sdk.current = null;
            }
          }
        );
      })
      .catch(() => {
        if (active) {
          setReady(true);
          sdk.current = null;
          setError(
            'No se pudo cargar el acceso a la cuenta. Puedes seguir utilizando la aplicación sin iniciar sesión.'
          );
        }
      });
    return () => {
      active = false;
      stop?.();
    };
  }, [attempt]);
  const run = useCallback(async (operation: (module: AuthModule) => Promise<unknown>) => {
    if (!FIREBASE_AVAILABLE || working.current) return false;
    const module = sdk.current;
    if (!module) {
      setAttempt((x) => x + 1);
      return false;
    }
    working.current = true;
    setBusy(true);
    setError('');
    try {
      await operation(module);
      return true;
    } catch (e) {
      setError(authMessage(e));
      return false;
    } finally {
      working.current = false;
      setBusy(false);
    }
  }, []);
  const signIn = () => run((module) => module.googleSignIn());
  const signOut = () => run((module) => module.googleSignOut());
  const deleteAccount = (beforeDelete: (uid: string) => Promise<void>) =>
    run(async (module) => {
      const current = module.auth.currentUser;
      if (!current) throw Error('Sesión no disponible');
      // Reauthenticate first; don't erase data and then discover a stale session.
      await module.reauthenticate(current);
      if (module.auth.currentUser?.uid !== current.uid) throw Error('La cuenta ha cambiado');
      await beforeDelete(current.uid);
      await module.removeAuthUser(current);
    });
  return {
    user,
    ready,
    busy,
    error,
    available: FIREBASE_AVAILABLE,
    signIn,
    signOut,
    deleteAccount,
    retry: () => setAttempt((x) => x + 1),
  };
}
export type Account = ReturnType<typeof useAccount>;
