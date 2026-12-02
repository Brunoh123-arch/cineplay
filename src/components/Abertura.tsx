/**
 * Abertura animada oficial do CinePlay com fundo transparente (estilo PNG).
 *
 * Exibe apenas a animação 3D flutuando sobre o site, sem botões de pular,
 * sem textos e sem barras de progresso.
 */
import { useEffect, useRef, useState } from 'react';
import './Abertura.css';

const VIDEO_SRC = `${import.meta.env.BASE_URL}abertura/cineplay-abertura.mp4`;
const SAIDA_MS = 320;

function ehDispositivoMovel(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth <= 768 || (window.matchMedia('(pointer: coarse)').matches && window.innerHeight <= 600);
}

export function Abertura() {
  const [saindo, setSaindo] = useState(false);
  const [fim, setFim] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const encerradoRef = useRef(false);

  const encerrar = () => {
    if (encerradoRef.current) return;
    encerradoRef.current = true;
    setSaindo(true);
    window.setTimeout(() => setFim(true), SAIDA_MS);
  };

  useEffect(() => {
    if (fim) return;
    const v = videoRef.current;
    if (!v) return;

    // No celular inicia mudo para garantir autoplay imediato pelo navegador
    if (ehDispositivoMovel()) {
      v.muted = true;
    }

    const prom = v.play();
    if (prom !== undefined) {
      prom.catch(() => {
        v.muted = true;
        v.play().catch(() => {
          encerrar();
        });
      });
    }

    // Timeout de segurança caso o vídeo falhe ou demore
    const timerSeguranca = window.setTimeout(encerrar, 4800);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        encerrar();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timerSeguranca);
      window.removeEventListener('keydown', onKey);
    };
  }, [fim]);

  if (fim) return null;

  return (
    <div
      className={`abertura ${saindo ? 'saindo' : ''}`}
      onClick={encerrar}
      role="presentation"
      aria-label="CinePlay"
    >
      <video
        ref={videoRef}
        className="abertura-video"
        src={VIDEO_SRC}
        playsInline
        webkit-playsinline="true"
        x5-playsinline="true"
        autoPlay
        preload="auto"
        disablePictureInPicture
        onEnded={encerrar}
      />
    </div>
  );
}
