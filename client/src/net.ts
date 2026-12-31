import { useCallback, useEffect, useRef, useState } from 'react'; import { io, type Socket } from 'socket.io-client';
let sock: Socket | null = null; let offset = 0; export const serverNow = () => Date.now() + offset;
export const socket = () => (sock ||= io({ transports: ['polling', 'websocket'], reconnectionDelay: 400, reconnectionDelayMax: 2500, timeout: 8000 }));
export function call<T = any>(ev: string, args: object = {}, ms = 6000): Promise<T> { return new Promise((ok, no) => socket().timeout(ms).emit(ev, args, (e: any, r: any) => (e ? no(new Error('No answer from the server')) : r?.error ? no(new Error(r.error)) : ok(r)))); }
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
/** Sends a command with one id and retries the same id after a dropped connection, so nothing is ever applied twice. */
export async function send(ev: 'host:act' | 'play:act', name: string, args: object = {}, extra: object = {}) { const id = uid(); let last: any; for (let i = 0; i < 4; i++) { try { return await call(ev, { name, args, id, ...extra }, 3500); } catch (e: any) { last = e; if (!/No answer/.test(e.message)) throw e; } } throw last; }
export const LS = { get: (k: string) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k: string, v: string) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* private mode */ } } };
/** Keeps a live copy of the room. `open` (re)joins after every connect, so refreshes and Wi-Fi drops recover by themselves. */
export function useRoom<V>(open: () => Promise<any> | null, deps: any[]) {
  const [v, set] = useState<V | null>(null); const [up, setUp] = useState(false); const [err, setErr] = useState(''); const o = useRef(open); o.current = open;
  const join = useCallback(async () => { setErr(''); try { await o.current(); } catch (e: any) { setErr(e.message); } }, []);
  useEffect(() => { const s = socket(); const sync = () => { const t = Date.now(); s.emit('t', (n: number) => { const r = Date.now() - t; if (r < 1500) offset = n + r / 2 - Date.now(); }); }; const con = () => { setUp(true); sync(); void join(); }, dis = () => setUp(false), st = (x: V) => set(x); s.on('connect', con); s.on('disconnect', dis); s.on('state', st); if (s.connected) con(); const iv = setInterval(sync, 20000); const vis = () => { if (!document.hidden) { if (!s.connected) s.connect(); else sync(); } }; document.addEventListener('visibilitychange', vis); return () => { s.off('connect', con); s.off('disconnect', dis); s.off('state', st); clearInterval(iv); document.removeEventListener('visibilitychange', vis); }; }, deps); // eslint-disable-line
  return { v, up, err, join, clear: () => set(null) };
}
export function useWake(on = true) { useEffect(() => { if (!on) return; let l: any; const g = async () => { try { l = await (navigator as any).wakeLock?.request('screen'); } catch { /* not supported */ } }; void g(); const f = () => { if (!document.hidden) void g(); }; document.addEventListener('visibilitychange', f); return () => { document.removeEventListener('visibilitychange', f); l?.release?.().catch(() => {}); }; }, [on]); }
export function useTick(ms = 100, on = true) { const [, f] = useState(0); useEffect(() => { if (!on) return; const i = setInterval(() => f(x => x + 1), ms); return () => clearInterval(i); }, [ms, on]); }
export const left = (t: { endsAt: number | null; remain: number } | null) => (t ? Math.max(0, t.endsAt ? t.endsAt - serverNow() : t.remain) : 0);
export const asset = (v: { code: string; key: string }, f: string) => `/api/a/${v.code}/${v.key}/${f}?v=2`;
