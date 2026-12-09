/**
 * A barra do topo, a mesma do app do Mac e da TV Box: o ícone, as abas
 * (Buscar, Início, Ao vivo, Eventos, On Demand, Favoritos, Rádios), a engrenagem
 * dos ajustes e o relógio. A aba aberta é uma cápsula que desliza até a
 * escolhida; Alt+1 a Alt+8 levam a cada uma (⌘ não serve: o navegador a usa).
 *
 * Vinte cliques no ícone abrem o PIN do modo adulto, como no site de sempre.
 */
import { memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAdultMode } from '../contexts/adultoContexto';
import { assinar, atual as atualRadio, parar as pararRadio } from '../services/radioPlayer';
import { MenuPerfil } from './MenuPerfil';
import { useScrollDirecao } from '../hooks/useScrollDirecao';
import './AppHeader.css';
import './BarraTopo.css';

interface Aba {
  rota: string;
  rotulo: string;
  /** Caminhos que também deixam esta aba acesa. */
  prefixos?: string[];
  icone: (ativo: boolean) => React.ReactNode;
  destacada?: boolean;
}

const sfStroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/* SF Symbols estilo iOS 18 / 26: preenchidos quando ativos, suaves e arredondados quando inativos */
const ABAS: Aba[] = [
  {
    rota: '/busca',
    rotulo: 'Buscar',
    icone: (on) => (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={on ? 2.4 : 1.95} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="10.5" cy="10.5" r="6.5" fill={on ? 'rgba(255,255,255,0.18)' : 'none'} />
        <path d="m19.5 19.5-4.1-4.1" />
      </svg>
    ),
  },
  {
    rota: '/home',
    rotulo: 'Início',
    prefixos: ['/browser'],
    icone: (on) => on ? (
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M11.15 2.75a1.35 1.35 0 0 1 1.7 0l8.2 6.85a1.2 1.2 0 0 1-.77 2.12H19.5v7.78a2 2 0 0 1-2 2h-3.4a.9.9 0 0 1-.9-.9v-4.6a1.2 1.2 0 0 0-2.4 0v4.6a.9.9 0 0 1-.9.9H6.5a2 2 0 0 1-2-2v-7.78h-.78a1.2 1.2 0 0 1-.77-2.12l8.2-6.85Z" />
      </svg>
    ) : (
      <svg viewBox="0 0 24 24" {...sfStroke}>
        <path d="M3.5 10.5 12 3.4l8.5 7.1" />
        <path d="M5.5 9.5v9.8a1.7 1.7 0 0 0 1.7 1.7h9.6a1.7 1.7 0 0 0 1.7-1.7V9.5" />
        <path d="M9.75 21v-5.5a1.25 1.25 0 0 1 1.25-1.25h2a1.25 1.25 0 0 1 1.25 1.25V21" />
      </svg>
    ),
  },
  {
    rota: '/tv',
    rotulo: 'Ao vivo',
    prefixos: ['/tv/'],
    icone: (on) => on ? (
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path fillRule="evenodd" clipRule="evenodd" d="M4.8 4.2h14.4A2.8 2.8 0 0 1 22 7v8.8a2.8 2.8 0 0 1-2.8 2.8H4.8A2.8 2.8 0 0 1 2 15.8V7a2.8 2.8 0 0 1 2.8-2.8Zm5.45 4.45a.85.85 0 0 0-1.25.75v4a.85.85 0 0 0 1.25.75l3.7-2a.85.85 0 0 0 0-1.5l-3.7-2Z" />
        <rect x="7.5" y="20" width="9" height="1.8" rx="0.9" />
      </svg>
    ) : (
      <svg viewBox="0 0 24 24" {...sfStroke}>
        <rect x="2.5" y="4.5" width="19" height="13.5" rx="2.6" />
        <path d="M10 8.9 15 11.25 10 13.6V8.9Z" fill="currentColor" stroke="none" />
        <path d="M8 21h8" />
      </svg>
    ),
  },
  {
    rota: '/eventos',
    rotulo: 'Jogos',
    prefixos: ['/goal'],
    icone: (on) => on ? (
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path fillRule="evenodd" clipRule="evenodd" d="M12 2.25a9.75 9.75 0 1 0 0 19.5 9.75 9.75 0 0 0 0-19.5Zm0 3.7 3.85 2.8-1.47 4.52H9.62L8.15 8.75 12 5.95Z" />
      </svg>
    ) : (
      <svg viewBox="0 0 24 24" {...sfStroke}>
        <circle cx="12" cy="12" r="9.2" />
        <path d="m12 6.8 4 2.9-1.5 4.7H9.5L8 9.7l4-2.9Z" />
      </svg>
    ),
  },
  {
    rota: '/movies',
    rotulo: 'On Demand',
    icone: (on) => on ? (
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path fillRule="evenodd" clipRule="evenodd" d="M5.2 3.2h13.6A2.6 2.6 0 0 1 21.4 5.8v12.4a2.6 2.6 0 0 1-2.6 2.6H5.2a2.6 2.6 0 0 1-2.6-2.6V5.8a2.6 2.6 0 0 1 2.6-2.6Zm5.05 5.45a.85.85 0 0 0-1.25.75v5.2a.85.85 0 0 0 1.25.75l4.75-2.6a.85.85 0 0 0 0-1.5l-4.75-2.6Z" />
      </svg>
    ) : (
      <svg viewBox="0 0 24 24" {...sfStroke}>
        <rect x="3" y="3.5" width="18" height="17" rx="3" />
        <path d="M10 9.1 15.2 12 10 14.9V9.1Z" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    rota: '/boost',
    rotulo: 'Boost',
    icone: (on) => (
      <svg viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={on ? 1.4 : 1.9} strokeLinecap="round" strokeLinejoin="round">
        <path d="M13.2 2.4 4.3 13.3h6.6l-1.1 8.3 9.9-11.2h-6.6l.1-8Z" />
      </svg>
    ),
  },
  {
    rota: '/plan',
    rotulo: 'Planos',
    prefixos: ['/loja'],
    icone: (on) => (
      <svg viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={on ? 1.4 : 1.9} strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2.5 14.4 8.6l6.1 2.4-6.1 2.4L12 19.5l-2.4-6.1-6.1-2.4 6.1-2.4L12 2.5Z" />
      </svg>
    ),
  },
  {
    rota: '/favoritos',
    rotulo: 'Favoritos',
    icone: (on) => (
      <svg viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={on ? 1.4 : 1.9} strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 20.6S3.8 15.5 3.8 9.6A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.2 3c0 5.9-8.2 11-8.2 11Z" />
      </svg>
    ),
  },
  {
    rota: '/radios',
    rotulo: 'Rádios',
    icone: (on) => (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={on ? 2.2 : 1.9} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none" />
        <path d="M8.5 8.5a5 5 0 0 0 0 7" />
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        <path d="M5.6 5.6a9 9 0 0 0 0 12.8" />
        <path d="M18.4 5.6a9 9 0 0 1 0 12.8" />
      </svg>
    ),
  },
  {
    rota: '/app',
    rotulo: 'App',
    destacada: true,
    icone: (on) => (
      <svg viewBox="0 0 24 24" fill={on ? 'rgba(255,255,255,0.18)' : 'none'} stroke="currentColor" strokeWidth={on ? 2.1 : 1.9} strokeLinecap="round" strokeLinejoin="round">
        <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
        <path d="M12 8v6.5m0 0-2.8-2.8M12 14.5l2.8-2.8" fill="none" />
      </svg>
    ),
  },
];

const relogio = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

const ativa = (a: Aba, caminho: string) =>
  caminho === a.rota || (a.rota === '/home' && caminho === '/') || (a.prefixos?.some((p) => caminho.startsWith(p)) ?? false);

interface BarraTopoProps {
  /** Se `false`, força a barra a ficar oculta independente do mouse. Se omitido, auto-esconde apenas se estiver em rota com player. */
  visible?: boolean;
  /** Se `true`, auto-esconde quando o mouse se afasta. Se `false`, fica fixa na tela. Se omitido, auto-esconde apenas se estiver em rota de player (/tv). */
  autoHide?: boolean;
}

export const BarraTopo = memo(function BarraTopo({ visible: visibleProp, autoHide }: BarraTopoProps = {}) {
  const { isAdultUnlocked, unlockAdult, lockAdult } = useAdultMode();
  const navigate = useNavigate();
  const radio = useSyncExternalStore(assinar, atualRadio);
  const { pathname } = useLocation();
  const [hora, setHora] = useState(relogio);
  const [cliques, setCliques] = useState(0);
  const [pedePin, setPedePin] = useState(false);
  const [pin, setPin] = useState('');
  const zerar = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trilho = useRef<HTMLElement>(null);
  const [capsula, setCapsula] = useState<{ x: number; w: number } | null>(null);
  const [hoverCapsula, setHoverCapsula] = useState<{ x: number; w: number } | null>(null);

  // O nav bar só auto-esconde quando um player estiver sendo usado (/tv ou autoHide=true).
  // Fora isso (catálogos, início, busca, eventos, favoritos, rádios, etc.), ele fica fixo e visível na tela.
  const deveAutoEsconder = autoHide ?? pathname.startsWith('/tv');

  const [mouseNoTopo, setMouseNoTopo] = useState(() => !deveAutoEsconder);
  // Controle remoto (TV): sem mouse para chegar ao topo, a barra aparece quando o foco entra nela.
  const [focoDentro, setFocoDentro] = useState(false);
  const hoverRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!deveAutoEsconder) {
      setMouseNoTopo(true);
      return;
    }

    const limparTimer = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      // Perto do topo: mouse nos primeiros 68px da tela ou sobre a barra
      const perto = (e.clientY >= 0 && e.clientY <= 68) || hoverRef.current;
      if (perto) {
        limparTimer();
        setMouseNoTopo(true);
      } else {
        if (!timerRef.current) {
          timerRef.current = setTimeout(() => {
            setMouseNoTopo(false);
            timerRef.current = null;
          }, 300);
        }
      }
    };

    const onMouseLeaveDoc = (e: MouseEvent) => {
      if (!e.relatedTarget) {
        limparTimer();
        timerRef.current = setTimeout(() => {
          setMouseNoTopo(false);
          timerRef.current = null;
        }, 350);
      }
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    document.addEventListener('mouseleave', onMouseLeaveDoc);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseleave', onMouseLeaveDoc);
      limparTimer();
    };
  }, [deveAutoEsconder]);

  // Quando o usuário clica em uma aba e a rota muda, se for tela com player, esconde após um breve delay
  useEffect(() => {
    hoverRef.current = false;
    if (deveAutoEsconder) {
      const t = window.setTimeout(() => {
        setMouseNoTopo(false);
      }, 1200);
      return () => window.clearTimeout(t);
    } else {
      setMouseNoTopo(true);
    }
  }, [pathname, deveAutoEsconder]);

  const rolandoParaBaixo = useScrollDirecao();
  const isVisivel = visibleProp === false
    ? false
    : (deveAutoEsconder ? (pedePin || mouseNoTopo || focoDentro) : true)
      && (pedePin || focoDentro || !rolandoParaBaixo);

  useEffect(() => {
    if (!isVisivel) {
      document.body.classList.add('barra-topo-oculta');
    } else {
      document.body.classList.remove('barra-topo-oculta');
    }
    return () => {
      document.body.classList.remove('barra-topo-oculta');
    };
  }, [isVisivel]);

  useEffect(() => {
    const id = window.setInterval(() => setHora(relogio()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  // A cápsula acompanha a aba aberta, inclusive quando a janela ou o trilho mudam de tamanho.
  useLayoutEffect(() => {
    const medir = () => {
      const botao = trilho.current?.querySelector<HTMLElement>('[data-ativa="1"]');
      setCapsula(botao ? { x: botao.offsetLeft, w: botao.offsetWidth } : null);
      botao?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    medir();
    window.addEventListener('resize', medir);
    const observador = typeof ResizeObserver !== 'undefined' && trilho.current
      ? new ResizeObserver(medir)
      : null;
    if (observador && trilho.current) observador.observe(trilho.current);
    return () => {
      window.removeEventListener('resize', medir);
      observador?.disconnect();
    };
  }, [pathname]);

  const aoClicarLogo = (e: React.MouseEvent<HTMLButtonElement>) => {
    (e.currentTarget as HTMLElement)?.blur();
    navigate('/home');
    if (isAdultUnlocked) { lockAdult(); return; }
    if (zerar.current) clearTimeout(zerar.current);
    const n = cliques + 1;
    setCliques(n);
    if (n >= 20) { setPedePin(true); setCliques(0); }
    zerar.current = setTimeout(() => setCliques(0), 3000);
  };

  const enviarPin = () => {
    if (pin === '0000') { unlockAdult(); setPedePin(false); }
    setPin('');
  };

  return (
    <>
      <header
        className={`barra-topo ${!isVisivel ? 'oculta' : ''}`}
        onFocus={() => setFocoDentro(true)}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocoDentro(false); }}
        role="banner"
        onMouseEnter={() => {
          hoverRef.current = true;
          if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
          }
          setMouseNoTopo(true);
        }}
        onMouseLeave={() => {
          hoverRef.current = false;
          if (timerRef.current) clearTimeout(timerRef.current);
          timerRef.current = setTimeout(() => {
            setMouseNoTopo(false);
            timerRef.current = null;
          }, 300);
        }}
      >
        <button className="barra-logo" onClick={aoClicarLogo} aria-label="CinePlay+ — início">
          <img
            src={`${import.meta.env.BASE_URL}icons/logo-cineplay-plus.png`}
            alt="CinePlay+"
            className="barra-logo-img"
            draggable={false}
          />
          {isAdultUnlocked && <em className="adult-badge">+18</em>}
        </button>

        <nav
          className="barra-abas"
          ref={trilho}
          aria-label="Seções"
          onMouseLeave={() => setHoverCapsula(null)}
        >
          {hoverCapsula && (
            <span
              className="barra-capsula-hover"
              style={{ transform: `translate3d(${hoverCapsula.x}px, 0, 0)`, width: hoverCapsula.w }}
              aria-hidden="true"
            />
          )}
          {capsula && (
            <span
              className="barra-capsula"
              style={{ transform: `translate3d(${capsula.x}px, 0, 0)`, width: capsula.w }}
              aria-hidden="true"
            />
          )}
          {ABAS.map((a, i) => {
            const isAtiva = ativa(a, pathname);
            return (
              <button
                key={a.rota}
                className={`${isAtiva ? 'on' : ''} ${a.destacada ? 'destacada' : ''}`}
                data-ativa={isAtiva ? '1' : '0'}
                onMouseEnter={(e) => {
                  const el = e.currentTarget;
                  setHoverCapsula({ x: el.offsetLeft, w: el.offsetWidth });
                }}
                onClick={(e) => {
                  navigate(a.rota);
                  (e.currentTarget as HTMLElement)?.blur();
                }}
                title={`${a.rotulo} (Alt+${i + 1})`}
              >
                <span className="barra-aba-icone" aria-hidden="true">{a.icone(isAtiva)}</span>
                <span className="barra-aba-texto">{a.rotulo}</span>
                {a.destacada && <span className="barra-aba-dot" aria-hidden="true" />}
              </button>
            );
          })}
        </nav>

        <div className="barra-direita">
          {radio.radio && radio.estado !== 'erro' && (
            <div className="barra-radio" title={radio.radio.nome}>
              <button
                className="barra-radio-nome"
                onClick={(e) => {
                  (e.currentTarget as HTMLElement)?.blur();
                  navigate('/radios');
                }}
              >
                <span className="equalizador"><i /><i /><i /></span>
                <span>{radio.radio.nome}</span>
              </button>
              <button className="barra-radio-parar" onClick={pararRadio} aria-label="Parar a rádio">■</button>
            </div>
          )}
          <a
            className="barra-discord"
            href="https://discord.gg/BrWbQQhfh7"
            target="_blank"
            rel="noreferrer noopener"
            title="Comunidade no Discord"
            aria-label="Comunidade no Discord"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M20.317 4.369A19.79 19.79 0 0 0 16.558 3c-.164.293-.355.686-.487.998a18.27 18.27 0 0 0-4.14 0A12.6 12.6 0 0 0 11.437 3a19.74 19.74 0 0 0-3.76 1.369C3.29 10.02 2.24 15.53 2.76 20.96a19.9 19.9 0 0 0 5.99 3.04c.484-.66.915-1.362 1.286-2.1a12.9 12.9 0 0 1-2.025-.973c.17-.124.336-.254.496-.388 3.9 1.79 8.12 1.79 11.973 0 .162.134.328.264.497.388-.647.38-1.325.706-2.03.974.372.737.802 1.439 1.286 2.099a19.86 19.86 0 0 0 5.994-3.04c.6-6.28-1.06-11.74-4.91-16.59ZM9.68 17.65c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.951-2.42 2.157-2.42 1.213 0 2.18 1.096 2.157 2.42 0 1.334-.951 2.42-2.157 2.42Zm7.64 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.951-2.42 2.157-2.42 1.213 0 2.18 1.096 2.157 2.42 0 1.334-.944 2.42-2.157 2.42Z" />
            </svg>
          </a>
          <button
            className="barra-busca-mobile"
            onClick={(e) => {
              (e.currentTarget as HTMLElement)?.blur();
              navigate('/busca');
            }}
            title="Buscar (Alt+1)"
            aria-label="Buscar"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </button>
          <button
            className={`barra-engrenagem ${pathname === '/ajustes' ? 'on' : ''}`}
            onClick={(e) => {
              (e.currentTarget as HTMLElement)?.blur();
              navigate('/ajustes');
            }}
            title="Ajustes (Alt+8)"
            aria-label="Ajustes"
          >
            <svg viewBox="0 0 24 24" {...sfStroke}>
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
            </svg>
          </button>
          <MenuPerfil />
          <time className="barra-relogio">{hora}</time>
        </div>
      </header>

      {pedePin && (
        <div className="pin-modal-backdrop" onClick={() => setPedePin(false)}>
          <div className="pin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pin-modal-header">
              <h2>Modo Adulto (+18)</h2>
              <p>Digite o PIN para desbloquear</p>
            </div>
            <div className="pin-modal-content">
              <input
                type="password" inputMode="numeric" pattern="[0-9]*" maxLength={4} placeholder="••••"
                value={pin} className="pin-input" autoFocus
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                onKeyDown={(e) => { if (e.key === 'Enter' && pin.length === 4) enviarPin(); }}
              />
            </div>
            <div className="pin-modal-actions">
              <button className="cancel-btn" onClick={() => { setPedePin(false); setPin(''); }}>Cancelar</button>
              <button className="unlock-btn" onClick={enviarPin} disabled={pin.length !== 4}>Desbloquear</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
});
