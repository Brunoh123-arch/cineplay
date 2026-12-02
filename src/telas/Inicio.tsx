/**
 * Início: o título sob o ponteiro em destaque no alto (com ações rápidas),
 * CineMood (roleta inteligente por clima), Continue assistindo, Recomendações
 * personalizadas por perfil, Ao vivo agora, Favoritos e Em Alta no CinePlay.
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Abertura } from '../components/Abertura';
import { BarraTopo } from '../components/BarraTopo';
import { CineMood } from '../components/CineMood';
import { CartaoCapa, CartaoLargo, Fileira, Heroi, SemLista } from '../components/Telas';
import { useCanais } from '../hooks/useCanais';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useListas } from '../services/listas';
import { lista as listaAndamento } from '../services/continuar';
import { getCurrentProgram, onEPGUpdate } from '../services/epgService';
import { destaques, type FilaDestaque, type ItemDestaque } from '../services/vodService';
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
  const [filas, setFilas] = useState<FilaDestaque[]>([]);
  const [favoritos] = useLocalStorage<string[]>('tv-favorites', []);
  const [tic, tique] = useState(0);
  const [sob, setSob] = useState<ItemDestaque | null>(null);
  const [vodFav, setVodFav] = useState(vodFavoritos);
  const [andamento, setAndamento] = useState(listaAndamento);

  useEffect(() => { void destaques().then(setFilas); }, []);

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

  const sortearDestaque = () => {
    if (!todosVod.length) return;
    const outros = todosVod.filter((i) => i.titulo !== itemHeroi?.titulo);
    const base = outros.length ? outros : todosVod;
    setSob(base[Math.floor(Math.random() * base.length)]);
  };

  return (
    <div className="tela tela-com-barra">
      <Abertura />
      <BarraTopo />
      <Heroi
        item={heroi}
        acoes={itemHeroi ? (
          <>
            <button type="button" className="heroi-btn-play" onClick={() => abrirVod(itemHeroi)}>
              ▶ Assistir agora
            </button>
            <button
              type="button"
              className={`heroi-btn-sec ${heroiNosFav ? 'ativo' : ''}`}
              onClick={() => alternarVodFav(itemHeroi)}
            >
              {heroiNosFav ? '✓ Na minha lista' : '+ Minha lista'}
            </button>
            {todosVod.length > 1 && (
              <button type="button" className="heroi-btn-sec" onClick={sortearDestaque} title="Trocar destaque">
                🎲 Outro destaque
              </button>
            )}
          </>
        ) : undefined}
      />

      <CineMood
        itensVod={todosVod}
        canaisNoAr={noAr}
        aoAbrirVod={abrirVod}
        aoAbrirCanal={abrirCanal}
        aoDestacarVod={setSob}
        modoKids={perfil.kids}
      />

      {!links.canais && <SemLista tipo="canais" />}
      {!links.filmes && <SemLista tipo="filmes" />}

      {andamento.length > 0 && (
        <Fileira titulo={`Continue assistindo · ${perfil.nome}`}>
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
          titulo={perfil.kids ? `Seleção Kids para ${perfil.nome}` : `Escolhido para ${perfil.nome}`}
          aoVerTodos={() => navigate('/movies')}
          rotuloVerTodos="Explorar catálogo"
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
        <Fileira titulo="Ao vivo agora" aoVerTodos={() => navigate('/tv')} rotuloVerTodos="Abrir Ao vivo">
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
        <Fileira titulo="Canais favoritos" aoVerTodos={() => navigate('/favoritos')}>
          {favCanais.map((c) => (
            <CartaoLargo key={c.id} titulo={c.name} logo={c.logo}
              linha={getCurrentProgram(c.id)?.current?.title ?? c.category}
              aoAbrir={() => abrirCanal(c)} />
          ))}
        </Fileira>
      )}

      {vodFav.length > 0 && (
        <Fileira titulo={`Minha lista · ${perfil.nome}`} aoVerTodos={() => navigate('/favoritos')}>
          {vodFav.slice(0, 20).map((i) => (
            <CartaoCapa key={`${i.tipo}${i.titulo}${i.ano}`} titulo={i.titulo} capa={i.capa}
              rotulo={ROTULO_TIPO[i.tipo]} aoAbrir={() => abrirVod(i)} aoPassar={() => setSob(i)} />
          ))}
        </Fileira>
      )}

      {filas.map((fila, idxFila) => (
        <Fileira key={fila.titulo} titulo={idxFila === 0 ? `🔥 Em Alta no CinePlay · ${fila.titulo}` : fila.titulo} aoVerTodos={() => navigate('/movies')} rotuloVerTodos="Abrir On Demand">
          {fila.itens.map((i, idxItem) => (
            <CartaoCapa
              key={`${i.tipo}${i.titulo}${i.ano}`}
              titulo={i.titulo}
              capa={i.capa}
              rotulo={i.ano || ROTULO_TIPO[i.tipo]}
              aoAbrir={() => abrirVod(i)}
              aoPassar={() => setSob(i)}
              extra={idxFila === 0 && idxItem < 10 ? <span className="cartao-capa-rank">#{idxItem + 1}</span> : undefined}
            />
          ))}
        </Fileira>
      ))}
    </div>
  );
}
