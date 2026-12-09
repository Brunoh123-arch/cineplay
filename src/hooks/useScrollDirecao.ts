import { useEffect, useState } from 'react';

/**
 * `true` quando a pessoa está rolando a página para baixo (esconde as tabs);
 * volta a `false` assim que rola para cima ou volta perto do topo.
 */
export function useScrollDirecao(): boolean {
  const [escondida, setEscondida] = useState(false);

  useEffect(() => {
    let ultimoY = window.scrollY;
    let acumulado = 0;
    let quadro = 0;

    const atualizar = () => {
      quadro = 0;
      const y = Math.max(0, window.scrollY);
      const delta = y - ultimoY;
      ultimoY = y;

      if (y <= 64) {
        acumulado = 0;
        setEscondida(false);
        return;
      }
      // Soma o deslocamento na mesma direção; troca de direção zera a conta.
      acumulado = Math.sign(delta) === Math.sign(acumulado) ? acumulado + delta : delta;
      if (acumulado > 10) setEscondida(true);
      else if (acumulado < -6) setEscondida(false);
    };

    const aoRolar = () => {
      if (!quadro) quadro = window.requestAnimationFrame(atualizar);
    };

    window.addEventListener('scroll', aoRolar, { passive: true });
    return () => {
      window.removeEventListener('scroll', aoRolar);
      if (quadro) window.cancelAnimationFrame(quadro);
    };
  }, []);

  return escondida;
}
