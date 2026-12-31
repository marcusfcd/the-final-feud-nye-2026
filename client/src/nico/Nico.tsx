import { useEffect, useRef, useState } from 'react'; import { NicoRig, VIEW, type Anim, type Costume } from './rig'; import { asset, serverNow } from '../net';
export const nicoUrls = (v: { code: string; key: string }) => ({ nico: asset(v, 'img/nico.webp'), mask: asset(v, 'img/mask.png'), pawL: asset(v, 'img/pawL.webp'), pawR: asset(v, 'img/pawR.webp') });
export function Nico({ v, width, anim, costume, look = 0, talking, intensity = 1, mood = 0, res = 1, fps = 60, full }: { v: { code: string; key: string }; width: number; anim: { id: number; name: string }; costume: string; look?: number; talking?: boolean; intensity?: number; mood?: number; res?: number; fps?: number; full?: boolean }) {
  const c = useRef<HTMLCanvasElement>(null), rig = useRef<NicoRig | null>(null); const [bad, setBad] = useState(false); const seen = useRef(anim.id);
  useEffect(() => { try { const r = new NicoRig(c.current!, nicoUrls(v)); rig.current = r; (window as any).__nico = r; return () => { r.destroy(); rig.current = null; }; } catch { setBad(true); } }, [v.code, v.key, res]);
  useEffect(() => { const r = rig.current; if (!r) return; r.costume = costume as Costume; r.talking = !!talking; r.intensity = intensity; r.mood = mood; r.fps = fps; r.full = !!full; r.lookAt(look); });
  useEffect(() => { if (seen.current !== anim.id) { seen.current = anim.id; rig.current?.play(anim.name as Anim); } }, [anim.id, anim.name]);
  const h = width * VIEW.h / VIEW.w; if (bad) return <img src={asset(v, 'img/nico.webp')} className={`nico-flat ${talking ? 'talk' : ''}`} style={{ width: width * .95, marginTop: h * .2 }} alt="Nico, your host" />;
  return <canvas key={res} ref={c} width={Math.round(width * res)} height={Math.round(h * res)} style={{ width, height: h, display: 'block' }} role="img" aria-label="Nico, your host" />;
}
/** Typewriter progress for a line, driven by server time so every screen (and every refresh) agrees. */
export function useLine(line: { id: number; text: string; at: number; dur: number } | null) {
  const [, f] = useState(0); const n = serverNow(); const live = !!line && n < line.at + line.dur && n > line.at - 5000; useEffect(() => { if (!line) return; const i = setInterval(() => f(x => x + 1), 33); const s = setTimeout(() => clearInterval(i), Math.max(0, line.at + line.dur - serverNow() + 200)); return () => { clearInterval(i); clearTimeout(s); }; }, [line?.id]);
  if (!live || n < line!.at) return { text: '', full: '', talking: false, on: false }; const k = Math.floor((n - line!.at) / 27); return { text: line!.text.slice(0, k), full: line!.text, talking: k < line!.text.length + 6, on: true };
}
