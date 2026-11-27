const formatadorBrl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const formatadorDataHora = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
});

/**
 * Formata um valor numérico em reais (BRL).
 */
export function formatarBrl(valor: number): string {
  return formatadorBrl.format(valor);
}

/**
 * Formata uma data ISO para leitura humana em pt-BR.
 */
export function formatarDataHora(iso: string): string {
  return formatadorDataHora.format(new Date(iso));
}
