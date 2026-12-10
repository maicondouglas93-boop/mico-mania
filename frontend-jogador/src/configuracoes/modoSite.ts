/**
 * Controla a indisponibilidade temporária do site do jogador.
 * Ativo por padrão; para reativar o site, defina NEXT_PUBLIC_SITE_INDISPONIVEL=false
 * ou altere o valor padrão abaixo para false.
 */
export const SITE_INDISPONIVEL =
  process.env.NEXT_PUBLIC_SITE_INDISPONIVEL !== 'false';
