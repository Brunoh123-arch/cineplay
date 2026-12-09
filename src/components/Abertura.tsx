/**
 * Abertura animada oficial CinePlay+ (CSS 60fps sobre a nova logo).
 * Exibe 1 vez por sessão com zoom cinematográfico estilo Apple TV+ e fade suave.
 */
import { useEffect, useRef, useState } from 'react';
import './Abertura.css';

const LOGO_SRC = `${import.meta.env.BASE_URL}icons/logo-cineplay-plus.png`;
const DURACAO_MS = 1650;
const SAIDA_MS = 380;
const CHAVE_SESSAO = 'cineplay-plus-abertura-v1';

export function Abertura() {
  const [saindo, setSaindo] = useState(false);
  const [fim, setFim] = useState(() => {
    try {
      return sessionStorage.getItem(CHAVE_SESSAO) === '1';
    } catch {
      return false;
    }
  });
  const encerradoRef = useRef(false);

  const encerrar = () => {
    if (encerradoRef.current) return;
    encerradoRef.current = true;
    try { sessionStorage.setItem(CHAVE_SESSAO, '1'); } catch { /* ignore */ }
    setSaindo(true);
    window.setTimeout(() => setFim(true), SAIDA_MS);
  };

  useEffect(() => {
    if (fim) return;
    const timer = window.setTimeout(encerrar, DURACAO_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') encerrar();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [fim]);

  if (fim) return null;

  return (
    <div
      className={`abertura ${saindo ? 'saindo' : ''}`}
      onClick={encerrar}
      role="presentation"
      aria-label="CinePlay+"
    >
      <img
        src={LOGO_SRC}
        alt="CinePlay+"
        className="abertura-logo"
        draggable={false}
      />
    </div>
  );
}
