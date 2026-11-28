import {
  CATALOGO_EFEITOS,
  CATALOGO_MUSICAS,
  GRUPOS_EFEITOS,
  PREFERENCIAS_AUDIO_INICIAIS,
} from './catalogoAudio';
import {
  DiagnosticoAudio,
  EfeitoSonoroId,
  GrupoEfeitosId,
  IdLoopAudio,
  OpcoesEfeitoSonoro,
  PreferenciasAudio,
  TrilhaMusicaId,
} from './tiposAudio';

const CHAVE_STORAGE_AUDIO = 'mico_mania_audio_v2';
const CHAVE_LEGADA_SOM = 'mico_mania_som';
const DURACAO_CROSSFADE_MS = 550;

interface LoopAtivo {
  fonte: AudioBufferSourceNode;
  ganhoNo: GainNode;
  ganhoBase: number;
  volumeRelativo: number;
}

function limitar(valor: number, min: number, max: number): number {
  if (!Number.isFinite(valor)) return min;
  return Math.max(min, Math.min(max, valor));
}

function arredondarVolume(valor: number): number {
  return Math.round(limitar(valor, 0, 1) * 100) / 100;
}

class GerenciadorAudioMico {
  private preferencias: PreferenciasAudio = { ...PREFERENCIAS_AUDIO_INICIAIS };
  private inicializado = false;
  private interagidoPeloUsuario = false;
  private aguardandoInteracao = false;
  private documentoOculto = false;

  // Contexto Web Audio para SFX e loops de baixa latência
  private ctx: AudioContext | null = null;
  private ganhoMasterSfx: GainNode | null = null;
  private cacheBuffers = new Map<EfeitoSonoroId, AudioBuffer>();
  private promessasDecode = new Map<EfeitoSonoroId, Promise<AudioBuffer | null>>();
  private gruposRetidos = new Map<GrupoEfeitosId, number>();
  private loopsAtivos = new Map<IdLoopAudio, LoopAtivo>();
  private ultimoDisparoSfx = new Map<EfeitoSonoroId, number>();

  // Elemento único gerenciado para música de fundo
  private trilhaAlvo: TrilhaMusicaId | null = null;
  private audioMusicaAtivo: HTMLAudioElement | null = null;
  private trilhaTocando: TrilhaMusicaId | null = null;
  private audiosDescartando = new Set<HTMLAudioElement>();
  private geracaoTrilha = 0;
  private frameCrossfade: number | null = null;

