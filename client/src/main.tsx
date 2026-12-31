import { lazy, Suspense } from 'react'; import { createRoot } from 'react-dom/client'; import './styles.css';
const TV = lazy(() => import('./tv/TV')), Host = lazy(() => import('./host/Host')), Play = lazy(() => import('./play/Play')); const p = location.pathname.replace(/\/$/, '');
function Home() { return <main className="home"><img src="/img/logo.webp" alt="The Final Feud, 2026 NYE Edition" /><nav><a className="btn big" href="/play">Join as a player</a><a className="btn ghost" href="/tv">Open the TV screen</a><a className="btn ghost" href="/host">Organizer</a></nav></main>; }
createRoot(document.getElementById('root')!).render(<Suspense fallback={<div className="boot" />}>{p === '/tv' ? <TV /> : p === '/host' ? <Host /> : p === '/play' ? <Play /> : <Home />}</Suspense>);
