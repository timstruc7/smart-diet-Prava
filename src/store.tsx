import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { CLOUD } from './config';
import { pull, push } from './cloud';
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
  updateProduct: (p: Product) => ScanRecord;
  setAi: (code: string, ai: AiResult, product?: Product) => void;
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

  // Cloud sync state: only push after the online copy has been read, so a stale device never overwrites it.
  const synced = useRef(false);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Read the user's online copy; if there is none yet, upload what this device has.
  const syncDown = useCallback(async (u: NonNullable<Ctx['user']>, local: { a: Allergen[] | null; h: ScanRecord[]; sv: ScanRecord[] }) => {
    if (!CLOUD || !u.id) return local;
    try {
      const remote = await pull(u.id);
      synced.current = true;
      if (remote) return { a: remote.allergens, h: remote.history, sv: remote.saved };
      await push(u.id, { allergens: local.a, history: local.h, saved: local.sv });
    } catch {
      synced.current = false; // offline: keep the local copy, try again later
    }
    return local;
  }, []);

  const loadUser = useCallback(async (u: Ctx['user']) => {
    synced.current = false;
    if (!u) return setUser(null);
    // Load the lists before setting the user, so the persist effects never write empty lists over stored ones.
    const [a0, h0, sv0] = await Promise.all([S.loadAllergens(u.email), S.loadHistory(u.email), S.loadSaved(u.email)]);
    const { a, h, sv } = await syncDown(u, { a: a0, h: h0, sv: sv0 });
    setAll(a);
    setHistory(h);
    setSaved(sv);
    setUser(u);
  }, [syncDown]);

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

  // Persist whenever lists change: on the device at once, online a moment later.
  useEffect(() => { if (user) S.saveHistory(user.email, history); }, [history, user]);
  useEffect(() => { if (user) S.saveSaved(user.email, saved); }, [saved, user]);
  useEffect(() => {
    if (!CLOUD || !user?.id || !synced.current) return;
    if (pending.current) clearTimeout(pending.current);
    const id = user.id;
    pending.current = setTimeout(() => {
      pending.current = null;
      push(id, { allergens, history, saved }).catch(() => {});
    }, 1200);
  }, [allergens, history, saved, user]);

  // Coming back to the app: pick up changes made on the other device.
  useEffect(() => {
    if (!CLOUD) return;
    const sub = AppState.addEventListener('change', async (st) => {
      if (st !== 'active' || !user?.id || pending.current) return;
      const { a, h, sv } = await syncDown(user, { a: allergens, h: history, sv: saved });
      if (pending.current) return; // the user changed something meanwhile
      setAll(a); setHistory(h); setSaved(sv);
    });
    return () => sub.remove();
  }, [user, allergens, history, saved, syncDown]);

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
      if (pending.current) clearTimeout(pending.current);
      if (CLOUD && user?.id && synced.current) await push(user.id, { allergens, history, saved }).catch(() => {});
      pending.current = null;
      synced.current = false;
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
    updateProduct(p) {
      // New data (e.g. read from the label): recompute the score and drop the old AI verdict.
      const rec: ScanRecord = { product: p, analysis: analyse(p), at: Date.now() };
      const up = (l: ScanRecord[]) => l.map((x) => (x.product.code === p.code ? { ...rec, at: x.at } : x));
      setHistory((h) => (h.some((x) => x.product.code === p.code) ? up(h) : [rec, ...h]));
      setSaved(up);
      return rec;
    },
    setAi(code, ai, product) {
      // The AI may also correct the product data; keep the score from the corrected data in sync.
      const up = (l: ScanRecord[]) => l.map((x) => (x.product.code === code
        ? (product ? { ...x, ai, product, analysis: analyse(product) } : { ...x, ai })
        : x));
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
