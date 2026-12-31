import { useId } from 'react';
import { ExternalLink } from 'lucide-react';
import { SOURCES, type Profile } from '../shared/domain';
import { Modal } from '../shared/ui';
import { AccountPanel, type Account, type PrivateData } from '../features/account';
import { ProfileForm } from '../features/profile';
export type Dialog = 'profile' | 'sources' | 'privacy' | 'install' | null;
export function AppDialogs({
  dialog,
  setDialog,
  account,
  data,
  onSave,
  onReset,
  onDelete,
}: {
  dialog: Dialog;
  setDialog: (dialog: Dialog) => void;
  account: Account;
  data: PrivateData;
  onSave: (p: Profile) => void;
  onReset: () => void;
  onDelete: () => void;
}) {
  const { profile, sync, hasGuest } = data;
  const profileFormId = useId();
  return (
    <>
      {' '}
      {dialog === 'profile' && (
        <Modal
          key={dialog}
          title="Tu perfil"
          onClose={() => setDialog(null)}
          footer={
            <button type="submit" form={profileFormId} className="primary full">
              Guardar preferencias
            </button>
          }
        >
          <AccountPanel
            account={account}
            sync={sync}
            hasGuest={hasGuest}
            onImport={data.moveGuest}
            onDelete={onDelete}
          />
          <ProfileForm
            formId={profileFormId}
            profile={profile}
            onSave={onSave}
            onReset={onReset}
            syncEnabled={sync.enabled}
          />
        </Modal>
      )}
      {dialog === 'sources' && (
        <Modal key={dialog} title="Fuentes y criterios" onClose={() => setDialog(null)}>
          <p>
            El motor aplica reglas explícitas inspiradas en guías oficiales, no realiza diagnósticos
            ni certifica que un alimento sea seguro. La base no ha sido validada clínicamente.
          </p>
          <div className="source-list">
            {Object.values(SOURCES).map((s) => (
              <a key={s.title} href={s.url} target="_blank" rel="noreferrer">
                <div>
                  <strong>{s.title}</strong>
                  <small>{s.description}</small>
                </div>
                <ExternalLink size={19} />
              </a>
            ))}
          </div>
        </Modal>
      )}
      {dialog === 'privacy' && (
        <Modal key={dialog} title="Privacidad" onClose={() => setDialog(null)}>
          <p>
            Can I Eat? no requiere cuenta. Como invitado o con sincronización desactivada, tus
            preferencias, historial y favoritos se guardan en este navegador. Si inicias sesión, los
            datos quedan separados por cuenta. Las cartas se leen en tu dispositivo.
          </p>
          <p>
            Las consultas de producto y códigos se envían a Open Food Facts. Las imágenes de
            productos se descargan desde Open Food Facts. El OCR se descarga desde este mismo sitio.
            No enviamos tu perfil o archivos a dichos servicios.
          </p>
          <p>
            Si activas voluntariamente la sincronización, Firebase (Google) guarda una copia privada
            de tus preferencias, incluido el embarazo y las condiciones personales, favoritos e
            historial (incluido el texto de cartas analizadas). No se suben los archivos originales.
            Puedes desactivar la sincronización, borrar datos o eliminar tu cuenta desde el perfil.
            No usamos Firebase Analytics.
          </p>
          <button className="secondary full" onClick={() => setDialog('profile')}>
            Gestionar cuenta y datos
          </button>
        </Modal>
      )}
      {dialog === 'install' && (
        <Modal key={dialog} title="Instalar Can I Eat?" onClose={() => setDialog(null)}>
          <h3>iPhone y iPad</h3>
          <p>Abre esta página en Safari, toca Compartir y elige «Añadir a pantalla de inicio».</p>
          <h3>Android y ordenador</h3>
          <p>
            Abre el menú de Chrome o Edge y selecciona «Instalar aplicación» o «Añadir a pantalla de
            inicio» si está disponible.
          </p>
          <p className="small">
            El navegador puede no mostrar la opción si la aplicación ya está instalada.
          </p>
        </Modal>
      )}
    </>
  );
}
