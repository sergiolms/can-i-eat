import { useId } from 'react';
import { Check, SlidersHorizontal, UserRound, Trash2 } from 'lucide-react';
import type { Profile } from '../shared/domain';
import { Modal } from '../shared/ui';
import { AccountPanel, type Account, type PrivateData } from '../features/account';
import { ProfileForm } from '../features/profile';
import './styles/ProfileDialog.css';

type Section = 'profile' | 'account';

export function ProfileDialog({ section, onSection, account, data, onSave, onReset, onDelete, onClose }: {
  section: Section;
  onSection: (section: Section) => void;
  account: Account;
  data: PrivateData;
  onSave: (profile: Profile) => void;
  onReset: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const formId = useId();
  return (
    <Modal title="Tu perfil" className="profile-dialog" contentKey={section} onClose={onClose}
      navigation={
        <div className="profile-nav" role="group" aria-label="Sección del perfil">
          <button type="button" aria-pressed={section === 'profile'} onClick={() => onSection('profile')}>
            <SlidersHorizontal size={17} /> Preferencias
          </button>
          <button type="button" aria-pressed={section === 'account'} onClick={() => onSection('account')}>
            <UserRound size={17} /> Cuenta y datos
          </button>
        </div>
      }
      footer={section === 'profile' && (
        <button type="submit" form={formId} className="primary full">
          <Check size={19} /> Guardar preferencias
        </button>
      )}
    >
      <div hidden={section !== 'profile'} className="profile-view">
        <ProfileForm formId={formId} profile={data.profile} onSave={onSave} />
      </div>
      <div hidden={section !== 'account'} className="profile-view">
        <AccountPanel account={account} sync={data.sync} hasGuest={data.hasGuest}
          onImport={data.moveGuest} onDelete={onDelete} />
        <div className="profile-data-actions">
          <h3>Datos del perfil</h3>
          <button type="button" className="text-button danger" onClick={onReset}>
            <Trash2 size={17} />
            {data.sync.enabled ? 'Borrar datos de este perfil' : 'Borrar todos mis datos locales'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
