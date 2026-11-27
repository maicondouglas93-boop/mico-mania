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
 * Formata uma porcentagem no padrão pt-BR com vírgula decimal (ex.: 95,00%).
 */
export function formatarPercentual(valor: number, casasDecimais = 2): string {
  return `${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: casasDecimais,
    maximumFractionDigits: casasDecimais,
  }).format(valor)}%`;
}

/**
 * Formata um multiplicador em pt-BR sem zeros desnecessários (ex.: 489,44×, 500×).
 */
export function formatarMultiplicador(valor: number, maxCasas = 2): string {
  return `${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxCasas,
  }).format(valor)}×`;
}

/**
 * Formata valores de atalho de aposta (inteiros sem centavos, frações com 2 casas: R$ 0,50).
 */
export function formatarAtalhoBrl(valor: number): string {
  const temCentavos = Math.round(valor * 100) % 100 !== 0;
  return `R$ ${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: temCentavos ? 2 : 0,
    maximumFractionDigits: temCentavos ? 2 : 0,
  }).format(valor)}`;
}

/**
 * Formata uma data ISO para leitura humana em pt-BR.
 */
export function formatarDataHora(iso: string): string {
  return formatadorDataHora.format(new Date(iso));
}

/**
 * Monta URL pública otimizada no ImageKit.io a partir do endpoint configurado.
 */
export function montarUrlImageKit(caminho: string): string {
  const base = (
    process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT ?? 'https://ik.imagekit.io/seu_id'
  ).replace(/\/$/, '');
  const caminhoLimpo = caminho.startsWith('/') ? caminho : `/${caminho}`;
  return `${base}${caminhoLimpo}`;
}
