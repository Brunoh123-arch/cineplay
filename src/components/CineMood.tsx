import { useState } from 'react';
import type { ItemDestaque } from '../services/vodService';
import type { Channel } from '../types/channel';
import { ROTULO_TIPO } from '../telas/compartilhado';
import './CineMood.css';

interface CanalNoAr {
  canal: Channel;
  titulo: string;
  progresso: number;
}

type Clima = 'surpresa' | 'filme' | 'serie' | 'anime' | 'aovivo';

interface EscolhaMood {
  clima: Clima;
  vod?: ItemDestaque;
  aoVivo?: CanalNoAr;
}

const CLIMAS: { id: Clima; rotulo: string }[] = [
  { id: 'surpresa', rotulo: 'Me Surpreenda' },
  { id: 'filme', rotulo: 'Filmes' },
  { id: 'serie', rotulo: 'Séries' },
  { id: 'anime', rotulo: 'Animes & Doramas' },
  { id: 'aovivo', rotulo: 'Ao Vivo Agora' },
];

export function CineMood({
  itensVod,
  canaisNoAr,
  aoAbrirVod,
  aoAbrirCanal,
  aoDestacarVod,
  modoKids,
}: {
  itensVod: ItemDestaque[];
  canaisNoAr: CanalNoAr[];
  aoAbrirVod: (item: ItemDestaque) => void;
  aoAbrirCanal: (canal: Channel) => void;
  aoDestacarVod?: (item: ItemDestaque) => void;
  modoKids?: boolean;
}) {
  const [escolha, setEscolha] = useState<EscolhaMood | null>(null);

  const sortear = (clima: Clima) => {
    if (clima === 'aovivo') {
      if (!canaisNoAr.length) return;
      const pool = canaisNoAr.filter((c) => c.canal.id !== escolha?.aoVivo?.canal.id);
      const lista = pool.length ? pool : canaisNoAr;
      const sorteado = lista[Math.floor(Math.random() * lista.length)];
      setEscolha({ clima, aoVivo: sorteado });
      return;
    }

    let pool = itensVod;
    if (clima === 'filme') pool = itensVod.filter((i) => i.tipo === 'f');
    else if (clima === 'serie') pool = itensVod.filter((i) => i.tipo === 's');
    else if (clima === 'anime') pool = itensVod.filter((i) => i.tipo === 'a' || i.tipo === 'd');

    if (!pool.length) pool = itensVod;
    if (!pool.length) return;

    const semRepetir = pool.filter((i) => i.titulo !== escolha?.vod?.titulo);
    const base = semRepetir.length ? semRepetir : pool;
    const sorteado = base[Math.floor(Math.random() * base.length)];
    setEscolha({ clima, vod: sorteado });
    aoDestacarVod?.(sorteado);
  };

  if (!itensVod.length && !canaisNoAr.length) return null;

  return (
    <section className="cinemood" aria-label="Escolha rápida">
      <div className="cinemood-barra">
        <div className="cinemood-cabeca">
          <strong>Escolha rápida</strong>
          {modoKids && <span className="cinemood-kids">Modo Kids</span>}
        </div>
        <div className="cinemood-botoes">
          {CLIMAS.map((c) => {
            const desabilitado = c.id === 'aovivo' ? canaisNoAr.length === 0 : itensVod.length === 0;
            if (desabilitado) return null;
            return (
              <button
                key={c.id}
                type="button"
                className={`cinemood-pill ${escolha?.clima === c.id ? 'on' : ''}`}
                onClick={() => sortear(c.id)}
              >
                {c.rotulo}
              </button>
            );
          })}
        </div>
      </div>

      {escolha?.vod && (
        <div className="cinemood-resultado">
          <div className="cinemood-poster">
            {escolha.vod.capa ? (
              <img src={escolha.vod.capa} alt="" referrerPolicy="no-referrer" />
            ) : (
              <span>{escolha.vod.titulo.charAt(0)}</span>
            )}
          </div>
          <div className="cinemood-info">
            <span className="cinemood-tag">
              {ROTULO_TIPO[escolha.vod.tipo] ?? 'Título'}
              {escolha.vod.ano ? ` · ${escolha.vod.ano}` : ''}
            </span>
            <h3>{escolha.vod.titulo}</h3>
            <div className="cinemood-acoes">
              <button type="button" className="heroi-btn-play" onClick={() => aoAbrirVod(escolha.vod!)}>
                Assistir
              </button>
              <button type="button" className="heroi-btn-sec" onClick={() => sortear(escolha.clima)}>
                Outro
              </button>
              <button type="button" className="cinemood-fechar" onClick={() => setEscolha(null)} aria-label="Fechar">
                ×
              </button>
            </div>
          </div>
        </div>
      )}

      {escolha?.aoVivo && (
        <div className="cinemood-resultado">
          <div className="cinemood-poster logo">
            {escolha.aoVivo.canal.logo ? (
              <img src={escolha.aoVivo.canal.logo} alt="" referrerPolicy="no-referrer" />
            ) : (
              <span>{escolha.aoVivo.canal.name.charAt(0)}</span>
            )}
          </div>
          <div className="cinemood-info">
            <span className="cinemood-tag vivo">AO VIVO</span>
            <h3>{escolha.aoVivo.canal.name}</h3>
            <p>{escolha.aoVivo.titulo}</p>
            <div className="cinemood-acoes">
              <button type="button" className="heroi-btn-play" onClick={() => aoAbrirCanal(escolha.aoVivo!.canal)}>
                Assistir canal
              </button>
              <button type="button" className="heroi-btn-sec" onClick={() => sortear('aovivo')}>
                Próximo canal
              </button>
              <button type="button" className="cinemood-fechar" onClick={() => setEscolha(null)} aria-label="Fechar">
                ×
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
