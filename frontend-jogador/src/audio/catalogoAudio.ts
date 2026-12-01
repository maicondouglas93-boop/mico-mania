import {
  EfeitoSonoroId,
  GrupoEfeitosId,
  PreferenciasAudio,
  TrilhaMusicaId,
} from './tiposAudio';

export const PREFERENCIAS_AUDIO_INICIAIS: PreferenciasAudio = {
  ativo: true,
  musicaAtiva: true,
  efeitosAtivos: true,
  volumeMusica: 0.45,
  volumeEfeitos: 0.85,
};

export interface DefinicaoTrilhaMusica {
  id: TrilhaMusicaId;
  rotulo: string;
  url: string;
  ganhoBase: number;
}

export const CATALOGO_MUSICAS: Record<TrilhaMusicaId, DefinicaoTrilhaMusica> = {
  lobby: {
    id: 'lobby',
    rotulo: 'Salão Mico Lounge',
    url: '/audio/musicas/lobby.mp3',
    ganhoBase: 0.65,
  },
  crash: {
    id: 'crash',
    rotulo: 'Órbita Eletrônica',
    url: '/audio/musicas/crash.mp3',
    ganhoBase: 0.62,
  },
  plinko: {
    id: 'plinko',
    rotulo: 'Cascata Neon',
    url: '/audio/musicas/plinko.mp3',
    ganhoBase: 0.6,
  },
  'campo-minado': {
    id: 'campo-minado',
    rotulo: 'Tensão Subterrânea',
    url: '/audio/musicas/campo-minado.mp3',
    ganhoBase: 0.62,
  },
  'tigre-da-sorte': {
    id: 'tigre-da-sorte',
    rotulo: 'Templo da Fortuna',
    url: '/audio/musicas/tigre-da-sorte.mp3',
    ganhoBase: 0.6,
  },
  'caca-niquel': {
    id: 'caca-niquel',
    rotulo: 'Jackpot Funk',
    url: '/audio/musicas/caca-niquel.mp3',
    ganhoBase: 0.62,
  },
  roleta: {
    id: 'roleta',
    rotulo: 'Salão Europeu',
    url: '/audio/musicas/roleta.mp3',
    ganhoBase: 0.62,
  },
  'dado-justo': {
    id: 'dado-justo',
    rotulo: 'Pulso Cibernético',
    url: '/audio/musicas/dado-justo.mp3',
    ganhoBase: 0.6,
  },
  torre: {
    id: 'torre',
    rotulo: 'Escalada Épica',
    url: '/audio/musicas/torre.mp3',
    ganhoBase: 0.62,
  },
  roda: {
    id: 'roda',
    rotulo: 'Giro da Fortuna',
    url: '/audio/musicas/caca-niquel.mp3',
    ganhoBase: 0.62,
  },
  penalti: {
    id: 'penalti',
    rotulo: 'Estádio Mico Mania',
    url: '/audio/musicas/crash.mp3',
    ganhoBase: 0.58,
  },
  keno: {
    id: 'keno',
    rotulo: 'Pedras da Fortuna',
    url: '/audio/musicas/plinko.mp3',
    ganhoBase: 0.6,
  },
  raspadinha: {
    id: 'raspadinha',
    rotulo: 'Bilhete Dourado',
    url: '/audio/musicas/tigre-da-sorte.mp3',
    ganhoBase: 0.6,
  },
  hilo: {
    id: 'hilo',
    rotulo: 'Mesa Hi-Lo',
    url: '/audio/musicas/roleta.mp3',
    ganhoBase: 0.58,
  },
  'mico-olimpo': {
    id: 'mico-olimpo',
    rotulo: 'Templo do Olimpo',
    url: '/audio/musicas/tigre-da-sorte.mp3',
    ganhoBase: 0.6,
  },
};

export interface DefinicaoEfeitoSonoro {
  url: string;
  ganhoBase: number;
}

