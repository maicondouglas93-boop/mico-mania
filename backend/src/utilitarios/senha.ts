import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scryptCallback);
const TAMANHO_SAL_BYTES = 16;
const TAMANHO_CHAVE_BYTES = 64;

/**
 * Gera um hash seguro da senha usando `scrypt` com sal criptográfico aleatório.
 */
export async function gerarHashSenha(senhaPlana: string): Promise<string> {
  const sal = randomBytes(TAMANHO_SAL_BYTES).toString('hex');
  const derivado = (await scryptAsync(
    senhaPlana,
    sal,
    TAMANHO_CHAVE_BYTES,
  )) as Buffer;

  return `scrypt$${sal}$${derivado.toString('hex')}`;
}

/**
 * Compara uma senha em texto plano com o hash armazenado usando comparação em tempo constante.
 */
export async function verificarSenha(
  senhaPlana: string,
  hashArmazenado: string,
): Promise<boolean> {
  const partes = hashArmazenado.split('$');
  if (partes.length !== 3 || partes[0] !== 'scrypt') {
    return false;
  }

  const sal = partes[1];
  const hashHex = partes[2];

  if (!sal || !hashHex) {
    return false;
  }

  const bufferArmazenado = Buffer.from(hashHex, 'hex');
  const bufferCalculado = (await scryptAsync(
    senhaPlana,
    sal,
    TAMANHO_CHAVE_BYTES,
  )) as Buffer;

  if (bufferArmazenado.length !== bufferCalculado.length) {
    return false;
  }

  return timingSafeEqual(bufferArmazenado, bufferCalculado);
}
