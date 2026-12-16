import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as S from './storage';
import type { AiResult, Allergen, Product, ScanRecord, User } from './types';
import { analyse } from './analysis';

interface Ctx {
  ready: boolean;
  user: (User & { expires: number }) | null;
  allergens: Allergen[] | null;
  history: ScanRecord[];
  saved: ScanRecord[];
  apiKey: string | null;
  signIn: (email: string, pw: string) => Promise<void>;
  signUp: (name: string, email: string, pw: string) => Promise<void>;
  signOut: () => Promise<void>;
  setAllergens: (a: Allergen[]) => Promise<void>;
  addScan: (p: Product) => ScanRecord;
  setAi: (code: string, ai: AiResult) => void;
  toggleSaved: (r: ScanRecord) => void;
  isSaved: (code: string) => boolean;
  removeHistory: (code: string) => void;
  clearHistory: () => void;
  setApiKey: (k: string) => Promise<void>;
}

const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<Ctx['user']>(null);
  const [allergens, setAll] = useState<Allergen[] | null>(null);
  const [history, setHistory] = useState<ScanRecord[]>([]);
  const [saved, setSaved] = useState<ScanRecord[]>([]);
  const [apiKey, setKey] = useState<string | null>(null);

  const loadUser = useCallback(async (u: Ctx['user']) => {
    if (!u) return setUser(null);
    // Load the lists before setting the user, so the persist effects never write empty lists over stored ones.
    const [a, h, sv] = await Promise.all([S.loadAllergens(u.email), S.loadHistory(u.email), S.loadSaved(u.email)]);
    setAll(a);
    setHistory(h);
    setSaved(sv);
    setUser(u);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setKey(await S.getApiKey());
        await loadUser(await S.currentSession());
      } finally {
        setReady(true);
      }
    })();
  }, [loadUser]);

  // Persist whenever lists change.
  useEffect(() => { if (user) S.saveHistory(user.email, history); }, [history, user]);
  useEffect(() => { if (user) S.saveSaved(user.email, saved); }, [saved, user]);

  const value = useMemo<Ctx>(() => ({
    ready, user, allergens, history, saved, apiKey,
    async signIn(email, pw) {
      await S.login(email, pw);
      await loadUser(await S.currentSession());
    },
    async signUp(name, email, pw) {
      await S.register(name, email, pw);
      await loadUser(await S.currentSession());
    },
    async signOut() {
      await S.logout();
      setUser(null); setAll(null); setHistory([]); setSaved([]);
    },
    async setAllergens(a) {
      setAll(a);
      if (user) await S.saveAllergens(user.email, a);
    },
    addScan(p) {
      const rec: ScanRecord = { product: p, analysis: analyse(p), at: Date.now() };
      setHistory((h) => [rec, ...h.filter((x) => x.product.code !== p.code)]);
      setSaved((sv) => sv.map((x) => (x.product.code === p.code ? { ...rec, ai: x.ai } : x)));
      return rec;
    },
    setAi(code, ai) {
      const up = (l: ScanRecord[]) => l.map((x) => (x.product.code === code ? { ...x, ai } : x));
      setHistory(up);
      setSaved(up);
    },
    toggleSaved(r) {
      setSaved((sv) => (sv.some((x) => x.product.code === r.product.code)
        ? sv.filter((x) => x.product.code !== r.product.code)
        : [{ ...r, at: Date.now() }, ...sv]));
    },
    isSaved: (code) => saved.some((x) => x.product.code === code),
    removeHistory: (code) => setHistory((h) => h.filter((x) => x.product.code !== code)),
    clearHistory: () => setHistory([]),
    async setApiKey(k) {
      await S.setApiKey(k);
      setKey(k.trim() || null);
    },
  }), [ready, user, allergens, history, saved, apiKey, loadUser]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