export const CATALOGO_EFEITOS: Record<EfeitoSonoroId, DefinicaoEfeitoSonoro> = {
  'ui-clique': { url: '/audio/efeitos/ui-clique.mp3', ganhoBase: 0.65 },
  'ui-selecionar': { url: '/audio/efeitos/ui-selecionar.mp3', ganhoBase: 0.65 },
  'ui-ficha': { url: '/audio/efeitos/ui-ficha.mp3', ganhoBase: 0.72 },
  'recompensa-moedas': { url: '/audio/efeitos/recompensa-moedas.mp3', ganhoBase: 0.8 },
  'recompensa-vitoria': { url: '/audio/efeitos/recompensa-vitoria.mp3', ganhoBase: 0.85 },
  'recompensa-grande': { url: '/audio/efeitos/recompensa-grande.mp3', ganhoBase: 0.9 },
  'recompensa-jackpot': { url: '/audio/efeitos/recompensa-jackpot.mp3', ganhoBase: 0.88 },
  'recompensa-derrota': { url: '/audio/efeitos/recompensa-derrota.mp3', ganhoBase: 0.68 },
  'crash-decolagem': { url: '/audio/efeitos/crash-decolagem.mp3', ganhoBase: 0.85 },
  'crash-motor-loop': { url: '/audio/efeitos/crash-motor-loop.mp3', ganhoBase: 0.42 },
  'crash-pulso-mult': { url: '/audio/efeitos/crash-pulso-mult.mp3', ganhoBase: 0.58 },
  'crash-explosao': { url: '/audio/efeitos/crash-explosao.mp3', ganhoBase: 0.9 },
  'plinko-soltar': { url: '/audio/efeitos/plinko-soltar.mp3', ganhoBase: 0.65 },
  'plinko-pino-a': { url: '/audio/efeitos/plinko-pino-a.mp3', ganhoBase: 0.62 },
  'plinko-pino-b': { url: '/audio/efeitos/plinko-pino-b.mp3', ganhoBase: 0.58 },
  'plinko-destino': { url: '/audio/efeitos/plinko-destino.mp3', ganhoBase: 0.75 },
  'plinko-bonus': { url: '/audio/efeitos/plinko-bonus.mp3', ganhoBase: 0.88 },
  'minas-suspense': { url: '/audio/efeitos/minas-suspense.mp3', ganhoBase: 0.55 },
  'minas-gema': { url: '/audio/efeitos/minas-gema.mp3', ganhoBase: 0.82 },
  'minas-explosao': { url: '/audio/efeitos/minas-explosao.mp3', ganhoBase: 0.92 },
  'slot-giro': { url: '/audio/efeitos/slot-giro.mp3', ganhoBase: 0.7 },
  'slot-parada': { url: '/audio/efeitos/slot-parada.mp3', ganhoBase: 0.78 },
  'slot-suspense': { url: '/audio/efeitos/slot-suspense.mp3', ganhoBase: 0.72 },
  'slot-bonus': { url: '/audio/efeitos/slot-bonus.mp3', ganhoBase: 0.92 },
  'roleta-giro': { url: '/audio/efeitos/roleta-giro.mp3', ganhoBase: 0.48 },
  'roleta-tick': { url: '/audio/efeitos/roleta-tick.mp3', ganhoBase: 0.62 },
  'dado-rolar': { url: '/audio/efeitos/dado-rolar.mp3', ganhoBase: 0.78 },
  'dado-pouso': { url: '/audio/efeitos/dado-pouso.mp3', ganhoBase: 0.82 },
  'torre-porta': { url: '/audio/efeitos/torre-porta.mp3', ganhoBase: 0.8 },
  'torre-armadilha': { url: '/audio/efeitos/torre-armadilha.mp3', ganhoBase: 0.88 },
};

export const GRUPOS_EFEITOS: Record<GrupoEfeitosId, readonly EfeitoSonoroId[]> = {
  essenciais: [
    'ui-clique',
    'ui-selecionar',
    'ui-ficha',
    'recompensa-moedas',
    'recompensa-vitoria',
    'recompensa-grande',
    'recompensa-jackpot',
    'recompensa-derrota',
  ],
  crash: [
    'crash-decolagem',
    'crash-motor-loop',
    'crash-pulso-mult',
    'crash-explosao',
  ],
  plinko: [
    'plinko-soltar',
    'plinko-pino-a',
    'plinko-pino-b',
    'plinko-destino',
    'plinko-bonus',
  ],
  'campo-minado': ['minas-suspense', 'minas-gema', 'minas-explosao'],
  slots: ['slot-giro', 'slot-parada', 'slot-suspense', 'slot-bonus'],
  roleta: ['roleta-giro', 'roleta-tick'],
  'dado-justo': ['dado-rolar', 'dado-pouso'],
  torre: ['torre-porta', 'torre-armadilha'],
  roda: ['roleta-giro', 'roleta-tick', 'slot-parada', 'slot-bonus'],
  penalti: [
    'plinko-soltar',
    'torre-porta',
    'torre-armadilha',
    'minas-gema',
    'slot-bonus',
  ],
  keno: ['plinko-pino-a', 'minas-gema', 'plinko-destino', 'slot-bonus'],
  raspadinha: ['ui-ficha', 'plinko-pino-a', 'minas-gema', 'slot-bonus'],
  hilo: ['ui-ficha', 'plinko-pino-a', 'minas-gema', 'torre-armadilha', 'slot-bonus'],
  'mico-olimpo': [
    'ui-ficha',
    'slot-giro',
    'slot-parada',
    'minas-gema',
    'crash-explosao',
    'slot-bonus',
    'recompensa-moedas',
  ],
};

const ROTAS_TRILHA: Array<[string, TrilhaMusicaId]> = [
  ['/jogos/crash', 'crash'],
  ['/jogos/plinko', 'plinko'],
  ['/jogos/campo-minado', 'campo-minado'],
  ['/jogos/tigre-da-sorte', 'tigre-da-sorte'],
  ['/jogos/caca-niquel', 'caca-niquel'],
  ['/jogos/roleta', 'roleta'],
  ['/jogos/dado-justo', 'dado-justo'],
  ['/jogos/torre', 'torre'],
  ['/jogos/roda', 'roda'],
  ['/jogos/penalti', 'penalti'],
  ['/jogos/keno', 'keno'],
  ['/jogos/raspadinha', 'raspadinha'],
  ['/jogos/hilo', 'hilo'],
  ['/jogos/mico-olimpo', 'mico-olimpo'],
];

export function resolverTrilhaPorRota(pathname: string | null): TrilhaMusicaId {
  if (!pathname) return 'lobby';
  for (const [prefixo, trilha] of ROTAS_TRILHA) {
    if (pathname === prefixo || pathname.startsWith(`${prefixo}/`)) {
      return trilha;
    }
  }
  return 'lobby';
}
