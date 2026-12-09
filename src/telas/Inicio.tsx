/**
 * Início: o título sob o ponteiro em destaque no alto (com ações rápidas),
 * CineMood (roleta inteligente por clima), Continue assistindo, Recomendações
 * personalizadas por perfil, Ao vivo agora, Favoritos e Em Alta no CinePlay.
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Abertura } from '../components/Abertura';
import { BarraTopo } from '../components/BarraTopo';
import { CartaoCapa, CartaoLargo, FileiraSkeleton, Fileira, Heroi, SemLista } from '../components/Telas';
import { useCanais } from '../hooks/useCanais';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useListas } from '../services/listas';
import { lista as listaAndamento } from '../services/continuar';
import { getCurrentProgram, onEPGUpdate } from '../services/epgService';
import { destaques, destaquesEmMemoria, type FilaDestaque, type ItemDestaque } from '../services/vodService';
import { ROTULO_TIPO, useAbrirVod, useHeroiVod } from './compartilhado';
import { CHAVE_AO_INICIAR } from './Ajustes';
import { alternar as alternarVodFav, aoMudar as aoMudarVodFav, contem as contemVodFav, lista as vodFavoritos } from '../services/vodFavoritos';
import { usePerfilAtivo } from '../services/perfis';
import type { Channel } from '../types/channel';

/** Quantos cartões "Ao vivo agora" cabem numa fileira. */
const AO_VIVO_MAX = 30;

