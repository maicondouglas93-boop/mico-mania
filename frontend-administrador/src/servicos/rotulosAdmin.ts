import {
  CategoriaLancamentoCaixa,
  StatusDepositoPix,
  StatusSaque,
  TipoChavePix,
  TipoJogo,
  TipoLancamentoCaixa,
} from './apiAdmin';

export const ROTULOS_JOGO: Record<TipoJogo, string> = {
  TIGRE_DA_SORTE: 'Tigre da Sorte 3×3',
  CAMPO_MINADO: 'Campo Minado 5×5',
  CRASH_FOGUETE: 'Crash Foguete',
  PLINKO: 'Plinko Mico',
  TORRE_MICO: 'Mico Tower',
  RODA_MICO: 'Roda do Mico',
  PENALTI_MICO: 'Pênalti do Mico',
  KENO_MICO: 'Keno do Mico',
  RASPADINHA_MICO: 'Raspadinha do Mico',
  HILO_MICO: 'Hi-Lo do Mico',
  MICO_OLIMPO: 'Mico Olimpo',
  COFRE_MICO: 'Cofre do Mico',
  CORRIDA_MICO: 'Corrida do Mico',
  CODIGO_MICO: 'Código do Mico',
  CACA_NIQUEL: 'Caça-Níquel 777',
  ROLETA_EUROPEIA: 'Roleta Europeia',
  DADO_JUSTO: 'Dado Justo',
};

export const ROTULOS_STATUS_SAQUE: Record<StatusSaque, string> = {
  PENDENTE: 'Pendente',
  EM_ANALISE: 'Em análise',
  PAGO: 'Pago',
  REJEITADO: 'Rejeitado',
  CANCELADO: 'Cancelado',
};

export const ESTILOS_STATUS_SAQUE: Record<StatusSaque, string> = {
  PENDENTE: 'bg-amber-500/15 text-amber-300 ring-amber-500/35',
  EM_ANALISE: 'bg-sky-500/15 text-sky-300 ring-sky-500/35',
  PAGO: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/35',
  REJEITADO: 'bg-rose-500/15 text-rose-300 ring-rose-500/35',
  CANCELADO: 'bg-stone-700/50 text-stone-300 ring-stone-600',
};

export const ROTULOS_STATUS_DEPOSITO: Record<StatusDepositoPix, string> = {
  PENDENTE: 'Aguardando pagamento',
  CONFIRMADO: 'Confirmado',
  VENCIDO: 'Vencido',
  CANCELADO: 'Cancelado',
  ESTORNADO: 'Estornado',
};

export const ESTILOS_STATUS_DEPOSITO: Record<StatusDepositoPix, string> = {
  PENDENTE: 'bg-amber-500/15 text-amber-300 ring-amber-500/35',
  CONFIRMADO: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/35',
  VENCIDO: 'bg-stone-700/50 text-stone-300 ring-stone-600',
  CANCELADO: 'bg-rose-500/15 text-rose-300 ring-rose-500/35',
  ESTORNADO: 'bg-purple-500/15 text-purple-300 ring-purple-500/35',
};

export const ROTULOS_TIPO_LANCAMENTO: Record<string, string> = {
  DEPOSITO_PIX: 'Depósito Pix',
  SAQUE_BLOQUEIO: 'Reserva de saque',
  SAQUE_CONCLUIDO: 'Saque pago',
  SAQUE_ESTORNADO: 'Estorno de saque',
  APOSTA_DEBITADA: 'Aposta debitada',
  PREMIO_CREDITADO: 'Prêmio creditado',
  ESTORNO_RODADA: 'Estorno de rodada',
  BONUS_CREDITO: 'Crédito bônus',
  AJUSTE_ADMINISTRATIVO: 'Ajuste administrativo',
};

export const ROTULOS_PAPEL: Record<'JOGADOR' | 'ADMINISTRADOR', string> = {
  JOGADOR: 'Jogador',
  ADMINISTRADOR: 'Administrador',
};

export const ROTULOS_CHAVE_PIX: Record<TipoChavePix, string> = {
  CPF: 'CPF',
  CNPJ: 'CNPJ',
  EMAIL: 'E-mail',
  TELEFONE: 'Telefone',
  ALEATORIA: 'Chave Aleatória',
};

export const ROTULOS_TIPO_CAIXA: Record<TipoLancamentoCaixa, string> = {
  ENTRADA: 'Aporte / Entrada',
  SAIDA: 'Despesa Operacional',
  RETIRADA_LUCRO: 'Retirada de Lucro',
};

export const ESTILOS_TIPO_CAIXA: Record<TipoLancamentoCaixa, string> = {
  ENTRADA: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/35',
  SAIDA: 'bg-rose-500/15 text-rose-300 ring-rose-500/35',
  RETIRADA_LUCRO: 'bg-amber-500/15 text-amber-300 ring-amber-500/35',
};

export const ROTULOS_CATEGORIA_CAIXA: Record<CategoriaLancamentoCaixa, string> = {
  APORTE_CAIXA: 'Aporte de Caixa',
  RECEITA_EXTRA: 'Receita Extra',
  MARKETING: 'Marketing & Tráfego',
  INFRAESTRUTURA: 'Infraestrutura / Servidores',
  TAXAS_GATEWAY: 'Taxas de Gateway',
  EQUIPE: 'Equipe & Operação',
  IMPOSTOS: 'Impostos & Contabilidade',
  RETIRADA_SOCIO: 'Retirada de Sócio',
  OUTROS: 'Outros',
};

export const ROTULOS_ORIGEM_FLUXO: Record<string, string> = {
  DEPOSITO_PIX: 'Depósito Pix',
  SAQUE_PAGO: 'Saque Pago',
  APORTE_EMPRESA: 'Aporte / Entrada',
  DESPESA_EMPRESA: 'Despesa',
  RETIRADA_LUCRO: 'Retirada de Lucro',
};

function sanitizarCelulaCsv(valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined) return '""';
  let texto = String(valor);
  // Neutraliza injeção de fórmulas em planilhas quando o valor for textual.
  if (typeof valor === 'string' && /^[=+\-@\t\r]/.test(texto)) {
    texto = `'${texto}`;
  }
  return `"${texto.replace(/"/g, '""')}"`;
}

export function exportarParaCsv(
  nomeArquivo: string,
  cabecalhos: string[],
  linhas: (string | number | null | undefined)[][],
): void {
  const conteudo = [
    cabecalhos.map(sanitizarCelulaCsv).join(';'),
    ...linhas.map((linha) => linha.map(sanitizarCelulaCsv).join(';')),
  ].join('\r\n');

  const blob = new Blob([`\uFEFF${conteudo}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
