import { ErroAplicacao } from '../intermediarios/tratadorErros';

const PADRAO_VALOR_MONETARIO = /^(-)?(\d+)(?:\.(\d+))?$/;

/**
 * Converte um valor em reais (BRL) para centavos inteiros exatos,
 * rejeitando valores não finitos ou com mais de 2 casas decimais.
 */
export function paraCentavos(
  valor: number | string | { toString(): string },
): number {
  if (typeof valor === 'number' && !Number.isFinite(valor)) {
    throw new ErroAplicacao(
      'Valor monetário deve ser um número finito.',
      400,
      'VALOR_MONETARIO_INVALIDO',
    );
  }

  const texto = (typeof valor === 'string' ? valor : valor.toString()).trim();
  const correspondencia = PADRAO_VALOR_MONETARIO.exec(texto);

  if (!correspondencia) {
    throw new ErroAplicacao(
      'Valor monetário inválido.',
      400,
      'VALOR_MONETARIO_INVALIDO',
    );
  }

  const sinalNegativo = correspondencia[1] === '-';
  const parteInteira = correspondencia[2] ?? '0';
  const parteDecimal = correspondencia[3] ?? '';

  if (parteDecimal.length > 2) {
    throw new ErroAplicacao(
      'Valor monetário deve possuir no máximo 2 casas decimais.',
      400,
      'VALOR_MONETARIO_INVALIDO',
    );
  }

  const centavosAbsolutos =
    Number(parteInteira) * 100 + Number(parteDecimal.padEnd(2, '0'));

  const centavos = sinalNegativo ? -centavosAbsolutos : centavosAbsolutos;

  if (!Number.isSafeInteger(centavos)) {
    throw new ErroAplicacao(
      'Valor monetário excede o limite numérico seguro.',
      400,
      'VALOR_MONETARIO_INVALIDO',
    );
  }

  return centavos === 0 ? 0 : centavos;
}

/**
 * Converte centavos inteiros para número decimal em BRL com 2 casas.
 */
export function deCentavos(centavos: number): number {
  if (!Number.isSafeInteger(centavos)) {
    throw new ErroAplicacao(
      'Valor em centavos deve ser um inteiro seguro.',
      400,
      'VALOR_MONETARIO_INVALIDO',
    );
  }

  return Number((centavos / 100).toFixed(2));
}

/**
 * Formata centavos inteiros como string decimal fixa (ex.: "125.50") para persistência no Prisma.
 */
export function formatarDecimalBrl(centavos: number): string {
  if (!Number.isSafeInteger(centavos)) {
    throw new ErroAplicacao(
      'Valor em centavos deve ser um inteiro seguro.',
      400,
      'VALOR_MONETARIO_INVALIDO',
    );
  }

  return (centavos / 100).toFixed(2);
}
