import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { EventsModal } from './EventsModal';
import { useScrollDirecao } from '../hooks/useScrollDirecao';
import './NavegacaoMobile.css';

/*
 * Dock flutuante inferior iOS 18 / 26 Liquid Glass com Motion Tabs (spring pill)
 * e SF Symbols preenchidos ao ativar.
 */

interface Item {
  caminho: string;
  rotulo: string;
  icone: (ativo: boolean) => React.ReactNode;
}

const sf = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

const ITENS: Item[] = [
  {
    caminho: '/home',
    rotulo: 'Início',
    icone: (on) => on ? (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M11.15 2.75a1.35 1.35 0 0 1 1.7 0l8.2 6.85a1.2 1.2 0 0 1-.77 2.12H19.5v7.78a2 2 0 0 1-2 2h-3.4a.9.9 0 0 1-.9-.9v-4.6a1.2 1.2 0 0 0-2.4 0v4.6a.9.9 0 0 1-.9.9H6.5a2 2 0 0 1-2-2v-7.78h-.78a1.2 1.2 0 0 1-.77-2.12l8.2-6.85Z" />
      </svg>
    ) : (
      <svg {...sf}>
        <path d="M3.5 10.5 12 3.4l8.5 7.1" />
        <path d="M5.5 9.5v9.8a1.7 1.7 0 0 0 1.7 1.7h9.6a1.7 1.7 0 0 0 1.7-1.7V9.5" />
      </svg>
    ),
  },
  {
    caminho: '/tv',
    rotulo: 'Ao vivo',
    icone: (on) => on ? (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path fillRule="evenodd" clipRule="evenodd" d="M4.8 4.2h14.4A2.8 2.8 0 0 1 22 7v8.8a2.8 2.8 0 0 1-2.8 2.8H4.8A2.8 2.8 0 0 1 2 15.8V7a2.8 2.8 0 0 1 2.8-2.8Zm5.45 4.45a.85.85 0 0 0-1.25.75v4a.85.85 0 0 0 1.25.75l3.7-2a.85.85 0 0 0 0-1.5l-3.7-2Z" />
        <rect x="7.5" y="20" width="9" height="1.8" rx="0.9" />
      </svg>
    ) : (
      <svg {...sf}>
        <rect x="2.5" y="4.5" width="19" height="13.5" rx="2.6" />
        <path d="M10 8.9 15 11.25 10 13.6V8.9Z" fill="currentColor" stroke="none" />
        <path d="M8 21h8" />
      </svg>
    ),
  },
  {
    caminho: '#eventos',
    rotulo: 'Jogos',
    icone: (on) => on ? (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path fillRule="evenodd" clipRule="evenodd" d="M12 2.25a9.75 9.75 0 1 0 0 19.5 9.75 9.75 0 0 0 0-19.5Zm0 3.7 3.85 2.8-1.47 4.52H9.62L8.15 8.75 12 5.95Z" />
      </svg>
    ) : (
      <svg {...sf}>
        <circle cx="12" cy="12" r="9.2" />
        <path d="m12 6.8 4 2.9-1.5 4.7H9.5L8 9.7l4-2.9Z" />
      </svg>
    ),
  },
  {
    caminho: '/movies',
    rotulo: 'Filmes',
    icone: (on) => on ? (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path fillRule="evenodd" clipRule="evenodd" d="M5.2 3.2h13.6A2.6 2.6 0 0 1 21.4 5.8v12.4a2.6 2.6 0 0 1-2.6 2.6H5.2a2.6 2.6 0 0 1-2.6-2.6V5.8a2.6 2.6 0 0 1 2.6-2.6Zm5.05 5.45a.85.85 0 0 0-1.25.75v5.2a.85.85 0 0 0 1.25.75l4.75-2.6a.85.85 0 0 0 0-1.5l-4.75-2.6Z" />
      </svg>
    ) : (
      <svg {...sf}>
        <rect x="3" y="3.5" width="18" height="17" rx="3" />
        <path d="M10 9.1 15.2 12 10 14.9V9.1Z" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    caminho: '/plan',
    rotulo: 'Planos',
    icone: (on) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={on ? 1.4 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2.5 14.4 8.6l6.1 2.4-6.1 2.4L12 19.5l-2.4-6.1-6.1-2.4 6.1-2.4L12 2.5Z" />
      </svg>
    ),
  },
];

export function NavegacaoMobile() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [eventos, setEventos] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const escondida = useScrollDirecao();
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);

  useLayoutEffect(() => {
    const medir = () => {
      const btn = navRef.current?.querySelector<HTMLElement>('[data-ativa="1"]');
      setPill(btn ? { x: btn.offsetLeft, w: btn.offsetWidth } : null);
    };
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, [pathname, eventos]);

  return (
    <>
      <nav className={`navegacao-mobile${escondida ? ' escondida' : ''}`} ref={navRef} aria-label="Seções">
        {pill && (
          <span
            className="navegacao-mobile-pill"
            style={{ transform: `translate3d(${pill.x}px, 0, 0)`, width: pill.w }}
            aria-hidden="true"
          />
        )}
        {ITENS.map((item) => {
          const ativa = item.caminho === '#eventos'
            ? eventos
            : item.caminho === '/home' ? (pathname === '/home' || pathname === '/') : pathname.startsWith(item.caminho);
          return (
            <button
              key={item.caminho}
              type="button"
              data-ativa={ativa ? '1' : '0'}
              className={`navegacao-mobile-item${ativa ? ' ativa' : ''}`}
              aria-current={ativa ? 'page' : undefined}
              onClick={() => {
                if (item.caminho === '#eventos') {
                  setEventos(true);
                  return;
                }
                if (ativa) {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  return;
                }
                navigate(item.caminho);
              }}
            >
              <span className="navegacao-mobile-icone">{item.icone(ativa)}</span>
              <span>{item.rotulo}</span>
            </button>
          );
        })}
      </nav>
      {eventos && (
        <EventsModal onClose={() => setEventos(false)} onWatch={(id) => navigate(`/tv/${id}`)} />
      )}
    </>
  );
}
