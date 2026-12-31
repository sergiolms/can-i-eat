import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { uid, type Entry } from '../shared/domain';
export type Tab = 'home' | 'foods' | 'menu' | 'saved';
const ROUTES: Tab[] = ['home', 'foods', 'menu', 'saved'];
export function useNavigation() {
  const [tab, setTab] = useState<Tab>('home'),
    [entry, setEntry] = useState<Entry | null>(null);
  const [visited, setVisited] = useState<Tab[]>(['home']),
    [resetVersion, setResetVersion] = useState(0);
  const scrolls = useRef<Partial<Record<Tab, number>>>({});
  const pendingScroll = useRef<number | null>(null);
  const route = useRef<{ tab: Tab; entry: Entry | null }>({ tab: 'home', entry: null });
  const opened = useRef(new Map<string, Entry>());
  useLayoutEffect(() => {
    if (pendingScroll.current !== null) {
      window.scrollTo({ top: pendingScroll.current, behavior: 'instant' });
      pendingScroll.current = null;
      if (entry)
        document.querySelector<HTMLElement>('.result-intro h1')?.focus({ preventScroll: true });
    }
  }, [tab, entry, resetVersion]);
  useEffect(() => {
    const original = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    window.history.replaceState({ cie: true, tab: 'home' }, '');
    const pop = (e: PopStateEvent) => {
      if (!e.state?.cie) return;
      const next = e.state.tab as Tab;
      if (!ROUTES.includes(next)) return;
      const old = route.current;
      if (!old.entry) scrolls.current[old.tab] = window.scrollY;
      const target = e.state.id ? opened.current.get(e.state.id) || null : null;
      pendingScroll.current = target ? 0 : scrolls.current[next] || 0;
      route.current = { tab: next, entry: target };
      setVisited((v) => (v.includes(next) ? v : [...v, next]));
      setTab(next);
      setEntry(target);
    };
    window.addEventListener('popstate', pop);
    return () => {
      window.removeEventListener('popstate', pop);
      window.history.scrollRestoration = original;
    };
  }, []);
  function navigate(next: Tab) {
    if (document.activeElement?.matches('input,textarea,select'))
      (document.activeElement as HTMLElement).blur();
    const old = route.current;
    if (!old.entry) scrolls.current[old.tab] = window.scrollY;
    if (next === old.tab && old.entry) {
      goBack();
      return;
    }
    if (next === old.tab) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    pendingScroll.current = scrolls.current[next] || 0;
    route.current = { tab: next, entry: null };
    window.history.pushState({ cie: true, tab: next }, '');
    setVisited((v) => (v.includes(next) ? v : [...v, next]));
    setTab(next);
    setEntry(null);
  }
  const activeTab = tab === 'menu' ? 'home' : tab;
  function open(e: Entry) {
    const old = route.current;
    if (!old.entry) scrolls.current[old.tab] = window.scrollY;
    const key = uid();
    opened.current.set(key, e);
    pendingScroll.current = 0;
    route.current = { tab: old.tab, entry: e };
    window.history.pushState({ cie: true, tab: old.tab, id: key }, '');
    setEntry(e);
  }
  function replace(e: Entry) {
    const current = route.current;
    if (current.entry?.id !== e.id) return;
    // Update every browser-history reference to this consultation.
    for (const [key, value] of opened.current)
      if (value.id === e.id) opened.current.set(key, e);
    route.current = { ...current, entry: e };
    setEntry(e);
  }
  function goBack() {
    if (window.history.state?.cie && window.history.state?.id) {
      window.history.back();
      return;
    }
    pendingScroll.current = scrolls.current[tab] || 0;
    route.current = { tab, entry: null };
    setEntry(null);
  }

  function resetNavigation() {
    setEntry(null);
    opened.current.clear();
    scrolls.current = {};
    pendingScroll.current = 0;
    setResetVersion((v) => v + 1);
    setVisited(['home']);
    setTab('home');
    route.current = { tab: 'home', entry: null };
    window.history.replaceState({ cie: true, tab: 'home' }, '');
  }
  return { tab, entry, activeTab, visited, resetVersion, navigate, open, replace, goBack, resetNavigation };
}
