/**
 * Áudio Inteligente + Amplificador de Cinema (CinePlay).
 *
 * Aumenta significativamente o volume de filmes e canais baixos (especialmente
 * diálogos em mixagens 5.1 reproduzidas em estéreo), com realce de voz em 2.2 kHz,
 * compressão dinâmica suave e limiter anti-distorção para nunca estourar em explosões.
 */

export const CHAVE_AUDIO_INTELIGENTE = 'saimo-audio-inteligente';
export const CHAVE_GANHO_AUDIO = 'cineplay-audio-boost';

class AudioInteligenteService {
  private audioCtx: AudioContext | null = null;
  private preGain: GainNode | null = null;
  private voiceBoost: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private connectedElements = new WeakSet<HTMLMediaElement>();

  public isAtivo(): boolean {
    const salvo = localStorage.getItem(CHAVE_AUDIO_INTELIGENTE);
    return salvo === null ? true : salvo === 'true';
  }

  public setAtivo(ativo: boolean): void {
    localStorage.setItem(CHAVE_AUDIO_INTELIGENTE, ativo ? 'true' : 'false');
    this.aplicarParametros();
    window.dispatchEvent(new Event('saimo-audio-inteligente-mudou'));
  }

  /** Multiplicador de volume salvo (padrão 2.0 = 200% com compressor anti-clipping). */
  public obterBoost(): number {
    try {
      const v = Number(localStorage.getItem(CHAVE_GANHO_AUDIO));
      return Number.isFinite(v) && v >= 1 && v <= 3 ? v : 2.0;
    } catch {
      return 2.0;
    }
  }

  public definirBoost(fator: number): void {
    const seguro = Math.max(1, Math.min(3, fator));
    try { localStorage.setItem(CHAVE_GANHO_AUDIO, String(seguro)); } catch { /* ignora */ }
    this.aplicarParametros();
    window.dispatchEvent(new Event('saimo-audio-inteligente-mudou'));
  }

  private obterAudioContext(): AudioContext | null {
    if (this.audioCtx) return this.audioCtx;
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    try {
      this.audioCtx = new AudioContextClass();
      this.preGain = this.audioCtx.createGain();
      this.voiceBoost = this.audioCtx.createBiquadFilter();
      this.voiceBoost.type = 'peaking';
      this.voiceBoost.frequency.value = 2200; // Clareza de diálogos
      this.voiceBoost.Q.value = 1.0;

      this.compressor = this.audioCtx.createDynamicsCompressor();
      this.limiter = this.audioCtx.createDynamicsCompressor();

      // Cadeia: Fonte -> Pré-Ganho -> Clareza de Voz -> Compressor Dinâmico -> Limiter -> Saída
      this.preGain.connect(this.voiceBoost);
      this.voiceBoost.connect(this.compressor);
      this.compressor.connect(this.limiter);
      this.limiter.connect(this.audioCtx.destination);

      this.aplicarParametros();
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  private aplicarParametros(): void {
    if (!this.audioCtx || !this.preGain || !this.voiceBoost || !this.compressor || !this.limiter) return;
    const ativo = this.isAtivo();
    const boost = this.obterBoost();
    const t = this.audioCtx.currentTime;

    if (ativo) {
      this.preGain.gain.setValueAtTime(boost, t);
      this.voiceBoost.gain.setValueAtTime(3.0, t); // +3 dB nos diálogos
      this.compressor.threshold.setValueAtTime(-24, t);
      this.compressor.knee.setValueAtTime(20, t);
      this.compressor.ratio.setValueAtTime(10, t);
      this.compressor.attack.setValueAtTime(0.004, t);
      this.compressor.release.setValueAtTime(0.18, t);
      // Limiter final impede qualquer distorção/clipping nos picos
      this.limiter.threshold.setValueAtTime(-1.5, t);
      this.limiter.knee.setValueAtTime(0, t);
      this.limiter.ratio.setValueAtTime(20, t);
      this.limiter.attack.setValueAtTime(0.001, t);
      this.limiter.release.setValueAtTime(0.05, t);
    } else {
      this.preGain.gain.setValueAtTime(1.0, t);
      this.voiceBoost.gain.setValueAtTime(0, t);
      this.compressor.threshold.setValueAtTime(0, t);
      this.limiter.threshold.setValueAtTime(0, t);
    }
  }

  public conectar(video: HTMLMediaElement | null): void {
    if (!video) return;
    if (this.connectedElements.has(video)) {
      if (this.audioCtx?.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      return;
    }

    // Só evita conectar em URL remota cross-origin sem CORS (onde o browser silenciaria).
    // Permite MSE (blob:), data:, mesma origem (/api/proxy) ou quando crossOrigin está ativo.
    const mesmaOrigem = typeof window !== 'undefined' && video.src.startsWith(window.location.origin);
    if (
      video.src &&
      !video.src.startsWith('blob:') &&
      !video.src.startsWith('data:') &&
      !mesmaOrigem &&
      !video.crossOrigin
    ) {
      return;
    }

    try {
      const ctx = this.obterAudioContext();
      if (!ctx || !this.preGain) return;

      const source = ctx.createMediaElementSource(video);
      source.connect(this.preGain);
      this.connectedElements.add(video);

      const retomar = () => {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
      };
      retomar();
      video.addEventListener('play', retomar, { passive: true });
      video.addEventListener('volumechange', retomar, { passive: true });
    } catch {
      // Ignora falhas em navegadores sem suporte ou restrições de mídia
    }
  }
}

export const audioInteligenteService = new AudioInteligenteService();
