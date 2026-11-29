export function obterDataHojeBr(): string {
  const agora = new Date();
  const br = new Date(agora.getTime() - 3 * 60 * 60 * 1000);
  return br.toISOString().slice(0, 10);
}

export function subtrairDiasBr(dias: number): string {
  const agora = new Date();
  const br = new Date(agora.getTime() - 3 * 60 * 60 * 1000);
  br.setUTCDate(br.getUTCDate() - dias);
  return br.toISOString().slice(0, 10);
}

export function inicioMesBr(): string {
  return `${obterDataHojeBr().slice(0, 7)}-01`;
}

export function formatarDiaCurto(ymd: string): string {
  const partes = ymd.split('-');
  if (partes.length !== 3) return ymd;
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}
