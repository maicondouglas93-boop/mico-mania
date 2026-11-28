'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

interface EventoBeforeInstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface EstadoDiagnosticoPwa {
  swRegistrado: boolean;
  swControlando: boolean;
  instalado: boolean;
  podeInstalarNativo: boolean;
  ehIosSafari: boolean;
  offline: boolean;
  atualizacaoDisponivel: boolean;
}

interface ValorContextoPwa {
  swRegistrado: boolean;
  swControlando: boolean;
  instalado: boolean;
  podeInstalarNativo: boolean;
  ehIosSafari: boolean;
  offline: boolean;
  atualizacaoDisponivel: boolean;
  bannerDispensado: boolean;
  modalIosAberto: boolean;
  instalarApp: () => Promise<boolean>;
  dispensarBanner: () => void;
  abrirModalIos: () => void;
  fecharModalIos: () => void;
  aplicarAtualizacao: () => void;
}

const CHAVE_DISPENSA_BANNER = 'mico_mania_pwa_dispensado_ate';
const DIAS_DISPENSA_MS = 7 * 24 * 60 * 60 * 1000;

const ContextoPwa = createContext<ValorContextoPwa | null>(null);

function detectarIosSafari(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent || '';
  const ehIos = /iPad|iPhone|iPod/.test(ua);
  const ehSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  return ehIos && ehSafari;
}

function detectarModoStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const matchStandalone = window.matchMedia?.(
    '(display-mode: standalone)',
  ).matches;
  const iosStandalone = Boolean(
    (navigator as Navigator & { standalone?: boolean }).standalone,
  );
  return Boolean(matchStandalone || iosStandalone);
}

