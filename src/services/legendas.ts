/**
 * Legendas externas de filmes e séries, pelo OpenSubtitles.
 *
 * O serviço é o addon público do Stremio para o OpenSubtitles
 * (opensubtitles-v3.strem.io): sem chave, sem cadastro, com CORS aberto, e
 * entrega o arquivo já em UTF-8. Só entende IMDb, então o id do TMDB que o
 * título já traz passa por `vod/imdb/` (gerar_imdb.py), em fragmentos de uns
 * 8 KB — baixa-se o fragmento do título aberto, nunca o mapa inteiro.
 *
 * Nada é baixado antes da hora: abrir um título custa uma lista de ~30 KB, e
 * o arquivo .srt (~40 KB) só vem quando a pessoa escolhe uma legenda.
 */

import { linkFilmes } from './listas';
import { imdbIdDe, melhorMatch } from './tmdbService';

const OPENSUBTITLES = 'https://opensubtitles-v3.strem.io/subtitles';
const FRAGMENTOS = 100;

/** Idiomas oferecidos, na ordem em que aparecem, e quantas versões de cada. */
const IDIOMAS: { codigo: string; rotulo: string; limite: number }[] = [
  { codigo: 'pob', rotulo: 'Português (Brasil)', limite: 8 },
  { codigo: 'por', rotulo: 'Português (Portugal)', limite: 4 },
  { codigo: 'eng', rotulo: 'Inglês', limite: 3 },
  { codigo: 'spa', rotulo: 'Espanhol', limite: 2 },
];

export interface LegendaOpcao {
  id: string;
  idioma: string;
  rotulo: string;
  url: string;
}

export interface Fala {
  inicio: number;
  fim: number;
  texto: string;
}

const fragmentos = new Map<string, Promise<Map<number, string>>>();
const listas = new Map<string, Promise<LegendaOpcao[]>>();
const arquivos = new Map<string, Promise<Fala[]>>();

function fragmentoDe(tipo: 'f' | 's', tmdb: number): Promise<Map<number, string>> {
  // Sem endereço de filmes não há mapa de imdb para pedir.
  const VOD = linkFilmes();
  if (!VOD) return Promise.resolve(new Map<number, string>());
  const arquivoDoFragmento = `${tipo}-${String(tmdb % FRAGMENTOS).padStart(2, '0')}`;
  // Chave com o endereço: trocar de lista não reaproveita o mapa da anterior.
  const nome = `${VOD}${arquivoDoFragmento}`;
  let pronto = fragmentos.get(nome);
  if (!pronto) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    pronto = fetch(`${VOD}imdb/${arquivoDoFragmento}.txt`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.text() : ''))
      .then((texto) => {
        const mapa = new Map<number, string>();
        for (const linha of texto.split('\n')) {
          const [id, imdb] = linha.split('\t');
          if (id && imdb) mapa.set(Number(id), imdb.trim());
        }
        return mapa;
      })
      .catch(() => new Map<number, string>())
      .finally(() => clearTimeout(timer));
    // Falha de rede não pode ficar guardada: a próxima abertura tenta de novo.
    pronto.then((m) => { if (!m.size) fragmentos.delete(nome); });
    fragmentos.set(nome, pronto);
  }
  return pronto;
}

/** Pontua releases de legenda para priorizar cópias de streaming (WEB-DL/BluRay) e evitar CAM/TS fora de sincronia. */
function pontuarRelease(texto: string): number {
  const t = texto.toLowerCase();
  let pontos = 0;
  if (/(web[-_. ]?dl|webrip|nf|netflix|amzn|amazon|dsnp|disney|hmax|max|atvp|hulu)/i.test(t)) pontos += 40;
  if (/(bluray|blu[-_. ]?ray|bdrip|brrip|remux)/i.test(t)) pontos += 30;
  if (/(1080p|2160p|4k|720p)/i.test(t)) pontos += 15;
  if (/(x264|x265|h264|h265|hevc)/i.test(t)) pontos += 5;
  // Penaliza fortemente gravações de cinema, cortes alternativos e versões com FPS diferente
  if (/(cam|hdcam|ts|telesync|hdts|telecine|screener|dvdscr|workprint|r5|trailer)/i.test(t)) pontos -= 100;
  if (/(extended|unrated|director.?s|cut|remastered|imax)/i.test(t)) pontos -= 15;
  if (/(dvdrip|hdtv|pal|25fps)/i.test(t)) pontos -= 20;
  return pontos;
}

