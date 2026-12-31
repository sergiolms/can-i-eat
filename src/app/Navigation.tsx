import { BookOpen, Heart, Home, type LucideIcon } from 'lucide-react';
import type { Tab } from './useNavigation';
const TABS: { id: Tab; name: string; icon: LucideIcon }[] = [
  { id: 'home', name: 'Inicio', icon: Home },
  { id: 'foods', name: 'Guía', icon: BookOpen },
  { id: 'saved', name: 'Guardados', icon: Heart },
];
export function Navigation({
  mobile = false,
  activeTab,
  navigate,
}: {
  mobile?: boolean;
  activeTab: Tab;
  navigate: (tab: Tab) => void;
}) {
  return (
    <nav
      className={mobile ? 'mobile-nav' : 'desktop-nav'}
      data-active={activeTab}
      aria-label={mobile ? 'Navegación móvil' : 'Navegación principal'}
    >
      {TABS.map((t) => (
        <button
          className={activeTab === t.id ? 'active' : ''}
          aria-current={activeTab === t.id ? 'page' : undefined}
          key={t.id}
          onClick={() => navigate(t.id)}
        >
          <t.icon size={mobile ? 23 : 18} />
          {mobile ? <span>{t.name}</span> : t.name}
        </button>
      ))}
    </nav>
  );
}
