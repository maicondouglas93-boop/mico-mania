export interface PreferenciasAudio {
  ativo: boolean;
  musicaAtiva: boolean;
  efeitosAtivos: boolean;
  volumeMusica: number;
  volumeEfeitos: number;
}

export type TrilhaMusicaId =
  | 'lobby'
  | 'crash'
  | 'plinko'
  | 'campo-minado'
  | 'tigre-da-sorte'
  | 'caca-niquel'
  | 'roleta'
  | 'dado-justo'
  | 'torre'
  | 'roda'
  | 'penalti'
  | 'keno'
  | 'raspadinha'
  | 'hilo'
  | 'mico-olimpo';

export type EfeitoSonoroId =
  | 'ui-clique'
  | 'ui-selecionar'
  | 'ui-ficha'
  | 'recompensa-moedas'
  | 'recompensa-vitoria'
  | 'recompensa-grande'
  | 'recompensa-jackpot'
  | 'recompensa-derrota'
  | 'crash-decolagem'
  | 'crash-motor-loop'
  | 'crash-pulso-mult'
  | 'crash-explosao'
  | 'plinko-soltar'
  | 'plinko-pino-a'
  | 'plinko-pino-b'
  | 'plinko-destino'
  | 'plinko-bonus'
  | 'minas-suspense'
  | 'minas-gema'
  | 'minas-explosao'
  | 'slot-giro'
  | 'slot-parada'
  | 'slot-suspense'
  | 'slot-bonus'
  | 'roleta-giro'
  | 'roleta-tick'
  | 'dado-rolar'
  | 'dado-pouso'
  | 'torre-porta'
  | 'torre-armadilha';

export type GrupoEfeitosId =
  | 'essenciais'
  | 'crash'
  | 'plinko'
  | 'campo-minado'
  | 'slots'
  | 'roleta'
  | 'dado-justo'
  | 'torre'
  | 'roda'
  | 'penalti'
  | 'keno'
  | 'raspadinha'
  | 'hilo'
  | 'mico-olimpo';

export type IdLoopAudio = 'crash-motor' | 'roleta-giro';

export interface OpcoesEfeitoSonoro {
  volume?: number;
  playbackRate?: number;
  throttleMs?: number;
}

export interface DiagnosticoAudio {
  trilhaAlvo: TrilhaMusicaId | null;
  trilhaTocando: TrilhaMusicaId | null;
  elementosMusicaAtivos: number;
  aguardandoInteracao: boolean;
  contextoEstado: string;
  buffersEmCache: EfeitoSonoroId[];
  gruposRetidos: GrupoEfeitosId[];
  loopsAtivos: string[];
  preferencias: PreferenciasAudio;
}
