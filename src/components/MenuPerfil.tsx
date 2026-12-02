import { useEffect, useRef, useState } from 'react';
import {
  CORES_AVATAR,
  EMOJIS_AVATAR,
  criarPerfil,
  removerPerfil,
  selecionarPerfil,
  usePerfilAtivo,
  usePerfis,
} from '../services/perfis';
import { useAdultMode } from '../contexts/adultoContexto';
import './MenuPerfil.css';

export function MenuPerfil() {
  const ativo = usePerfilAtivo();
  const perfis = usePerfis();
  const { isAdultUnlocked, lockAdult } = useAdultMode();
  const [aberto, setAberto] = useState(false);
  const [criando, setCriando] = useState(false);
  const [nome, setNome] = useState('');
  const [kids, setKids] = useState(false);
  const [corIdx, setCorIdx] = useState(0);
  const [emojiIdx, setEmojiIdx] = useState(0);
  const caixaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (caixaRef.current && !caixaRef.current.contains(e.target as Node)) {
        setAberto(false);
        setCriando(false);
      }
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAberto(false);
        setCriando(false);
      }
    };
    document.addEventListener('mousedown', fora);
    window.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', fora);
      window.removeEventListener('keydown', esc);
    };
  }, [aberto]);

  const trocar = (id: string, ehKids: boolean) => {
    selecionarPerfil(id);
    if (ehKids && isAdultUnlocked) lockAdult();
    setAberto(false);
    setCriando(false);
  };

  const salvarNovo = () => {
    const limpo = nome.trim();
    if (!limpo) return;
    const criado = criarPerfil(limpo, kids, CORES_AVATAR[corIdx], EMOJIS_AVATAR[emojiIdx]);
    selecionarPerfil(criado.id);
    if (criado.kids && isAdultUnlocked) lockAdult();
    setNome('');
    setKids(false);
    setCriando(false);
    setAberto(false);
  };

  return (
    <div className="menu-perfil" ref={caixaRef}>
      <button
        type="button"
        className={`menu-perfil-btn ${ativo.kids ? 'kids' : ''}`}
        onClick={(e) => {
          (e.currentTarget as HTMLElement)?.blur();
          setAberto((v) => !v);
        }}
        title={`Perfil: ${ativo.nome}${ativo.kids ? ' (Modo Kids)' : ''} — Trocar perfil`}
        aria-label={`Perfil ${ativo.nome}`}
        aria-expanded={aberto}
      >
        <span className="menu-perfil-avatar" style={{ background: ativo.cor }} aria-hidden="true">
          {ativo.emoji}
        </span>
        {ativo.kids && <span className="menu-perfil-kids-tag">KIDS</span>}
      </button>

      {aberto && (
        <div className="menu-perfil-popover" role="dialog" aria-label="Perfis CinePlay">
          <div className="menu-perfil-topo">
            <strong>Perfis CinePlay</strong>
            <span>Troca instantânea</span>
          </div>

          {!criando ? (
            <>
              <div className="menu-perfil-lista">
                {perfis.map((p) => {
                  const selecionado = p.id === ativo.id;
                  return (
                    <div key={p.id} className={`menu-perfil-item ${selecionado ? 'ativo' : ''}`}>
                      <button
                        type="button"
                        className="menu-perfil-escolher"
                        onClick={() => trocar(p.id, p.kids)}
                      >
                        <span className="menu-perfil-avatar sm" style={{ background: p.cor }}>
                          {p.emoji}
                        </span>
                        <span className="menu-perfil-info">
                          <b>{p.nome}</b>
                          <small>{p.kids ? 'Modo Kids · Conteúdo livre' : 'Perfil completo'}</small>
                        </span>
                        {selecionado && <span className="menu-perfil-check" aria-hidden="true">✓</span>}
                      </button>
                      {p.id !== 'principal' && perfis.length > 1 && (
                        <button
                          type="button"
                          className="menu-perfil-del"
                          title={`Remover ${p.nome}`}
                          aria-label={`Remover ${p.nome}`}
                          onClick={() => removerPerfil(p.id)}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {perfis.length < 5 && (
                <button
                  type="button"
                  className="menu-perfil-novo-btn"
                  onClick={() => {
                    setCorIdx(perfis.length % CORES_AVATAR.length);
                    setEmojiIdx(perfis.length % EMOJIS_AVATAR.length);
                    setCriando(true);
                  }}
                >
                  + Novo perfil
                </button>
              )}
            </>
          ) : (
            <div className="menu-perfil-form">
              <div className="menu-perfil-preview">
                <span className="menu-perfil-avatar lg" style={{ background: CORES_AVATAR[corIdx] }}>
                  {EMOJIS_AVATAR[emojiIdx]}
                </span>
                <input
                  type="text"
                  maxLength={18}
                  placeholder="Nome do perfil"
                  value={nome}
                  autoFocus
                  onChange={(e) => setNome(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') salvarNovo(); }}
                />
              </div>

              <div className="menu-perfil-opcoes">
                {CORES_AVATAR.map((c, idx) => (
                  <button
                    key={c}
                    type="button"
                    className={`menu-perfil-cor ${idx === corIdx ? 'on' : ''}`}
                    style={{ background: c }}
                    onClick={() => setCorIdx(idx)}
                    aria-label={`Cor ${idx + 1}`}
                  />
                ))}
              </div>

              <div className="menu-perfil-opcoes emojis">
                {EMOJIS_AVATAR.map((em, idx) => (
                  <button
                    key={em}
                    type="button"
                    className={`menu-perfil-emoji ${idx === emojiIdx ? 'on' : ''}`}
                    onClick={() => setEmojiIdx(idx)}
                  >
                    {em}
                  </button>
                ))}
              </div>

              <label className="menu-perfil-kids-toggle">
                <input type="checkbox" checked={kids} onChange={(e) => setKids(e.target.checked)} />
                <span>Ativar <b>Modo Kids</b> (bloqueia +18 e prioriza infantil)</span>
              </label>

              <div className="menu-perfil-acoes">
                <button type="button" className="sec" onClick={() => setCriando(false)}>Voltar</button>
                <button type="button" className="pri" onClick={salvarNovo} disabled={!nome.trim()}>Criar</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
