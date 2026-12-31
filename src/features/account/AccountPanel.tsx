import { useState } from 'react';
import {
  Cloud,
  CloudOff,
  LoaderCircle,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Trash2,
} from 'lucide-react';
import type { Account } from './account';
import type { CloudSync } from './cloud-sync';
import './AccountPanel.css';
function GoogleMark() {
  return (
    <svg aria-hidden="true" width="19" height="19" viewBox="0 0 48 48">
      <path
        fill="#4285F4"
        d="M43.6 24.5c0-1.4-.1-2.7-.4-4H24v7.6h11a9.5 9.5 0 0 1-4.1 6.2v5h6.6c3.9-3.6 6.1-8.8 6.1-14.8z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5a12.3 12.3 0 0 1-18.2-6.5H5.9v5.1A20 20 0 0 0 24 44z"
      />
      <path fill="#FBBC05" d="M12.7 27.7a12 12 0 0 1 0-7.4v-5.1H5.9a20 20 0 0 0 0 17.6l6.8-5.1z" />
      <path
        fill="#EA4335"
        d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.9 15.2l6.8 5.1A12 12 0 0 1 24 12z"
      />
    </svg>
  );
}
export function AccountPanel({
  account,
  sync,
  hasGuest,
  onImport,
  onDelete,
}: {
  account: Account;
  sync: CloudSync;
  hasGuest: boolean;
  onImport: () => void;
  onDelete: () => void;
}) {
  const [consent, setConsent] = useState(false);
  const locked = account.busy || sync.syncing;
  return (
    <section className="account-panel" aria-label="Cuenta y sincronización">
      <div className="account-heading">
        <span className="account-symbol">
          <UserRound size={22} />
        </span>
        <div>
          <h3>{account.user ? account.user.displayName || 'Tu cuenta' : 'Modo invitado'}</h3>
          <p>
            {account.user
              ? account.user.email || 'Sesión de Google iniciada'
              : 'Puedes consultar alimentos sin registrarte.'}
          </p>
        </div>
      </div>
      {!account.user ? (
        <>
          {account.available ? (
            <>
              <button
                type="button"
                className="secondary google-button full"
                disabled={!account.ready || account.busy || !sync.online}
                onClick={() => void account.signIn()}
              >
                {account.busy || !account.ready ? (
                  <LoaderCircle className="spin" size={19} />
                ) : (
                  <GoogleMark />
                )}
                {account.busy
                  ? 'Conectando…'
                  : !account.ready
                    ? 'Preparando acceso…'
                    : 'Iniciar sesión con Google'}
              </button>
              {!sync.online && (
                <p className="small">
                  Necesitas conexión para iniciar sesión. La guía sigue disponible.
                </p>
              )}
            </>
          ) : (
            <p className="small">
              Las cuentas no están configuradas en esta versión. Puedes seguir utilizando la
              aplicación como invitado.
            </p>
          )}
        </>
      ) : (
        <>
          {hasGuest && (
            <div className="account-import">
              <p className="small">
                Hay preferencias o consultas guardadas en el modo invitado de este dispositivo.
              </p>
              <button type="button" className="secondary full" onClick={onImport} disabled={locked}>
                Importar datos de invitado
              </button>
            </div>
          )}
          <div className="sync-section">
            <div className="sync-heading">
              {sync.enabled ? <Cloud size={21} /> : <CloudOff size={21} />}
              <div>
                <strong>Sincronización</strong>
                <small role="status">
                  {!sync.available
                    ? 'Pendiente de configurar Firestore'
                    : sync.syncing
                      ? 'Sincronizando…'
                      : !sync.online && sync.enabled
                        ? 'Sin conexión · cambios locales'
                        : sync.enabled && sync.dirty
                          ? 'Cambios pendientes'
                          : sync.enabled && sync.lastSync
                            ? 'Sincronizada · ' +
                              new Date(sync.lastSync).toLocaleString('es-ES', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })
                            : sync.enabled
                              ? 'Activada'
                              : 'Solo en este dispositivo'}
                </small>
              </div>
            </div>
            {sync.available && !sync.enabled && (
              <>
                <label className="sync-consent">
                  <input
                    type="checkbox"
                    checked={consent}
                    disabled={locked}
                    onChange={(e) => setConsent(e.target.checked)}
                  />
                  <span>
                    Quiero sincronizar mis preferencias (incluidas las condiciones de salud y el
                    embarazo), favoritos e historial con mi cuenta de Google. Se guardarán en
                    Firebase.
                  </span>
                </label>
                <button
                  type="button"
                  className="primary full"
                  disabled={!consent || locked || !sync.online}
                  onClick={() => {
                    sync.enable();
                    setConsent(false);
                  }}
                >
                  Activar sincronización
                </button>
              </>
            )}
            {sync.available && sync.enabled && (
              <>
                <p className="small">
                  Los cambios se guardan en la nube y se recuperan al entrar desde otro dispositivo.
                  Las fotos y los archivos originales no se suben.
                </p>
                <div className="account-buttons">
                  <button
                    type="button"
                    className="secondary"
                    disabled={locked || !sync.online}
                    onClick={() => void sync.synchronize(true)}
                  >
                    <RefreshCw size={17} className={sync.syncing ? 'spin' : ''} />
                    Sincronizar ahora
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    disabled={locked}
                    onClick={() => sync.disable()}
                  >
                    Desactivar
                  </button>
                </div>
                <p className="small">Desactivar no elimina la copia existente en Firebase.</p>
              </>
            )}
            {sync.error && (
              <p className="account-error" role="alert">
                {sync.error}
              </p>
            )}
          </div>
          <div className="account-buttons">
            <button
              type="button"
              className="secondary"
              disabled={locked}
              onClick={() => void account.signOut()}
            >
              <LogOut size={17} />
              Cerrar sesión
            </button>
            <button
              type="button"
              className="text-button danger"
              disabled={locked || !sync.online}
              onClick={onDelete}
            >
              <Trash2 size={17} />
              Eliminar cuenta
            </button>
          </div>
        </>
      )}
      {account.error && (
        <p className="account-error" role="alert">
          {account.error}
        </p>
      )}
      <p className="account-note">
        <ShieldCheck size={16} />
        La cuenta es opcional; no enviamos tu perfil a Open Food Facts.
      </p>
    </section>
  );
}
