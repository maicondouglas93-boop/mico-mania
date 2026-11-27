const CHAVE_PREFERENCIA_SOM = 'mico_mania_som';

let contextoAudio: AudioContext | null = null;

function obterContextoAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  if (!somEstaAtivo()) return null;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioCtx) return null;

  if (!contextoAudio) {
    contextoAudio = new AudioCtx();
  }

  if (contextoAudio.state === 'suspended') {
    void contextoAudio.resume().catch(() => null);
  }

  return contextoAudio;
}

export function somEstaAtivo(): boolean {
  if (typeof window === 'undefined') return true;
  const salvo = window.localStorage.getItem(CHAVE_PREFERENCIA_SOM);
  return salvo !== '0';
}

export function alternarSom(): boolean {
  if (typeof window === 'undefined') return true;
  const proximo = !somEstaAtivo();
  window.localStorage.setItem(CHAVE_PREFERENCIA_SOM, proximo ? '1' : '0');
  if (proximo) {
    tocarCliqueBotao();
  }
  return proximo;
}

function emitirNota(
  frequencia: number,
  duracaoSeg: number,
  tipo: OscillatorType,
  volume: number,
  atrasoSeg = 0,
  frequenciaFinal?: number,
): void {
  const ctx = obterContextoAudio();
  if (!ctx) return;

  const inicio = ctx.currentTime + atrasoSeg;
  const fim = inicio + duracaoSeg;

  const osc = ctx.createOscillator();
  const ganho = ctx.createGain();

  osc.type = tipo;
  osc.frequency.setValueAtTime(frequencia, inicio);
  if (frequenciaFinal !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, frequenciaFinal),
      fim,
    );
  }

  ganho.gain.setValueAtTime(0.0001, inicio);
  ganho.gain.linearRampToValueAtTime(volume, inicio + 0.012);
  ganho.gain.exponentialRampToValueAtTime(0.0001, fim);

  osc.connect(ganho);
  ganho.connect(ctx.destination);

  osc.start(inicio);
  osc.stop(fim + 0.02);
}

export function tocarCliqueBotao(): void {
  emitirNota(620, 0.045, 'triangle', 0.05, 0, 420);
}

export function tocarTickRolo(): void {
  emitirNota(340, 0.032, 'sine', 0.03, 0, 220);
}

export function tocarParadaRolo(indice: number): void {
  const base = 150 + indice * 38;
  emitirNota(base, 0.09, 'triangle', 0.09, 0, base * 0.68);
}

export function tocarVitoria(grande = false): void {
  const notasBase = grande
    ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
    : [523.25, 659.25, 783.99, 1046.5];

  notasBase.forEach((nota, i) => {
    emitirNota(nota, grande ? 0.22 : 0.16, 'triangle', 0.09, i * 0.075);
  });
}

export function tocarDerrotaSuave(): void {
  emitirNota(240, 0.14, 'sine', 0.045, 0, 175);
}

export function tocarGemaCampoMinado(indiceGema: number): void {
  const frequenciaBase = Math.min(1320, 480 + indiceGema * 45);
  emitirNota(frequenciaBase, 0.11, 'triangle', 0.085, 0, frequenciaBase * 1.25);
}

export function tocarExplosaoMina(): void {
  emitirNota(135, 0.24, 'sawtooth', 0.075, 0, 48);
  emitirNota(92, 0.28, 'triangle', 0.06, 0.03, 38);
}
