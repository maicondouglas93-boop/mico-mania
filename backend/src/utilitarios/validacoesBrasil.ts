/**
 * Remove qualquer caractere não numérico de um CPF.
 */
export function normalizarCpf(cpf: string): string {
  return cpf.replace(/\D/g, '');
}

function calcularDigitoVerificadorCpf(digitosParciais: string, pesoInicial: number): number {
  let soma = 0;

  for (let indice = 0; indice < digitosParciais.length; indice += 1) {
    soma += Number(digitosParciais[indice]) * (pesoInicial - indice);
  }

  const resto = (soma * 10) % 11;
  return resto === 10 ? 0 : resto;
}

/**
 * Valida um CPF brasileiro pelos seus dois dígitos verificadores.
 */
export function validarCpf(cpf: string): boolean {
  const cpfLimpo = normalizarCpf(cpf);

  if (cpfLimpo.length !== 11 || /^(\d)\1{10}$/.test(cpfLimpo)) {
    return false;
  }

  const primeiroDigito = calcularDigitoVerificadorCpf(cpfLimpo.slice(0, 9), 10);
  if (primeiroDigito !== Number(cpfLimpo[9])) {
    return false;
  }

  const segundoDigito = calcularDigitoVerificadorCpf(cpfLimpo.slice(0, 10), 11);
  return segundoDigito === Number(cpfLimpo[10]);
}

/**
 * Verifica se a data de nascimento corresponde a uma pessoa com 18 anos completos ou mais (UTC).
 */
export function ehMaiorDeIdade(
  dataNascimento: Date,
  dataReferencia: Date = new Date(),
): boolean {
  if (Number.isNaN(dataNascimento.getTime()) || Number.isNaN(dataReferencia.getTime())) {
    return false;
  }

  let idade = dataReferencia.getUTCFullYear() - dataNascimento.getUTCFullYear();
  const diferencaMes =
    dataReferencia.getUTCMonth() - dataNascimento.getUTCMonth();

  if (
    diferencaMes < 0 ||
    (diferencaMes === 0 && dataReferencia.getUTCDate() < dataNascimento.getUTCDate())
  ) {
    idade -= 1;
  }

  return idade >= 18;
}
