/**
 * Representa um desfecho possível e mutuamente exclusivo de uma rodada de jogo.
 */
export interface DesfechoMatematico {
  /** Rótulo descritivo do desfecho (ex.: "vitoria_cor", "zero", "derrota"). */
  rotulo: string;
  /** Probabilidade matemática exata entre 0 e 1. */
  probabilidade: number;
  /**
   * Multiplicador total devolvido ao jogador sobre o valor apostado.
   * Exemplo: 2 significa devolução da aposta + 1x de lucro; 0 significa perda total da aposta.
   */
  multiplicadorRetornoTotal: number;
}

/**
 * Resumo transparente das propriedades matemáticas teóricas de um jogo ou aposta.
 */
export interface ResumoMatematicoJogo {
  /** Retorno teórico ao jogador (Return to Player) em porcentagem (ex.: 97.2973). */
  rtpTeoricoPercentual: number;
  /** Margem teórica da casa (House Edge) em porcentagem (ex.: 2.7027). */
  margemCasaPercentual: number;
  /** Valor esperado de retorno para cada 1 unidade monetária (BRL) apostada. */
  retornoEsperadoPorCredito: number;
}
