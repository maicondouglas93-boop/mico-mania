'use client';

import { useEffect } from 'react';
import { gerenciadorAudio } from './gerenciadorAudio';
import { GrupoEfeitosId } from './tiposAudio';

/**
 * Pré-carrega os efeitos sonoros específicos de um jogo na montagem
 * e libera buffers não compartilhados ao desmontar.
 */
export function useAudioJogo(grupo: Exclude<GrupoEfeitosId, 'essenciais'>): void {
  useEffect(() => {
    void gerenciadorAudio.precarregarGrupo(grupo);

    return () => {
      gerenciadorAudio.pararTodosLoops();
      gerenciadorAudio.liberarGrupo(grupo);
    };
  }, [grupo]);
}
