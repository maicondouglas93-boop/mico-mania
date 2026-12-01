import { gerenciadorAudio } from '@/audio/gerenciadorAudio';

export function somEstaAtivo(): boolean {
  return gerenciadorAudio.obterPreferencias().ativo;
}

export function alternarSom(): boolean {
  const proximo = !gerenciadorAudio.obterPreferencias().ativo;
  void gerenciadorAudio.desbloquearAudio();
  gerenciadorAudio.atualizarPreferencias({ ativo: proximo }, true);
  if (proximo) {
    gerenciadorAudio.tocarEfeito('ui-clique', { throttleMs: 60 });
  }
  return proximo;
}

// ---------- UI & Recompensas Comuns ----------

export function tocarCliqueBotao(): void {
  gerenciadorAudio.tocarEfeito('ui-clique', { throttleMs: 45 });
}

export function tocarSelecao(): void {
  gerenciadorAudio.tocarEfeito('ui-selecionar', { throttleMs: 45 });
}

export function tocarFicha(): void {
  gerenciadorAudio.tocarEfeito('ui-ficha', { throttleMs: 60 });
}

export function tocarMoedas(): void {
  gerenciadorAudio.tocarEfeito('recompensa-moedas', { throttleMs: 120 });
}

export function tocarVitoria(grande = false): void {
  gerenciadorAudio.tocarEfeito(
    grande ? 'recompensa-grande' : 'recompensa-vitoria',
    { throttleMs: 150 },
  );
}

export function tocarJackpot(): void {
  gerenciadorAudio.tocarEfeito('recompensa-jackpot', { throttleMs: 250 });
}

export function tocarDerrotaSuave(): void {
  gerenciadorAudio.tocarEfeito('recompensa-derrota', { throttleMs: 120 });
}

// ---------- Slots (Caça-Níquel 777 & Tigre da Sorte) & Rolos ----------

export function tocarGiroSlot(): void {
  gerenciadorAudio.tocarEfeito('slot-giro', { throttleMs: 150 });
}

export function tocarTickRolo(): void {
  gerenciadorAudio.tocarEfeito('roleta-tick', {
    volume: 0.48,
    playbackRate: 1.08,
    throttleMs: 75,
  });
}

export function tocarParadaRolo(indice: number): void {
  const rate = 0.94 + Math.min(3, Math.max(0, indice)) * 0.09;
  gerenciadorAudio.tocarEfeito('slot-parada', {
    playbackRate: rate,
    throttleMs: 50,
  });
}

export function tocarSuspenseSlot(): void {
  gerenciadorAudio.tocarEfeito('slot-suspense', { throttleMs: 300 });
}

export function tocarBonusSlot(): void {
  gerenciadorAudio.tocarEfeito('slot-bonus', { throttleMs: 250 });
}

// ---------- Crash Foguete ----------

export function tocarLancamentoFoguete(): void {
  gerenciadorAudio.tocarEfeito('crash-decolagem', { throttleMs: 250 });
}

export function iniciarMotorCrash(): void {
  void gerenciadorAudio.iniciarLoop('crash-motor', 'crash-motor-loop', {
    volume: 0.72,
    playbackRate: 0.92,
  });
}

export function atualizarMotorCrash(multiplicador: number): void {
  const progresso = Math.min(1, Math.log10(Math.max(1, multiplicador)) / 1.4);
  gerenciadorAudio.atualizarLoop('crash-motor', {
    playbackRate: 0.92 + progresso * 0.75,
    volume: 0.68 + progresso * 0.38,
  });
}

export function pararMotorCrash(): void {
  gerenciadorAudio.pararLoop('crash-motor');
}

export function tocarPulsoMultiplicadorCrash(indiceMarco: number): void {
  const rate = 0.95 + Math.min(8, Math.max(0, indiceMarco)) * 0.08;
  gerenciadorAudio.tocarEfeito('crash-pulso-mult', {
    playbackRate: rate,
    volume: 0.85,
    throttleMs: 120,
  });
}

export function tocarExplosaoCrash(): void {
  pararMotorCrash();
  gerenciadorAudio.tocarEfeito('crash-explosao', { throttleMs: 250 });
}

// ---------- Plinko Mico ----------

export function tocarSoltarPlinko(): void {
  gerenciadorAudio.tocarEfeito('plinko-soltar', { throttleMs: 50 });
}

export function tocarPinoPlinko(
  linha: number,
  totalLinhas: number,
  direcao: 'E' | 'D' = 'D',
): void {
  const progresso = totalLinhas > 1 ? linha / (totalLinhas - 1) : 0.5;
  const efeito = direcao === 'D' ? 'plinko-pino-a' : 'plinko-pino-b';
  const playbackRate = 0.9 + progresso * 0.36;
  gerenciadorAudio.tocarEfeito(efeito, {
    playbackRate,
    volume: 0.82,
    throttleMs: 32,
  });
}

export function tocarDestinoPlinko(ganhou: boolean): void {
  gerenciadorAudio.tocarEfeito('plinko-destino', {
    playbackRate: ganhou ? 1.12 : 0.9,
    throttleMs: 60,
  });
}

export function tocarBonusPlinko(): void {
  gerenciadorAudio.tocarEfeito('plinko-bonus', { throttleMs: 200 });
}

// ---------- Campo Minado 5x5 ----------

export function tocarSuspenseMina(): void {
  gerenciadorAudio.tocarEfeito('minas-suspense', {
    volume: 0.7,
    throttleMs: 120,
  });
}

