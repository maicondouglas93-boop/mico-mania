import { criarAplicativo } from './aplicativo';
import { obterAmbiente } from './configuracoes/ambiente';
import { desconectarBancoDados } from './configuracoes/bancoDados';

function iniciarServidor(): void {
  let ambiente;

  try {
    ambiente = obterAmbiente();
  } catch (erro) {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exit(1);
  }

  const aplicativo = criarAplicativo({
    origensCors: ambiente.origensCors,
    ambienteExecucao: ambiente.nodeEnv,
    modoOperacao: ambiente.modoOperacao,
    jwtSecret: ambiente.jwtSecret,
    jwtExpiracao: ambiente.jwtExpiracao,
    provedorDeposito: ambiente.provedorDeposito,
    mercadoPagoAccessToken: ambiente.mercadoPagoAccessToken,
    mercadoPagoWebhookSecret: ambiente.mercadoPagoWebhookSecret,
    mercadoPagoNotificationUrl: ambiente.mercadoPagoNotificationUrl,
    mercadoPagoNomeEmpresa: ambiente.mercadoPagoNomeEmpresa,
    mercadoPagoDescricaoPix: ambiente.mercadoPagoDescricaoPix,
    mercadoPagoExpiracaoMinutos: ambiente.mercadoPagoExpiracaoMinutos,
    infinitePayApiKey: ambiente.infinitePayApiKey,
    infinitePayHandle: ambiente.infinitePayHandle,
    infinitePayRedirectUrl: ambiente.infinitePayRedirectUrl,
    infinitePayWebhookUrl: ambiente.infinitePayWebhookUrl,
    infinitePayWebhookToken: ambiente.infinitePayWebhookToken,
    infinitePayDescricao: ambiente.infinitePayDescricao,
    asaasApiKey: ambiente.asaasApiKey,
    asaasAmbiente: ambiente.asaasAmbiente,
    asaasWebhookToken: ambiente.asaasWebhookToken,
  });

  const servidor = aplicativo.listen(ambiente.porta, () => {
    console.info(
      `[cassino-platform-backend] Servidor ativo na porta ${ambiente.porta} (ambiente=${ambiente.nodeEnv}, modo=${ambiente.modoOperacao}).`,
    );
  });

  // Keep-alive periódico para manter o serviço ativo no plano gratuito do Render
  const urlBaseKeepAlive = (
    process.env.KEEP_ALIVE_URL?.trim() ||
    process.env.RENDER_EXTERNAL_URL?.trim() ||
    ''
  ).replace(/\/+$/, '');
  const intervaloBruto = Number(process.env.KEEP_ALIVE_INTERVALO_MINUTOS);
  const intervaloMinutos = Number.isFinite(intervaloBruto)
    ? Math.max(1, Math.min(14, Math.floor(intervaloBruto)))
    : 10;

  let intervaloKeepAlive: ReturnType<typeof setInterval> | null = null;
  if (urlBaseKeepAlive && process.env.KEEP_ALIVE_ATIVO !== 'false') {
    const urlHealth = `${urlBaseKeepAlive}/health`;
    intervaloKeepAlive = setInterval(() => {
      void fetch(urlHealth, {
        method: 'GET',
        signal: AbortSignal.timeout(10_000),
      }).catch((erro) => {
        console.warn(
          '[keep-alive] Falha ao consultar /health:',
          erro instanceof Error ? erro.message : erro,
        );
      });
    }, intervaloMinutos * 60_000);
    intervaloKeepAlive.unref();
    console.info(
      `[keep-alive] Ativo a cada ${intervaloMinutos} minuto(s) em ${urlHealth}.`,
    );
  }

  const encerrarGraciosamente = async (sinal: string): Promise<void> => {
    console.info(`[cassino-platform-backend] Recebido ${sinal}. Encerrando servidor...`);

    if (intervaloKeepAlive) {
      clearInterval(intervaloKeepAlive);
      intervaloKeepAlive = null;
    }

    servidor.close(async () => {
      await desconectarBancoDados();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => {
    void encerrarGraciosamente('SIGINT');
  });

  process.on('SIGTERM', () => {
    void encerrarGraciosamente('SIGTERM');
  });
}

iniciarServidor();
