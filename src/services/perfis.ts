/**
 * Sistema de Perfis do CinePlay ("Quem está assistindo?") + Modo Kids.
 *
 * Cada perfil tem seu próprio histórico ("Continue assistindo") e favoritos VOD,
 * com suporte a Modo Kids (bloqueia modo adulto e prioriza conteúdo livre/infantil).
 */
import { useSyncExternalStore } from 'react';

export interface Perfil {
  id: string;
  nome: string;
  cor: string;
  emoji: string;
  kids: boolean;
}

const CHAVE_PERFIS = 'cineplay-perfis-v1';
const CHAVE_ATIVO = 'cineplay-perfil-ativo-v1';
const CHAVE_ESCOLHIDO_SESSAO = 'cineplay-perfil-escolhido-sessao';
const EVENTO = 'cineplay-perfil-mudou';

export const CORES_AVATAR = [
  '#2c2c34',
  '#0a84ff',
  '#3a3a44',
  '#5e5ce6',
  '#30d158',
  '#636366',
];

export const EMOJIS_AVATAR = ['P', 'K', 'C', 'M', 'A', 'L', 'G', 'R'];

const PERFIS_PADRAO: Perfil[] = [
  { id: 'principal', nome: 'Principal', cor: CORES_AVATAR[0], emoji: 'P', kids: false },
  { id: 'kids', nome: 'Kids', cor: CORES_AVATAR[1], emoji: 'K', kids: true },
];

let cachePerfis: Perfil[] | null = null;
let cacheAtivo: Perfil | null = null;

function carregarPerfis(): Perfil[] {
  if (cachePerfis) return cachePerfis;
  try {
    const raw = localStorage.getItem(CHAVE_PERFIS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        cachePerfis = parsed;
        return parsed;
      }
    }
  } catch { /* usa padrão */ }
  cachePerfis = PERFIS_PADRAO;
  return cachePerfis;
}

function salvarPerfis(lista: Perfil[]) {
  cachePerfis = lista;
  try {
    localStorage.setItem(CHAVE_PERFIS, JSON.stringify(lista));
  } catch { /* ignora cota */ }
  cacheAtivo = null;
  window.dispatchEvent(new Event(EVENTO));
}

export function listarPerfis(): Perfil[] {
  return carregarPerfis();
}

export function perfilAtivo(): Perfil {
  if (cacheAtivo) return cacheAtivo;
  const lista = carregarPerfis();
  let ativoId = 'principal';
  try {
    ativoId = localStorage.getItem(CHAVE_ATIVO) || lista[0].id;
  } catch { /* usa padrão */ }
  const encontrado = lista.find((p) => p.id === ativoId) ?? lista[0];
  cacheAtivo = encontrado;
  return encontrado;
}

export function perfilAtivoId(): string {
  return perfilAtivo().id;
}

export function ehModoKids(): boolean {
  return perfilAtivo().kids;
}

export function selecionarPerfil(id: string) {
  const lista = carregarPerfis();
  const alvo = lista.find((p) => p.id === id);
  if (!alvo) return;
  try {
    localStorage.setItem(CHAVE_ATIVO, alvo.id);
    sessionStorage.setItem(CHAVE_ESCOLHIDO_SESSAO, '1');
  } catch { /* ignora */ }
  cacheAtivo = alvo;
  window.dispatchEvent(new Event(EVENTO));
}

export function criarPerfil(nome: string, kids: boolean, cor?: string, emoji?: string): Perfil {
  const lista = carregarPerfis();
  const id = `p-${Date.now().toString(36)}`;
  const novo: Perfil = {
    id,
    nome: nome.trim().slice(0, 18) || 'Novo Perfil',
    cor: cor || CORES_AVATAR[lista.length % CORES_AVATAR.length],
    emoji: emoji || (kids ? '🦁' : EMOJIS_AVATAR[lista.length % EMOJIS_AVATAR.length]),
    kids,
  };
  salvarPerfis([...lista, novo]);
  return novo;
}

export function removerPerfil(id: string) {
  const lista = carregarPerfis();
  if (lista.length <= 1 || id === 'principal') return;
  const nova = lista.filter((p) => p.id !== id);
  if (perfilAtivoId() === id) {
    try { localStorage.setItem(CHAVE_ATIVO, nova[0].id); } catch { /* ignora */ }
  }
  salvarPerfis(nova);
}

export function jaEscolheuNaSessao(): boolean {
  try {
    return sessionStorage.getItem(CHAVE_ESCOLHIDO_SESSAO) === '1';
  } catch {
    return true;
  }
}

export function marcarEscolhidoNaSessao() {
  try {
    sessionStorage.setItem(CHAVE_ESCOLHIDO_SESSAO, '1');
  } catch { /* ignora */ }
}

/** Retorna a chave de localStorage isolada para o perfil atual (mantém compatibilidade com o perfil principal). */
export function chaveDoPerfil(chaveBase: string): string {
  const id = perfilAtivoId();
  return id === 'principal' ? chaveBase : `${chaveBase}::${id}`;
}

export function aoMudarPerfil(fn: () => void): () => void {
  const porStorage = (e: StorageEvent) => {
    if (e.key === CHAVE_PERFIS || e.key === CHAVE_ATIVO) {
      cachePerfis = null;
      cacheAtivo = null;
      fn();
    }
  };
  window.addEventListener(EVENTO, fn);
  window.addEventListener('storage', porStorage);
  return () => {
    window.removeEventListener(EVENTO, fn);
    window.removeEventListener('storage', porStorage);
  };
}

export function usePerfilAtivo(): Perfil {
  return useSyncExternalStore(aoMudarPerfil, perfilAtivo, perfilAtivo);
}

export function usePerfis(): Perfil[] {
  return useSyncExternalStore(aoMudarPerfil, listarPerfis, listarPerfis);
}
