import { Check, HeartPulse, Settings2 } from 'lucide-react';
import { stage, type Profile } from '../shared/domain';
import type { Account } from '../features/account';
import { Navigation } from './Navigation';
import type { Tab } from './useNavigation';
export function Header({
  profile,
  user,
  activeTab,
  navigate,
  onProfile,
}: {
  profile: Profile;
  user: Account['user'];
  activeTab: Tab;
  navigate: (tab: Tab) => void;
  onProfile: () => void;
}) {
  const info = stage(profile);
  return (
    <header className="header">
      <div className="header-inner">
        <button className="brand" onClick={() => navigate('home')} aria-label="Can I Eat? Inicio">
          <span className="brand-icon">
            <HeartPulse size={24} />
            <Check size={16} className="brand-check" />
          </span>
          <span>
            can I eat<span className="brand-question">?</span>
          </span>
        </button>
        <Navigation activeTab={activeTab} navigate={navigate} />
        <button className="profile-button" onClick={onProfile} aria-label="Configurar perfil">
          <span className="avatar">
            <Settings2 size={20} />
          </span>
          <span className="profile-label">
            <strong>{profile.name || user?.displayName?.split(' ')[0] || 'Mi perfil'}</strong>
            <small>
              {info.trimester
                ? info.label
                : profile.conditions.length
                  ? `${profile.conditions.length} preferencias`
                  : user
                    ? 'Mi cuenta'
                    : 'Personalizar'}
            </small>
          </span>
        </button>
      </div>
    </header>
  );
}
