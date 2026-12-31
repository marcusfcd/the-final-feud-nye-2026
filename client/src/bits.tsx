import { EMOJI } from '../../shared/types'; import { asset } from './net';
export function Face({ v, a, size = 64, ring, dim }: { v: { code: string; key: string }; a?: string; size?: number; ring?: string; dim?: boolean }) {
  const st = { width: size, height: size, boxShadow: ring ? `0 0 0 ${Math.max(2, size * .045)}px ${ring}, 0 0 ${size * .3}px ${ring}66` : undefined, opacity: dim ? .45 : 1 };
  if (a?.startsWith('cast:')) return <img className="face" style={st} src={asset(v, `cast/${a.slice(5)}.webp`)} alt="" draggable={false} />; return <span className="face emo" style={{ ...st, fontSize: size * .55 }} aria-hidden>{EMOJI[Number(a?.slice(2)) || 0]}</span>;
}
