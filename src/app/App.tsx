import { useState, type Dispatch, type SetStateAction } from 'react';
import { CheckCircle2, CloudOff, Download, ShieldCheck } from 'lucide-react';
import { type Entry, type Product, type Profile } from '../shared/domain';
import { useQueryClient } from '@tanstack/react-query';
import { clearAssessmentCache, clearFoodSearchCache } from '../features/food-safety';
import { clearCache } from '../features/products';
import { useAccount, usePrivateData, type Account } from '../features/account';
import { HomePage } from '../features/home';
import { FoodsPage } from '../features/guide';
import { MenuPage, type MenuInput } from '../features/menu';
import {
  SavedPage,
  foodEntry,
  productEntry,
  menuEntry,
  recordEntry,
  toggleFavorite,
} from '../features/saved';
import { ResultPage } from '../features/results';
import { useNavigation } from './useNavigation';
import { useDeviceState, useNotice } from './useDeviceState';
import { Header } from './Header';
import { Navigation } from './Navigation';
import { AppDialogs, type Dialog } from './AppDialogs';

export default function App() {
  const account = useAccount();
  const [dialog, setDialog] = useState<Dialog>(null);
  // Remount the workspace at an identity change: no guest/other-user UI state leaks.
  return (
    <AppContent
      key={account.user?.uid || 'guest'}
      account={account}
      dialog={dialog}
      setDialog={setDialog}
    />
  );
}
function AppContent({
  account,
  dialog,
  setDialog,
}: {
  account: Account;
  dialog: Dialog;
  setDialog: Dispatch<SetStateAction<Dialog>>;
}) {
  const client = useQueryClient();
  const device = useDeviceState(),
    { online, keyboardOpen } = device;
  const { notice, setNotice } = useNotice();
  const navigation = useNavigation();
  const { tab, entry, visited, resetVersion, navigate, activeTab, goBack } = navigation;
  async function clearCaches() {
    await client.cancelQueries();
    client.clear();
    clearAssessmentCache();
    clearFoodSearchCache();
    await clearCache();
  }
  const data = usePrivateData(account, online, setNotice, clearCaches);
  const { profile, history, favorites, setProfile, setHistory, setFavorites } = data;
  function open(e: Entry) {
    navigation.open(e);
    setHistory((old) => recordEntry(old, e));
  }
  function openFood(name: string) {
    open(foodEntry(name));
  }
  function openProduct(product: Product) {
    open(productEntry(product));
  }
  function openMenu(menu: MenuInput) {
    open({ ...menuEntry(menu.lines), menuReadings: menu.readings, menuReadUncertain: menu.uncertain });
  }
  function updateMenu(menu: MenuInput) {
    if (!entry || entry.kind !== 'menu') return;
    const updated: Entry = { ...entry, lines: menu.lines, menuReadings: menu.readings, menuReadUncertain: menu.uncertain };
    navigation.replace(updated);
    setHistory(old => old.map(e => e.id === updated.id ? { ...updated, created: e.created } : e));
    setFavorites(old => old.map(e => e.id === updated.id ? { ...updated, created: e.created } : e));
  }
  function toggleSave(e: Entry) {
    const existing = favorites.some((x) => x.id === e.id);
    setFavorites((old) => toggleFavorite(old, e));
    setNotice(existing ? 'Eliminado de favoritos' : 'Guardado en favoritos');
  }
  function clearHistory() {
    if (window.confirm('¿Borrar el historial? Los favoritos se conservarán.')) {
      setHistory([]);
      setNotice('Historial borrado.');
    }
  }
  async function reset() {
    if (await data.reset()) {
      navigation.resetNavigation();
      setDialog(null);
    }
  }
  async function deleteAccount() {
    if (await data.deleteAccount()) setDialog(null);
  }
  function saveProfile(p: Profile) {
    setProfile(p);
    setDialog(null);
    setNotice('Preferencias guardadas.');
  }
  async function install() {
    const outcome = await device.install();
    if (outcome === 'instructions') setDialog('install');
    else if (outcome === 'accepted') setNotice('Aplicación instalada.');
  }
  return (
    <div className={'app' + (keyboardOpen ? ' keyboard-open' : '')}>
      <Header
        profile={profile}
        user={account.user}
        activeTab={activeTab}
        navigate={navigate}
        onProfile={() => setDialog('profile')}
      />
      <main className="main">
        {!online && (
          <div className="offline">
            <CloudOff size={18} />
            Sin conexión · guía, favoritos y datos guardados disponibles.
          </div>
        )}
        <div hidden={!!entry}>
          {visited.map((t) => (
            <div className="page-surface" key={`${resetVersion}:${t}`} hidden={t !== tab}>
              {t === 'home' ? (
                <HomePage
                  profile={profile}
                  visible={tab === 'home' && !entry}
                  onFood={openFood}
                  onProduct={openProduct}
                  onMenu={() => navigate('menu')}
                />
              ) : t === 'foods' ? (
                <FoodsPage profile={profile} onOpen={openFood} />
              ) : t === 'menu' ? (
                <MenuPage onOpen={openMenu} visible={tab === 'menu' && !entry} />
              ) : (
                <SavedPage
                  history={history}
                  favorites={favorites}
                  onOpen={open}
                  onRemove={toggleSave}
                  onClear={clearHistory}
                />
              )}
            </div>
          ))}
        </div>
        {entry && (
          <ResultPage
            key={entry.id}
            entry={entry}
            profile={profile}
            favorite={favorites.some((x) => x.id === entry.id)}
            onSave={() => toggleSave(entry)}
            onBack={goBack}
            onEditMenu={updateMenu}
          />
        )}
        <footer className={entry ? 'result-footer' : ''}>
          {!entry && (
            <div>
              <ShieldCheck size={18} />
              <span>Información orientativa. No sustituye a tu profesional sanitario.</span>
            </div>
          )}
          <div className="footer-links">
            <button onClick={() => setDialog('sources')}>Fuentes</button>
            <button onClick={() => setDialog('privacy')}>Privacidad</button>
            <button onClick={install}>
              <Download size={15} /> Instalar
            </button>
          </div>
        </footer>
      </main>

      <Navigation mobile activeTab={activeTab} navigate={navigate} />
      {notice && (
        <div className="toast" role="status">
          <CheckCircle2 size={20} />
          {notice}
        </div>
      )}
      <AppDialogs
        dialog={dialog}
        setDialog={setDialog}
        account={account}
        data={data}
        onSave={saveProfile}
        onReset={() => void reset()}
        onDelete={() => void deleteAccount()}
      />
    </div>
  );
}
