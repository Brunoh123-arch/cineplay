/**
 * Converte emojis Unicode renderizados no DOM para imagens oficiais Apple Color Emoji
 * (emoji-datasource-apple 64px Retina), garantindo visual idêntico ao iOS/macOS
 * também no Windows, Linux e Android.
 */

const CDN_APPLE_EMOJI = 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64';

const TAGS_IGNORADAS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'INPUT',
  'TEXTAREA',
  'SELECT',
  'OPTION',
  'CODE',
  'PRE',
  'SVG',
  'TITLE',
]);

// Captura sequências de emoji (incl. variação FE0F, tons de pele e ZWJ), ignorando dígitos/símbolos simples.
const REGEX_EMOJI = /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*)/gu;

function paraHexCodepoint(emoji: string, removerFe0f = false): string {
  const cps: string[] = [];
  for (const ch of Array.from(emoji)) {
    const cp = ch.codePointAt(0);
    if (cp == null) continue;
    if (removerFe0f && cp === 0xfe0f) continue;
    cps.push(cp.toString(16));
  }
  return cps.join('-');
}

function criarImgAppleEmoji(emoji: string): HTMLImageElement {
  const hexComFe0f = paraHexCodepoint(emoji, false);
  const hexSemFe0f = paraHexCodepoint(emoji, true);
  const img = document.createElement('img');
  img.className = 'apple-emoji';
  img.alt = emoji;
  img.draggable = false;
  img.decoding = 'async';
  img.loading = 'lazy';
  img.src = `${CDN_APPLE_EMOJI}/${hexSemFe0f || hexComFe0f}.png`;

  let tentouAlternativo = false;
  img.onerror = () => {
    if (!tentouAlternativo && hexComFe0f !== hexSemFe0f) {
      tentouAlternativo = true;
      img.src = `${CDN_APPLE_EMOJI}/${hexComFe0f}.png`;
      return;
    }
    // Fallback limpo: devolve o caractere original se não existir PNG
    img.replaceWith(document.createTextNode(emoji));
  };
  return img;
}

function deveIgnorar(no: Node | null): boolean {
  let atual: Node | null = no;
  while (atual) {
    if (atual.nodeType === Node.ELEMENT_NODE) {
      const el = atual as HTMLElement;
      if (TAGS_IGNORADAS.has(el.tagName)) return true;
      if (el.isContentEditable) return true;
      if (el.dataset?.noAppleEmoji === '1') return true;
    }
    atual = atual.parentNode;
  }
  return false;
}

function processarNoTexto(textNode: Text): void {
  const texto = textNode.nodeValue;
  if (!texto || !REGEX_EMOJI.test(texto)) return;
  REGEX_EMOJI.lastIndex = 0;

  if (deveIgnorar(textNode.parentNode)) return;

  const frag = document.createDocumentFragment();
  let ultimoIndice = 0;
  let match: RegExpExecArray | null;

  while ((match = REGEX_EMOJI.exec(texto)) !== null) {
    const inicio = match.index;
    const emoji = match[0];
    if (inicio > ultimoIndice) {
      frag.appendChild(document.createTextNode(texto.slice(ultimoIndice, inicio)));
    }
    frag.appendChild(criarImgAppleEmoji(emoji));
    ultimoIndice = inicio + emoji.length;
  }

  if (ultimoIndice < texto.length) {
    frag.appendChild(document.createTextNode(texto.slice(ultimoIndice)));
  }

  textNode.parentNode?.replaceChild(frag, textNode);
}

function varrerArvore(raiz: Node): void {
  if (raiz.nodeType === Node.TEXT_NODE) {
    processarNoTexto(raiz as Text);
    return;
  }
  if (raiz.nodeType !== Node.ELEMENT_NODE && raiz.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
  if (deveIgnorar(raiz)) return;

  const walker = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  const textos: Text[] = [];
  let atual = walker.nextNode();
  while (atual) {
    const val = atual.nodeValue;
    if (val && REGEX_EMOJI.test(val)) {
      REGEX_EMOJI.lastIndex = 0;
      textos.push(atual as Text);
    }
    atual = walker.nextNode();
  }
  for (const t of textos) processarNoTexto(t);
}

export function iniciarEmojisApple(): () => void {
  if (typeof document === 'undefined' || !document.body) return () => {};

  varrerArvore(document.body);

  const observer = new MutationObserver((mutacoes) => {
    for (const m of mutacoes) {
      if (m.type === 'characterData' && m.target.nodeType === Node.TEXT_NODE) {
        processarNoTexto(m.target as Text);
      } else if (m.type === 'childList') {
        m.addedNodes.forEach((no) => varrerArvore(no));
      }
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });

  return () => observer.disconnect();
}
