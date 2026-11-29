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

  const encerrarGraciosamente = async (sinal: string): Promise<void> => {
    console.info(`[cassino-platform-backend] Recebido ${sinal}. Encerrando servidor...`);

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