/** As legendas do título, do melhor idioma e melhor sincronia para o pior. Vazio quando não há. */
export function buscarLegendas(
  tmdbId: number | undefined,
  serie: boolean,
  temporada = 0,
  episodio = 0,
  titulo?: string,
): Promise<LegendaOpcao[]> {
  const chaveTitulo = (titulo || '').trim().toLowerCase();
  if (!tmdbId && !chaveTitulo) return Promise.resolve([]);
  const chave = `${serie ? 's' : 'f'}|${tmdbId || chaveTitulo}|${temporada}|${episodio}`;
  let pronta = listas.get(chave);
  if (!pronta) {
    pronta = (async () => {
      let id = tmdbId;
      if (!id && titulo) {
        const achado = await melhorMatch(titulo, serie ? 'tv' : 'movie');
        id = achado?.resultado.id;
      }
      if (!id) return [];

      // Tenta o mapa estático rápido e, se falhar ou não conter o título, busca direto no TMDB oficial
      const doMapa = (await fragmentoDe(serie ? 's' : 'f', id)).get(id);
      const imdb = doMapa || (await imdbIdDe(id, serie));
      if (!imdb) return [];

      const alvo = serie && temporada > 0
        ? `series/${imdb}:${temporada}:${episodio}` : `movie/${imdb}`;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      const r = await fetch(`${OPENSUBTITLES}/${alvo}.json`, { signal: ctrl.signal }).finally(() => clearTimeout(timer));
      if (!r.ok) return [];
      const json = await r.json() as { subtitles?: Record<string, unknown>[] };
      const saida: LegendaOpcao[] = [];
      for (const idioma of IDIOMAS) {
        const doIdioma = (json.subtitles ?? [])
          .filter((s) => s.lang === idioma.codigo && s.url)
          .sort((a, b) => {
            const ra = `${a.releaseGroup ?? ''} ${a.releaseFormat ?? ''} ${a.url ?? ''}`;
            const rb = `${b.releaseGroup ?? ''} ${b.releaseFormat ?? ''} ${b.url ?? ''}`;
            return pontuarRelease(rb) - pontuarRelease(ra);
          });
        doIdioma.slice(0, idioma.limite).forEach((s, i) => {
          const versao = String(s.releaseGroup || s.releaseFormat || '').trim();
          saida.push({
            id: `${idioma.codigo}-${s.id ?? i}`,
            idioma: idioma.codigo,
            rotulo: `${idioma.rotulo} · ${versao || `Versão ${i + 1}`}`,
            url: String(s.url),
          });
        });
      }
      return saida;
    })().catch(() => []);
    // Lista vazia por falha não fica guardada; vazia de verdade custa pouco.
    pronta.then((l) => { if (!l.length) setTimeout(() => listas.delete(chave), 60_000); });
    listas.set(chave, pronta);
  }
  return pronta;
}

const TEMPO = /(\d+):(\d{2}):(\d{2})[,.](\d{1,3})/;

function segundos(texto: string): number {
  const m = TEMPO.exec(texto);
  if (!m) return NaN;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0')) / 1000;
}

function limparTextoLegenda(bruto: string): string {
  return bruto
    .replace(/\{\\[^}]*\}/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .trim();
}

/** SRT (ou o que o servidor mandar em VTT) em falas limpas e ordenadas por tempo. */
export function lerLegenda(texto: string): Fala[] {
  const falas: Fala[] = [];
  const blocos = texto.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n{2,}/);
  for (const bloco of blocos) {
    const linhas = bloco.split('\n');
    const i = linhas.findIndex((l) => l.includes('-->'));
    if (i < 0) continue;
    const [de, ate] = linhas[i].split('-->');
    const inicio = segundos(de);
    const fim = segundos(ate);
    if (Number.isNaN(inicio) || Number.isNaN(fim) || fim <= inicio) continue;
    const fala = limparTextoLegenda(linhas.slice(i + 1).join('\n'));
    if (fala) falas.push({ inicio, fim, texto: fala });
  }
  return falas.sort((a, b) => a.inicio - b.inicio);
}

export function carregarLegenda(opcao: LegendaOpcao): Promise<Fala[]> {
  let pronto = arquivos.get(opcao.url);
  if (!pronto) {
    pronto = fetch(opcao.url)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text(); })
      .then(lerLegenda);
    pronto.catch(() => arquivos.delete(opcao.url));
    arquivos.set(opcao.url, pronto);
  }
  return pronto;
}

const IDIOMA_GUARDADO = 'legenda-idioma';
const ATRASO_PREFIXO = 'cineplay-legenda-atraso::';

/** O idioma que a pessoa escolheu da última vez; padrão 'pob' (Português Brasil); '' é "desligadas". */
export function idiomaGuardado(): string {
  try {
    const val = localStorage.getItem(IDIOMA_GUARDADO);
    return val !== null ? val : 'pob';
  } catch {
    return 'pob';
  }
}

export function guardarIdioma(codigo: string): void {
  try { localStorage.setItem(IDIOMA_GUARDADO, codigo); } catch { /* sem armazenamento: só não lembra */ }
}

export function atrasoGuardado(chaveTitulo: string): number {
  try {
    const v = Number(localStorage.getItem(`${ATRASO_PREFIXO}${chaveTitulo}`));
    return Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
}

export function guardarAtraso(chaveTitulo: string, segundosAtraso: number): void {
  try {
    const chave = `${ATRASO_PREFIXO}${chaveTitulo}`;
    if (Math.abs(segundosAtraso) < 0.01) localStorage.removeItem(chave);
    else localStorage.setItem(chave, String(Math.round(segundosAtraso * 100) / 100));
  } catch { /* ignora */ }
}