  private ouvintes = new Set<(prefs: PreferenciasAudio) => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      this.inicializarNoCliente();
    }
  }

  private inicializarNoCliente(): void {
    if (this.inicializado) return;
    this.inicializado = true;
    this.preferencias = this.carregarPreferenciasLocais();
    this.documentoOculto = document.visibilityState === 'hidden';

    const desbloquear = () => {
      this.interagidoPeloUsuario = true;
      void this.desbloquearAudio();
    };

    window.addEventListener('pointerdown', desbloquear, { passive: true });
    window.addEventListener('touchstart', desbloquear, { passive: true });
    window.addEventListener('keydown', desbloquear, { passive: true });
    document.addEventListener('visibilitychange', () => {
      this.documentoOculto = document.visibilityState === 'hidden';
      if (this.documentoOculto) {
        if (this.audioMusicaAtivo && !this.audioMusicaAtivo.paused) {
          this.audioMusicaAtivo.pause();
        }
      } else {
        void this.sincronizarMusica();
      }
    });

    (
      window as unknown as {
        __MICO_AUDIO__?: {
          obterDiagnostico: () => DiagnosticoAudio;
          gerenciador: GerenciadorAudioMico;
        };
      }
    ).__MICO_AUDIO__ = {
      obterDiagnostico: () => this.obterDiagnostico(),
      gerenciador: this,
    };
  }

  private carregarPreferenciasLocais(): PreferenciasAudio {
    try {
      const bruto = window.localStorage.getItem(CHAVE_STORAGE_AUDIO);
      if (bruto) {
        const lido = JSON.parse(bruto) as Partial<PreferenciasAudio>;
        return {
          ativo:
            typeof lido.ativo === 'boolean'
              ? lido.ativo
              : PREFERENCIAS_AUDIO_INICIAIS.ativo,
          musicaAtiva:
            typeof lido.musicaAtiva === 'boolean'
              ? lido.musicaAtiva
              : PREFERENCIAS_AUDIO_INICIAIS.musicaAtiva,
          efeitosAtivos:
            typeof lido.efeitosAtivos === 'boolean'
              ? lido.efeitosAtivos
              : PREFERENCIAS_AUDIO_INICIAIS.efeitosAtivos,
          volumeMusica: arredondarVolume(
            typeof lido.volumeMusica === 'number'
              ? lido.volumeMusica
              : PREFERENCIAS_AUDIO_INICIAIS.volumeMusica,
          ),
          volumeEfeitos: arredondarVolume(
            typeof lido.volumeEfeitos === 'number'
              ? lido.volumeEfeitos
              : PREFERENCIAS_AUDIO_INICIAIS.volumeEfeitos,
          ),
        };
      }

      // Migração transparente da chave antiga ('0' = silenciado)
      const legado = window.localStorage.getItem(CHAVE_LEGADA_SOM);
      if (legado === '0') {
        return { ...PREFERENCIAS_AUDIO_INICIAIS, ativo: false };
      }
    } catch {
      // Ignora falhas de storage bloqueado
    }
    return { ...PREFERENCIAS_AUDIO_INICIAIS };
  }

  private salvarPreferenciasLocais(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        CHAVE_STORAGE_AUDIO,
        JSON.stringify(this.preferencias),
      );
      window.localStorage.setItem(
        CHAVE_LEGADA_SOM,
        this.preferencias.ativo ? '1' : '0',
      );
    } catch {
      // Silencioso em modo privado restrito
    }
  }

  private emitirPreferencias(): void {
    const copia = this.obterPreferencias();
    this.ouvintes.forEach((cb) => cb(copia));
  }

  public assinar(cb: (prefs: PreferenciasAudio) => void): () => void {
    this.ouvintes.add(cb);
    return () => {
      this.ouvintes.delete(cb);
    };
  }

  public obterPreferencias(): PreferenciasAudio {
    return { ...this.preferencias };
  }

  public atualizarPreferencias(
    parcial: Partial<PreferenciasAudio>,
    persistirLocal = true,
  ): PreferenciasAudio {
    const proximo: PreferenciasAudio = {
      ativo:
        typeof parcial.ativo === 'boolean'
          ? parcial.ativo
          : this.preferencias.ativo,
      musicaAtiva:
        typeof parcial.musicaAtiva === 'boolean'
          ? parcial.musicaAtiva
          : this.preferencias.musicaAtiva,
      efeitosAtivos:
        typeof parcial.efeitosAtivos === 'boolean'
          ? parcial.efeitosAtivos
          : this.preferencias.efeitosAtivos,
      volumeMusica:
        typeof parcial.volumeMusica === 'number'
          ? arredondarVolume(parcial.volumeMusica)
          : this.preferencias.volumeMusica,
      volumeEfeitos:
        typeof parcial.volumeEfeitos === 'number'
          ? arredondarVolume(parcial.volumeEfeitos)
          : this.preferencias.volumeEfeitos,
    };

    this.preferencias = proximo;
    if (persistirLocal) {
      this.salvarPreferenciasLocais();
    }

    this.atualizarGanhosEmTempoReal();
    void this.sincronizarMusica();
    this.emitirPreferencias();
    return this.obterPreferencias();
  }

  private atualizarGanhosEmTempoReal(): void {
    const sfxHabilitado =
      this.preferencias.ativo &&
      this.preferencias.efeitosAtivos &&
      this.preferencias.volumeEfeitos > 0;
    const ganhoSfx = sfxHabilitado ? this.preferencias.volumeEfeitos : 0;

    if (this.ctx && this.ganhoMasterSfx) {
      this.ganhoMasterSfx.gain.setTargetAtTime(
        ganhoSfx,
        this.ctx.currentTime,
        0.02,
      );
    }

    if (this.audioMusicaAtivo && this.trilhaTocando && this.frameCrossfade === null) {
      const def = CATALOGO_MUSICAS[this.trilhaTocando];
      const deveTocar = this.musicaDeveTocar();
      this.audioMusicaAtivo.volume = deveTocar
        ? this.calcularVolumeMusica(def.ganhoBase)
        : 0;
    }
  }

  private musicaDeveTocar(): boolean {
    return (
      this.preferencias.ativo &&
      this.preferencias.musicaAtiva &&
      this.preferencias.volumeMusica > 0 &&
      !this.documentoOculto &&
      this.trilhaAlvo !== null
    );
  }

  private calcularVolumeMusica(ganhoBase: number): number {
    return limitar(this.preferencias.volumeMusica * ganhoBase, 0, 1);
  }

  private garantirContextoAudio(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.ganhoMasterSfx = this.ctx.createGain();
      const sfxAtivo =
        this.preferencias.ativo &&
        this.preferencias.efeitosAtivos &&
        this.preferencias.volumeEfeitos > 0;
      this.ganhoMasterSfx.gain.value = sfxAtivo
        ? this.preferencias.volumeEfeitos
        : 0;
      this.ganhoMasterSfx.connect(this.ctx.destination);
    }

    return this.ctx;
  }

  public async desbloquearAudio(): Promise<void> {
    const ctx = this.garantirContextoAudio();
    if (ctx && ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Alguns navegadores aguardam interação mais recente
      }
    }

    if (this.trilhaAlvo && this.musicaDeveTocar()) {
      await this.sincronizarMusica();
    }

    void this.precarregarGrupo('essenciais');
  }

  public async definirTrilha(id: TrilhaMusicaId | null): Promise<void> {
    this.trilhaAlvo = id;
    await this.sincronizarMusica();
  }

  private descartarElementoAudio(el: HTMLAudioElement | null): void {
    if (!el) return;
    this.audiosDescartando.delete(el);
    try {
      el.pause();
      el.removeAttribute('src');
      el.load();
    } catch {
      // Ignora erro ao descartar elemento removido
    }
  }

  private cancelarCrossfade(): void {
    if (this.frameCrossfade !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.frameCrossfade);
      this.frameCrossfade = null;
    }
    this.audiosDescartando.forEach((el) => this.descartarElementoAudio(el));
    this.audiosDescartando.clear();
  }

  private async sincronizarMusica(): Promise<void> {
    if (typeof window === 'undefined') return;

    const geracao = ++this.geracaoTrilha;

    if (!this.musicaDeveTocar() || !this.trilhaAlvo) {
      this.cancelarCrossfade();
      if (this.audioMusicaAtivo && !this.audioMusicaAtivo.paused) {
        this.audioMusicaAtivo.pause();
      }
      return;
    }

    const trilhaDestino = this.trilhaAlvo;
    const defDestino = CATALOGO_MUSICAS[trilhaDestino];
    const volumeAlvo = this.calcularVolumeMusica(defDestino.ganhoBase);

    // Mesma trilha já carregada: apenas retoma sem duplicar elemento
    if (this.audioMusicaAtivo && this.trilhaTocando === trilhaDestino) {
      if (this.frameCrossfade === null) {
        this.audioMusicaAtivo.volume = volumeAlvo;
      }
      if (this.audioMusicaAtivo.paused) {
        try {
          await this.audioMusicaAtivo.play();
          if (geracao === this.geracaoTrilha) {
            this.aguardandoInteracao = false;
          }
        } catch {
          this.aguardandoInteracao = true;
        }
      }
      return;
    }

    // Troca de trilha: cria novo elemento e aplica crossfade suave encerrando o anterior
    this.cancelarCrossfade();
    const anterior = this.audioMusicaAtivo;

    const novoAudio = new Audio(defDestino.url);
    novoAudio.loop = true;
    novoAudio.preload = 'auto';
    novoAudio.volume = anterior ? 0 : volumeAlvo;

    this.audioMusicaAtivo = novoAudio;
    this.trilhaTocando = trilhaDestino;

    try {
      await novoAudio.play();
    } catch {
      // Falha por política de autoplay antes da 1ª interação do usuário
      if (geracao !== this.geracaoTrilha) {
        this.descartarElementoAudio(novoAudio);
        return;
      }
      this.descartarElementoAudio(anterior);
      this.aguardandoInteracao = true;
      return;
    }

    if (geracao !== this.geracaoTrilha) {
      this.descartarElementoAudio(novoAudio);
      this.descartarElementoAudio(anterior);
      return;
    }

    this.aguardandoInteracao = false;

    if (!anterior) {
      novoAudio.volume = this.calcularVolumeMusica(defDestino.ganhoBase);
      return;
    }

    const volumeInicialAnterior = anterior.volume;
    this.audiosDescartando.add(anterior);
    const inicio = performance.now();

    const animarFade = (agora: number) => {
      if (geracao !== this.geracaoTrilha || this.audioMusicaAtivo !== novoAudio) {
        this.descartarElementoAudio(anterior);
        this.frameCrossfade = null;
        return;
      }

      const progresso = Math.min(1, (agora - inicio) / DURACAO_CROSSFADE_MS);
      const alvoAtual = this.musicaDeveTocar()
        ? this.calcularVolumeMusica(defDestino.ganhoBase)
        : 0;

      novoAudio.volume = limitar(alvoAtual * progresso, 0, 1);
      anterior.volume = limitar(volumeInicialAnterior * (1 - progresso), 0, 1);

      if (progresso < 1) {
        this.frameCrossfade = window.requestAnimationFrame(animarFade);
      } else {
        this.frameCrossfade = null;
        this.descartarElementoAudio(anterior);
      }
    };

    this.frameCrossfade = window.requestAnimationFrame(animarFade);
  }

  private async carregarBuffer(
    id: EfeitoSonoroId,
  ): Promise<AudioBuffer | null> {
    const jaEmCache = this.cacheBuffers.get(id);
    if (jaEmCache) return jaEmCache;

    const emCurso = this.promessasDecode.get(id);
    if (emCurso) return emCurso;

    const ctx = this.garantirContextoAudio();
    if (!ctx) return null;

    const def = CATALOGO_EFEITOS[id];
    const promessa = (async () => {
      try {
        const resposta = await fetch(def.url);
        if (!resposta.ok) return null;
        const dados = await resposta.arrayBuffer();
        const buffer = await ctx.decodeAudioData(dados);
        this.cacheBuffers.set(id, buffer);
        return buffer;
      } catch {
        return null;
      } finally {
        this.promessasDecode.delete(id);
      }
    })();

    this.promessasDecode.set(id, promessa);
    return promessa;
  }

  public async precarregarGrupo(grupo: GrupoEfeitosId): Promise<void> {
    if (typeof window === 'undefined') return;
    const contagem = this.gruposRetidos.get(grupo) ?? 0;
    this.gruposRetidos.set(grupo, contagem + 1);

    const efeitos = GRUPOS_EFEITOS[grupo];
    await Promise.all(efeitos.map((id) => this.carregarBuffer(id)));
  }

  public liberarGrupo(grupo: GrupoEfeitosId): void {
    if (grupo === 'essenciais') return;
    const atual = this.gruposRetidos.get(grupo) ?? 0;
    if (atual <= 1) {
      this.gruposRetidos.delete(grupo);
    } else {
      this.gruposRetidos.set(grupo, atual - 1);
      return;
    }

    // Remove do cache apenas buffers exclusivos de grupos não retidos no momento
    const efeitosMantidos = new Set<EfeitoSonoroId>(GRUPOS_EFEITOS.essenciais);
    this.gruposRetidos.forEach((qtd, grupoAtivo) => {
      if (qtd > 0) {
        GRUPOS_EFEITOS[grupoAtivo].forEach((id) => efeitosMantidos.add(id));
      }
    });

    for (const id of GRUPOS_EFEITOS[grupo]) {
      if (!efeitosMantidos.has(id)) {
        this.cacheBuffers.delete(id);
      }
    }
  }

  public tocarEfeito(
    id: EfeitoSonoroId,
    opcoes: OpcoesEfeitoSonoro = {},
  ): void {
    if (typeof window === 'undefined') return;
    if (
      !this.preferencias.ativo ||
      !this.preferencias.efeitosAtivos ||
      this.preferencias.volumeEfeitos <= 0
    ) {
      return;
    }

    const agora = performance.now();
    const throttle = opcoes.throttleMs ?? 0;
    if (throttle > 0) {
      const ultimo = this.ultimoDisparoSfx.get(id) ?? 0;
      if (agora - ultimo < throttle) return;
      this.ultimoDisparoSfx.set(id, agora);
    }

    const ctx = this.garantirContextoAudio();
    if (!ctx || !this.ganhoMasterSfx) return;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => null);
    }

    const buffer = this.cacheBuffers.get(id);
    if (buffer) {
      this.reproduzirBuffer(id, buffer, opcoes);
      return;
    }

    const inicioCarga = performance.now();
    void this.carregarBuffer(id).then((decodificado) => {
      if (!decodificado) return;
      // Evita efeito atrasado caso o decode demore demais em rede lenta
      if (performance.now() - inicioCarga > 450) return;
      this.reproduzirBuffer(id, decodificado, opcoes);
    });
  }

  private reproduzirBuffer(
    id: EfeitoSonoroId,
    buffer: AudioBuffer,
    opcoes: OpcoesEfeitoSonoro,
  ): void {
    const ctx = this.ctx;
    const destino = this.ganhoMasterSfx;
    if (!ctx || !destino) return;
    if (
      !this.preferencias.ativo ||
      !this.preferencias.efeitosAtivos ||
      this.preferencias.volumeEfeitos <= 0
    ) {
      return;
    }

    const def = CATALOGO_EFEITOS[id];
    const fonte = ctx.createBufferSource();
    fonte.buffer = buffer;
    fonte.playbackRate.value = limitar(opcoes.playbackRate ?? 1, 0.5, 2.0);

    const ganhoIndividual = ctx.createGain();
    ganhoIndividual.gain.value = limitar(
      def.ganhoBase * (opcoes.volume ?? 1),
      0,
      1.5,
    );

    fonte.connect(ganhoIndividual);
    ganhoIndividual.connect(destino);
    fonte.onended = () => {
      fonte.disconnect();
      ganhoIndividual.disconnect();
    };
    fonte.start();
  }

  public async iniciarLoop(
    loopId: IdLoopAudio,
    efeitoId: EfeitoSonoroId,
    opcoes: { volume?: number; playbackRate?: number } = {},
  ): Promise<void> {
    if (typeof window === 'undefined') return;
    if (this.loopsAtivos.has(loopId)) {
      this.atualizarLoop(loopId, opcoes);
      return;
    }

    const ctx = this.garantirContextoAudio();
    if (!ctx || !this.ganhoMasterSfx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => null);
    }

    const buffer = await this.carregarBuffer(efeitoId);
    if (!buffer || this.loopsAtivos.has(loopId)) return;

    const def = CATALOGO_EFEITOS[efeitoId];
    const fonte = ctx.createBufferSource();
    fonte.buffer = buffer;
    fonte.loop = true;
    fonte.playbackRate.value = limitar(opcoes.playbackRate ?? 1, 0.5, 2.2);

    const ganhoNo = ctx.createGain();
    const volumeRelativo = limitar(opcoes.volume ?? 1, 0, 1.5);
    ganhoNo.gain.setValueAtTime(0.001, ctx.currentTime);
    ganhoNo.gain.linearRampToValueAtTime(
      limitar(def.ganhoBase * volumeRelativo, 0, 1.5),
      ctx.currentTime + 0.14,
    );

    fonte.connect(ganhoNo);
    ganhoNo.connect(this.ganhoMasterSfx);
    fonte.start();

    this.loopsAtivos.set(loopId, {
      fonte,
      ganhoNo,
      ganhoBase: def.ganhoBase,
      volumeRelativo,
    });
  }

  public atualizarLoop(
    loopId: IdLoopAudio,
    opcoes: { volume?: number; playbackRate?: number },
  ): void {
    const loop = this.loopsAtivos.get(loopId);
    if (!loop || !this.ctx) return;

    if (typeof opcoes.playbackRate === 'number') {
      loop.fonte.playbackRate.setTargetAtTime(
        limitar(opcoes.playbackRate, 0.5, 2.2),
        this.ctx.currentTime,
        0.06,
      );
    }
    if (typeof opcoes.volume === 'number') {
      loop.volumeRelativo = limitar(opcoes.volume, 0, 1.5);
      loop.ganhoNo.gain.setTargetAtTime(
        limitar(loop.ganhoBase * loop.volumeRelativo, 0, 1.5),
        this.ctx.currentTime,
        0.06,
      );
    }
  }

  public pararLoop(loopId: IdLoopAudio): void {
    const loop = this.loopsAtivos.get(loopId);
    if (!loop) return;
    this.loopsAtivos.delete(loopId);

    const ctx = this.ctx;
    if (!ctx) {
      try {
        loop.fonte.stop();
        loop.fonte.disconnect();
        loop.ganhoNo.disconnect();
      } catch {
        // Ignora erro se já parado
      }
      return;
    }

    try {
      const agora = ctx.currentTime;
      loop.ganhoNo.gain.cancelScheduledValues(agora);
      loop.ganhoNo.gain.setTargetAtTime(0.0001, agora, 0.03);
      loop.fonte.stop(agora + 0.12);
      loop.fonte.onended = () => {
        loop.fonte.disconnect();
        loop.ganhoNo.disconnect();
      };
    } catch {
      try {
        loop.fonte.disconnect();
        loop.ganhoNo.disconnect();
      } catch {
        // Ignora
      }
    }
  }

  public pararTodosLoops(): void {
    Array.from(this.loopsAtivos.keys()).forEach((id) => this.pararLoop(id));
  }

  public obterDiagnostico(): DiagnosticoAudio {
    const ativos =
      (this.audioMusicaAtivo && !this.audioMusicaAtivo.paused ? 1 : 0) +
      Array.from(this.audiosDescartando).filter((a) => !a.paused).length;

    return {
      trilhaAlvo: this.trilhaAlvo,
      trilhaTocando:
        this.audioMusicaAtivo && !this.audioMusicaAtivo.paused
          ? this.trilhaTocando
          : null,
      elementosMusicaAtivos: ativos,
      aguardandoInteracao: this.aguardandoInteracao && !this.interagidoPeloUsuario,
      contextoEstado: this.ctx?.state ?? 'uninitialized',
      buffersEmCache: Array.from(this.cacheBuffers.keys()),
      gruposRetidos: Array.from(this.gruposRetidos.keys()),
      loopsAtivos: Array.from(this.loopsAtivos.keys()),
      preferencias: this.obterPreferencias(),
    };
  }
}

export const gerenciadorAudio = new GerenciadorAudioMico();
