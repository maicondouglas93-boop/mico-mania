/**
 * Controla a indisponibilidade temporária do site do jogador.
 * Desativado por padrão; use NEXT_PUBLIC_SITE_INDISPONIVEL=true para ativá-la.
 */
export const SITE_INDISPONIVEL =
  process.env.NEXT_PUBLIC_SITE_INDISPONIVEL === 'true';