export function ProvedorPwa({ children }: { children: React.ReactNode }) {
  const [swRegistrado, setSwRegistrado] = useState(false);
  const [swControlando, setSwControlando] = useState(false);
  const [instalado, setInstalado] = useState(false);
  const [eventoInstalacao, setEventoInstalacao] =
    useState<EventoBeforeInstallPrompt | null>(null);
  const [ehIosSafari, setEhIosSafari] = useState(false);
  const [offline, setOffline] = useState(false);
  const [atualizacaoDisponivel, setAtualizacaoDisponivel] = useState(false);
  const [bannerDispensado, setBannerDispensado] = useState(false);
  const [modalIosAberto, setModalIosAberto] = useState(false);

  const workerEmEsperaRef = useRef<ServiceWorker | null>(null);
  const recarregandoPorAtualizacaoRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    setInstalado(detectarModoStandalone());
    setEhIosSafari(detectarIosSafari());
    setOffline(!navigator.onLine);
    setSwControlando(Boolean(navigator.serviceWorker?.controller));

    try {
      const ate = Number(window.localStorage.getItem(CHAVE_DISPENSA_BANNER) || '0');
      if (Number.isFinite(ate) && ate > Date.now()) {
        setBannerDispensado(true);
      }
    } catch {
      // Ignora bloqueio de storage
    }

    const mediaStandalone = window.matchMedia?.('(display-mode: standalone)');
    const aoMudarDisplay = () => setInstalado(detectarModoStandalone());
    mediaStandalone?.addEventListener?.('change', aoMudarDisplay);

    const aoFicarOnline = () => setOffline(false);
    const aoFicarOffline = () => setOffline(true);
    window.addEventListener('online', aoFicarOnline);
    window.addEventListener('offline', aoFicarOffline);

    const aoBeforeInstall = (evento: Event) => {
      evento.preventDefault();
      setEventoInstalacao(evento as EventoBeforeInstallPrompt);
    };
    const aoAppInstalled = () => {
      setInstalado(true);
      setEventoInstalacao(null);
      setModalIosAberto(false);
    };
    window.addEventListener('beforeinstallprompt', aoBeforeInstall);
    window.addEventListener('appinstalled', aoAppInstalled);

    const contextoSeguro =
      window.isSecureContext ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';

    let removerControllerChange: (() => void) | undefined;

    if ('serviceWorker' in navigator && contextoSeguro) {
      const aoControllerChange = () => {
        setSwControlando(Boolean(navigator.serviceWorker.controller));
        if (recarregandoPorAtualizacaoRef.current) {
          window.location.reload();
        }
      };
      navigator.serviceWorker.addEventListener(
        'controllerchange',
        aoControllerChange,
      );
      removerControllerChange = () =>
        navigator.serviceWorker.removeEventListener(
          'controllerchange',
          aoControllerChange,
        );

      void navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((registro) => {
          setSwRegistrado(true);
          setSwControlando(Boolean(navigator.serviceWorker.controller));

          if (registro.waiting) {
            workerEmEsperaRef.current = registro.waiting;
            setAtualizacaoDisponivel(true);
          }

          registro.addEventListener('updatefound', () => {
            const instalando = registro.installing;
            if (!instalando) return;
            instalando.addEventListener('statechange', () => {
              if (
                instalando.state === 'installed' &&
                navigator.serviceWorker.controller
              ) {
                workerEmEsperaRef.current = instalando;
                setAtualizacaoDisponivel(true);
              }
            });
          });
        })
        .catch(() => {
          // Mantém app funcional caso registro de SW seja recusado
        });
    }

    return () => {
      mediaStandalone?.removeEventListener?.('change', aoMudarDisplay);
      window.removeEventListener('online', aoFicarOnline);
      window.removeEventListener('offline', aoFicarOffline);
      window.removeEventListener('beforeinstallprompt', aoBeforeInstall);
      window.removeEventListener('appinstalled', aoAppInstalled);
      removerControllerChange?.();
    };
  }, []);

  const estadoDiagnostico = useMemo<EstadoDiagnosticoPwa>(
    () => ({
      swRegistrado,
      swControlando,
      instalado,
      podeInstalarNativo: Boolean(eventoInstalacao),
      ehIosSafari,
      offline,
      atualizacaoDisponivel,
    }),
    [
      swRegistrado,
      swControlando,
      instalado,
      eventoInstalacao,
      ehIosSafari,
      offline,
      atualizacaoDisponivel,
    ],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    (
      window as unknown as {
        __MICO_PWA__?: { obterEstado: () => EstadoDiagnosticoPwa };
      }
    ).__MICO_PWA__ = {
      obterEstado: () => estadoDiagnostico,
    };
  }, [estadoDiagnostico]);

  const dispensarBanner = useCallback(() => {
    setBannerDispensado(true);
    try {
      window.localStorage.setItem(
        CHAVE_DISPENSA_BANNER,
        String(Date.now() + DIAS_DISPENSA_MS),
      );
    } catch {
      // Ignora bloqueio de storage
    }
  }, []);

  const instalarApp = useCallback(async () => {
    if (!eventoInstalacao) {
      if (ehIosSafari && !instalado) {
        setModalIosAberto(true);
      }
      return false;
    }

    try {
      await eventoInstalacao.prompt();
      const escolha = await eventoInstalacao.userChoice;
      setEventoInstalacao(null);
      if (escolha.outcome === 'accepted') {
        setInstalado(true);
        return true;
      }
      dispensarBanner();
      return false;
    } catch {
      return false;
    }
  }, [eventoInstalacao, ehIosSafari, instalado, dispensarBanner]);

  const abrirModalIos = useCallback(() => setModalIosAberto(true), []);
  const fecharModalIos = useCallback(() => setModalIosAberto(false), []);

  const aplicarAtualizacao = useCallback(() => {
    const esperando = workerEmEsperaRef.current;
    if (!esperando) {
      window.location.reload();
      return;
    }
    recarregandoPorAtualizacaoRef.current = true;
    esperando.postMessage({ tipo: 'PULAR_ESPERA' });
  }, []);

  const valor = useMemo<ValorContextoPwa>(
    () => ({
      swRegistrado,
      swControlando,
      instalado,
      podeInstalarNativo: Boolean(eventoInstalacao),
      ehIosSafari,
      offline,
      atualizacaoDisponivel,
      bannerDispensado,
      modalIosAberto,
      instalarApp,
      dispensarBanner,
      abrirModalIos,
      fecharModalIos,
      aplicarAtualizacao,
    }),
    [
      swRegistrado,
      swControlando,
      instalado,
      eventoInstalacao,
      ehIosSafari,
      offline,
      atualizacaoDisponivel,
      bannerDispensado,
      modalIosAberto,
      instalarApp,
      dispensarBanner,
      abrirModalIos,
      fecharModalIos,
      aplicarAtualizacao,
    ],
  );

  return <ContextoPwa.Provider value={valor}>{children}</ContextoPwa.Provider>;
}

export function usePwa(): ValorContextoPwa {
  const ctx = useContext(ContextoPwa);
  if (!ctx) {
    throw new Error('usePwa deve ser usado dentro de ProvedorPwa');
  }
  return ctx;
}