export function tocarGemaCampoMinado(indiceGema: number): void {
  const rate = 0.92 + Math.min(14, Math.max(0, indiceGema - 1)) * 0.045;
  gerenciadorAudio.tocarEfeito('minas-gema', {
    playbackRate: rate,
    throttleMs: 60,
  });
}

export function tocarExplosaoMina(): void {
  gerenciadorAudio.tocarEfeito('minas-explosao', { throttleMs: 250 });
}

// ---------- Roleta Europeia ----------

export function iniciarGiroRoleta(): void {
  void gerenciadorAudio.iniciarLoop('roleta-giro', 'roleta-giro', {
    volume: 0.78,
    playbackRate: 1.15,
  });
}

export function atualizarGiroRoleta(progressoDesaceleracao: number): void {
  const rate = 1.15 - Math.min(0.45, Math.max(0, progressoDesaceleracao) * 0.45);
  gerenciadorAudio.atualizarLoop('roleta-giro', { playbackRate: rate });
}

export function pararGiroRoleta(): void {
  gerenciadorAudio.pararLoop('roleta-giro');
}

export function tocarTickRoleta(indiceTick: number, totalTicks: number): void {
  const prog = totalTicks > 1 ? indiceTick / (totalTicks - 1) : 0;
  gerenciadorAudio.tocarEfeito('roleta-tick', {
    playbackRate: 1.18 - prog * 0.25,
    volume: 0.85,
    throttleMs: 45,
  });
}

export function tocarPousoRoleta(): void {
  pararGiroRoleta();
  gerenciadorAudio.tocarEfeito('slot-parada', {
    playbackRate: 1.05,
    throttleMs: 120,
  });
}

// ---------- Dado Justo ----------

export function tocarRolarDado(): void {
  gerenciadorAudio.tocarEfeito('dado-rolar', { throttleMs: 150 });
}

export function tocarPousoDado(): void {
  gerenciadorAudio.tocarEfeito('dado-pouso', { throttleMs: 120 });
}

// ---------- Mico Tower ----------

export function tocarPortaTorre(andarAtual: number): void {
  const rate = 0.94 + Math.min(7, Math.max(0, andarAtual - 1)) * 0.06;
  gerenciadorAudio.tocarEfeito('torre-porta', {
    playbackRate: rate,
    throttleMs: 80,
  });
}

export function tocarArmadilhaTorre(): void {
  gerenciadorAudio.tocarEfeito('torre-armadilha', { throttleMs: 250 });
}

// ---------- Pênalti do Mico ----------

export function tocarChutePenalti(): void {
  gerenciadorAudio.tocarEfeito('plinko-soltar', {
    playbackRate: 0.92,
    throttleMs: 80,
  });
}

export function tocarGolPenalti(golsMarcados: number): void {
  const rate = 0.96 + Math.min(4, Math.max(0, golsMarcados - 1)) * 0.08;
  gerenciadorAudio.tocarEfeito('minas-gema', {
    playbackRate: rate,
    throttleMs: 90,
  });
}

export function tocarDefesaPenalti(): void {
  gerenciadorAudio.tocarEfeito('torre-armadilha', { throttleMs: 250 });
}

// ---------- Keno do Mico ----------

export function tocarPedraKeno(indice: number): void {
  const rate = 0.92 + Math.min(9, Math.max(0, indice)) * 0.035;
  gerenciadorAudio.tocarEfeito('plinko-pino-a', {
    playbackRate: rate,
    throttleMs: 20,
  });
}

export function tocarAcertoKeno(acertos: number): void {
  const rate = 0.96 + Math.min(8, Math.max(0, acertos - 1)) * 0.05;
  gerenciadorAudio.tocarEfeito('minas-gema', {
    playbackRate: rate,
    throttleMs: 25,
  });
}

// ---------- Raspadinha do Mico ----------

export function tocarRasparCasa(indice: number): void {
  const rate = 0.94 + Math.min(8, Math.max(0, indice)) * 0.04;
  gerenciadorAudio.tocarEfeito('plinko-pino-a', {
    playbackRate: rate,
    throttleMs: 18,
  });
}

export function tocarParRaspadinha(): void {
  gerenciadorAudio.tocarEfeito('minas-gema', {
    playbackRate: 1.08,
    throttleMs: 80,
  });
}

// ---------- Hi-Lo do Mico ----------

export function tocarVirarCarta(acertos: number): void {
  const rate = 0.96 + Math.min(9, Math.max(0, acertos - 1)) * 0.045;
  gerenciadorAudio.tocarEfeito('minas-gema', {
    playbackRate: rate,
    throttleMs: 70,
  });
}

export function tocarPularCarta(): void {
  gerenciadorAudio.tocarEfeito('plinko-pino-a', {
    playbackRate: 1.05,
    throttleMs: 80,
  });
}

export function tocarErroCarta(): void {
  gerenciadorAudio.tocarEfeito('torre-armadilha', { throttleMs: 250 });
}

// ---------- Mico Olimpo ----------

export function tocarCascataOlimpo(etapa: number): void {
  const rate = 0.94 + Math.min(8, Math.max(0, etapa - 1)) * 0.06;
  gerenciadorAudio.tocarEfeito('minas-gema', {
    playbackRate: rate,
    throttleMs: 60,
  });
}

export function tocarRaioOlimpo(): void {
  gerenciadorAudio.tocarEfeito('crash-explosao', {
    volume: 0.72,
    playbackRate: 1.28,
    throttleMs: 120,
  });
}

export function tocarBonusOlimpo(): void {
  gerenciadorAudio.tocarEfeito('slot-bonus', { throttleMs: 250 });
}
