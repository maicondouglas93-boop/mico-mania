'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { usePathname } from 'next/navigation';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import { atualizarPreferenciasAudio } from '@/servicos/api';
import {
  CATALOGO_MUSICAS,
  PREFERENCIAS_AUDIO_INICIAIS,
  resolverTrilhaPorRota,
} from './catalogoAudio';
import { gerenciadorAudio } from './gerenciadorAudio';
import { PreferenciasAudio, TrilhaMusicaId } from './tiposAudio';

interface ContextoAudioValor {
  preferencias: PreferenciasAudio;
  trilhaAtual: TrilhaMusicaId;
  rotuloTrilhaAtual: string;
  sincronizandoConta: boolean;
  atualizarPreferencias: (parcial: Partial<PreferenciasAudio>) => void;
  alternarSomGeral: () => boolean;
}

const ContextoAudio = createContext<ContextoAudioValor | null>(null);

export function ProvedorAudio({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { usuario, token } = useAutenticacao();

  const [preferencias, setPreferencias] = useState<PreferenciasAudio>(() =>
    typeof window !== 'undefined'
      ? gerenciadorAudio.obterPreferencias()
      : PREFERENCIAS_AUDIO_INICIAIS,
  );
  const [trilhaAtual, setTrilhaAtual] = useState<TrilhaMusicaId>(() =>
    resolverTrilhaPorRota(pathname),
  );
  const [sincronizandoConta, setSincronizandoConta] = useState(false);

  const timerPersistenciaRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const ultimoUsuarioSincronizadoRef = useRef<string | null>(null);
  const pendentesBackendRef = useRef<Partial<PreferenciasAudio>>({});

  // Mantém o estado React sincronizado com o singleton de áudio
  useEffect(() => {
    setPreferencias(gerenciadorAudio.obterPreferencias());
    return gerenciadorAudio.assinar((novas) => {
      setPreferencias(novas);
    });
  }, []);

  // Limpa loops contínuos e alterna música suavemente conforme a rota ativa
  useEffect(() => {
    const trilha = resolverTrilhaPorRota(pathname);
    setTrilhaAtual(trilha);
    gerenciadorAudio.pararTodosLoops();
    void gerenciadorAudio.definirTrilha(trilha);
  }, [pathname]);

  // Aplica preferências vindas da conta ao entrar / carregar perfil
  useEffect(() => {
    if (!usuario) {
      ultimoUsuarioSincronizadoRef.current = null;
      return;
    }

    if (
      usuario.preferenciasAudio &&
      ultimoUsuarioSincronizadoRef.current !== usuario.id
    ) {
      ultimoUsuarioSincronizadoRef.current = usuario.id;
      gerenciadorAudio.atualizarPreferencias(usuario.preferenciasAudio, true);
    }
  }, [usuario]);

  useEffect(() => {
    return () => {
      if (timerPersistenciaRef.current) {
        clearTimeout(timerPersistenciaRef.current);
      }
    };
  }, []);

  const agendarPersistenciaBackend = useCallback(
    (parcial: Partial<PreferenciasAudio>) => {
      if (!token) return;
      pendentesBackendRef.current = {
        ...pendentesBackendRef.current,
        ...parcial,
      };
      if (timerPersistenciaRef.current) {
        clearTimeout(timerPersistenciaRef.current);
      }

      timerPersistenciaRef.current = setTimeout(() => {
        const carga = pendentesBackendRef.current;
        pendentesBackendRef.current = {};
        if (Object.keys(carga).length === 0) return;

        setSincronizandoConta(true);
        void atualizarPreferenciasAudio(token, carga)
          .catch(() => {
            // Preferências locais continuam intactas mesmo em erro transitório de rede
          })
          .finally(() => {
            setSincronizandoConta(false);
          });
      }, 380);
    },
    [token],
  );

  const atualizarPreferencias = useCallback(
    (parcial: Partial<PreferenciasAudio>) => {
      void gerenciadorAudio.desbloquearAudio();
      gerenciadorAudio.atualizarPreferencias(parcial, true);
      agendarPersistenciaBackend(parcial);
    },
    [agendarPersistenciaBackend],
  );

  const alternarSomGeral = useCallback(() => {
    const proximoAtivo = !gerenciadorAudio.obterPreferencias().ativo;
    atualizarPreferencias({ ativo: proximoAtivo });
    if (proximoAtivo) {
      gerenciadorAudio.tocarEfeito('ui-clique', { throttleMs: 60 });
    }
    return proximoAtivo;
  }, [atualizarPreferencias]);

  return (
    <ContextoAudio.Provider
      value={{
        preferencias,
        trilhaAtual,
        rotuloTrilhaAtual: CATALOGO_MUSICAS[trilhaAtual].rotulo,
        sincronizandoConta,
        atualizarPreferencias,
        alternarSomGeral,
      }}
    >
      {children}
    </ContextoAudio.Provider>
  );
}

export function useAudio(): ContextoAudioValor {
  const ctx = useContext(ContextoAudio);
  if (!ctx) {
    throw new Error('useAudio deve ser utilizado dentro de ProvedorAudio.');
  }
  return ctx;
}