export function Inicio() {
  const navigate = useNavigate();
  const abrirVod = useAbrirVod();
  const perfil = usePerfilAtivo();
  const canais = useCanais();
  const links = useListas();
  const [filas, setFilas] = useState<FilaDestaque[]>(() => destaquesEmMemoria() ?? []);
  const [carregandoFilas, setCarregandoFilas] = useState(() => !destaquesEmMemoria());
  const [favoritos] = useLocalStorage<string[]>('tv-favorites', []);
  const [tic, tique] = useState(0);
  const [sob, setSob] = useState<ItemDestaque | null>(null);
  const [vodFav, setVodFav] = useState(vodFavoritos);
  const [andamento, setAndamento] = useState(listaAndamento);

  useEffect(() => {
    let vivo = true;
    void destaques().then((f) => {
      if (!vivo) return;
      setFilas(f);
      setCarregandoFilas(false);
    });
    return () => { vivo = false; };
  }, []);

  // Reage instantaneamente ao trocar de perfil na barra do topo.
  useEffect(() => {
    setVodFav(vodFavoritos());
    setAndamento(listaAndamento());
  }, [perfil.id]);

  // Ajustes > Ao iniciar > último canal: só na entrada da visita, para o botão
  // Início continuar levando ao Início.
  useEffect(() => {
    if (sessionStorage.getItem('saimo-entrada')) return;
    sessionStorage.setItem('saimo-entrada', '1');
    try {
      const ao = JSON.parse(localStorage.getItem(CHAVE_AO_INICIAR) || '"inicio"');
      if (ao === 'ultimo' && localStorage.getItem('tv-last-channel')) navigate('/tv', { replace: true });
    } catch { /* valor ilegível: fica no Início */ }
  }, [navigate]);
  useEffect(() => aoMudarVodFav(() => setVodFav(vodFavoritos())), []);
  // O programa no ar muda sozinho: redesenha quando o guia chega e a cada minuto.
  useEffect(() => {
    const parar = onEPGUpdate(() => tique((n) => n + 1));
    const id = window.setInterval(() => tique((n) => n + 1), 60_000);
    return () => { parar(); window.clearInterval(id); };
  }, []);

  const todosVod = useMemo(() => {
    const vistos = new Set<string>();
    const lista: ItemDestaque[] = [];
    for (const fila of filas) {
      for (const item of fila.itens) {
        const chave = `${item.tipo}:${item.titulo}:${item.ano || ''}`;
        if (!vistos.has(chave)) {
          vistos.add(chave);
          lista.push(item);
        }
      }
    }
    return lista;
  }, [filas]);

  // Recomendações dinâmicas baseadas no histórico e favoritos do perfil ativo
  const recomendados = useMemo(() => {
    if (!todosVod.length) return [];
    const jaVistos = new Set([
      ...andamento.map((a) => a.origem.titulo),
      ...vodFav.map((v) => v.titulo),
    ]);
    const contagemTipo: Record<string, number> = {};
    for (const a of andamento) contagemTipo[a.origem.tipo] = (contagemTipo[a.origem.tipo] || 0) + 2;
    for (const v of vodFav) contagemTipo[v.tipo] = (contagemTipo[v.tipo] || 0) + 1;

    const tipoPreferido = Object.entries(contagemTipo).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!tipoPreferido && !perfil.kids) return [];

    const pool = todosVod.filter((item) => {
      if (jaVistos.has(item.titulo)) return false;
      if (perfil.kids) return item.tipo === 'a' || item.tipo === 'f';
      return !tipoPreferido || item.tipo === tipoPreferido;
    });
    return pool.slice(0, 16);
  }, [todosVod, andamento, vodFav, perfil.kids]);

  const noAr = useMemo(() => {
    void tic; // o relógio do minuto: refaz a lista quando o programa no ar muda
    const lista: { canal: Channel; titulo: string; progresso: number }[] = [];
    for (const canal of canais) {
      if (lista.length >= AO_VIVO_MAX) break;
      const p = getCurrentProgram(canal.id);
      if (p?.current) lista.push({ canal, titulo: p.current.title, progresso: p.progress });
    }
    return lista;
  }, [canais, tic]);

  const favCanais = useMemo(
    () => favoritos.map((id) => canais.find((c) => c.id === id)).filter((c): c is Channel => !!c),
    [favoritos, canais]);

  const primeiro = filas[0]?.itens[0] ?? null;
  const itemHeroi = sob ?? primeiro;
  const heroi = useHeroiVod(itemHeroi);
  const heroiNosFav = itemHeroi ? contemVodFav(itemHeroi) : false;

  const abrirCanal = (c: Channel) => navigate(`/tv/${c.id}`);

  return (
    <div className="tela tela-com-barra tela-inicio-apple">
      <Abertura />
      <BarraTopo />
      <Heroi
        item={heroi}
        acoes={itemHeroi ? (
          <>
            <button type="button" className="heroi-btn-play" onClick={() => abrirVod(itemHeroi)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
              Assistir
            </button>
            <button
              type="button"
              className={`heroi-btn-sec ${heroiNosFav ? 'ativo' : ''}`}
              onClick={() => alternarVodFav(itemHeroi)}
            >
              {heroiNosFav ? 'Na minha lista' : '+ Minha lista'}
            </button>
          </>
        ) : undefined}
      />

      {!links.canais && <SemLista tipo="canais" />}
      {!links.filmes && <SemLista tipo="filmes" />}

      {andamento.length > 0 && (
        <Fileira titulo="Continue assistindo">
          {andamento.map((a) => (
            <CartaoCapa
              key={a.origem.titulo}
              titulo={a.origem.titulo}
              capa={a.origem.capa}
              rotulo={a.rotulo}
              progresso={a.fracao}
              aoAbrir={() => abrirVod(a.origem)}
              aoPassar={() => setSob(a.origem)}
            />
          ))}
        </Fileira>
      )}

      {recomendados.length > 0 && (
        <Fileira
          titulo={perfil.kids ? 'Para crianças' : 'Para você'}
          aoVerTodos={() => navigate('/movies')}
          rotuloVerTodos="Ver tudo"
        >
          {recomendados.map((i) => (
            <CartaoCapa
              key={`rec-${i.tipo}${i.titulo}${i.ano}`}
              titulo={i.titulo}
              capa={i.capa}
              rotulo={i.ano || ROTULO_TIPO[i.tipo]}
              aoAbrir={() => abrirVod(i)}
              aoPassar={() => setSob(i)}
            />
          ))}
        </Fileira>
      )}

      {noAr.length > 0 && (
        <Fileira titulo="Ao vivo" aoVerTodos={() => navigate('/tv')} rotuloVerTodos="Ver canais">
          {noAr.map(({ canal, titulo, progresso }) => (
            <CartaoLargo
              key={canal.id}
              titulo={canal.name}
              linha={titulo}
              logo={canal.logo}
              selo="AO VIVO"
              progresso={progresso}
              aoAbrir={() => abrirCanal(canal)}
            />
          ))}
        </Fileira>
      )}

      {favCanais.length > 0 && (
        <Fileira titulo="Canais favoritos" aoVerTodos={() => navigate('/favoritos')} rotuloVerTodos="Ver tudo">
          {favCanais.map((c) => (
            <CartaoLargo key={c.id} titulo={c.name} logo={c.logo}
              linha={getCurrentProgram(c.id)?.current?.title ?? c.category}
              aoAbrir={() => abrirCanal(c)} />
          ))}
        </Fileira>
      )}

      {vodFav.length > 0 && (
        <Fileira titulo="Minha lista" aoVerTodos={() => navigate('/favoritos')} rotuloVerTodos="Ver tudo">
          {vodFav.slice(0, 20).map((i) => (
            <CartaoCapa key={`${i.tipo}${i.titulo}${i.ano}`} titulo={i.titulo} capa={i.capa}
              rotulo={ROTULO_TIPO[i.tipo]} aoAbrir={() => abrirVod(i)} aoPassar={() => setSob(i)} />
          ))}
        </Fileira>
      )}

      {carregandoFilas && links.filmes && (
        <>
          <FileiraSkeleton />
          <FileiraSkeleton />
          <FileiraSkeleton largo />
        </>
      )}

      {filas.map((fila) => (
        <Fileira key={fila.titulo} titulo={fila.titulo} aoVerTodos={() => navigate('/movies')} rotuloVerTodos="Ver tudo">
          {fila.itens.map((i) => (
            <CartaoCapa
              key={`${i.tipo}${i.titulo}${i.ano}`}
              titulo={i.titulo}
              capa={i.capa}
              rotulo={i.ano || ROTULO_TIPO[i.tipo]}
              aoAbrir={() => abrirVod(i)}
              aoPassar={() => setSob(i)}
            />
          ))}
        </Fileira>
      ))}
    </div>
  );
}
