import { randomUUID, timingSafeEqual } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  DepositoPixRegistro,
  FiltroDepositos,
  RepositorioDeposito,
} from '../modelos/depositoModelo';
import type { RepositorioIndicacao } from '../modelos/indicacaoModelo';
import { RepositorioUsuario } from '../modelos/usuarioModelo';
import { deCentavos, paraCentavos } from '../utilitarios/moeda';
import { ClienteAsaas } from './asaasCliente';

export const VALOR_MINIMO_DEPOSITO_CENTAVOS = 500; // R$ 5,00
export const VALOR_MAXIMO_DEPOSITO_CENTAVOS = 500_000; // R$ 5.000,00

export interface DependenciasDepositoServico {
  repositorioDeposito: RepositorioDeposito;
  repositorioUsuario: RepositorioUsuario;
  repositorioIndicacao?: RepositorioIndicacao;
  clienteAsaas: ClienteAsaas;
  asaasWebhookToken: string;
}

export interface EntradaGerarDepositoPix {
  valor: number;
  chaveIdempotencia?: string;
}

export interface RespostaGerarDepositoPix {
  deposito: DepositoPixRegistro;
  idempotente: boolean;
}

export interface PayloadWebhookAsaas {
  event: string;
  payment?: {
    id: string;
    value?: number;
    status?: string;
  };
  [chave: string]: unknown;
}

export interface RespostaWebhookAsaas {
  processado: boolean;
  acao: string;
  deposito?: DepositoPixRegistro;
}

export interface DepositoServico {
  gerarDepositoPix(
    usuarioId: string,
    entrada: EntradaGerarDepositoPix,
  ): Promise<RespostaGerarDepositoPix>;
  processarWebhookAsaas(
    tokenRecebido: string,
    payload: PayloadWebhookAsaas,
  ): Promise<RespostaWebhookAsaas>;
  listarDepositosJogador(
    usuarioId: string,
    filtro: FiltroDepositos,
  ): Promise<ResultadoPaginado<DepositoPixRegistro>>;
  listarDepositosAdmin(
    filtro: FiltroDepositos,
  ): Promise<ResultadoPaginado<DepositoPixRegistro>>;
}

function tokensIguaisTempoConstante(esperado: string, recebido: string): boolean {
  const bufEsperado = Buffer.from(esperado, 'utf8');
  const bufRecebido = Buffer.from(recebido, 'utf8');

  if (bufEsperado.length !== bufRecebido.length) {
    return false;
  }

  return timingSafeEqual(bufEsperado, bufRecebido);
}

/**
 * Cria o serviço de geração de cobranças Pix e processamento seguro de webhooks do Asaas.
 */
export function criarDepositoServico(
  dependencias: DependenciasDepositoServico,
): DepositoServico {
  const {
    repositorioDeposito,
    repositorioUsuario,
    repositorioIndicacao,
    clienteAsaas,
    asaasWebhookToken,
  } = dependencias;

  return {
    async gerarDepositoPix(usuarioId, entrada) {
      const valorCentavos = paraCentavos(entrada.valor);

      if (
        valorCentavos < VALOR_MINIMO_DEPOSITO_CENTAVOS ||
        valorCentavos > VALOR_MAXIMO_DEPOSITO_CENTAVOS
      ) {
        throw new ErroAplicacao(
          `O valor do depósito Pix deve estar entre R$ ${(VALOR_MINIMO_DEPOSITO_CENTAVOS / 100).toFixed(2)} e R$ ${(VALOR_MAXIMO_DEPOSITO_CENTAVOS / 100).toFixed(2)}.`,
          400,
          'VALOR_DEPOSITO_FORA_LIMITE',
        );
      }

      const chaveIdempotencia =
        entrada.chaveIdempotencia?.trim() || `deposito:req:${randomUUID()}`;

      const existente = await repositorioDeposito.buscarPorChaveIdempotencia(
        chaveIdempotencia,
      );
      if (existente) {
        if (existente.usuarioId !== usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada para outro usuário.',
            409,
            'IDEMPOTENCIA_CONFLITO',
          );
        }

        return {
          deposito: existente,
          idempotente: true,
        };
      }

      const usuario = await repositorioUsuario.buscarPorId(usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      if (!usuario.cpf) {
        throw new ErroAplicacao(
          'CPF obrigatório para gerar cobrança Pix.',
          400,
          'CPF_OBRIGATORIO',
        );
      }

      const asaasClienteId = await clienteAsaas.garantirCliente({
        nomeCompleto: usuario.nomeCompleto,
        email: usuario.email,
        cpf: usuario.cpf,
        asaasClienteIdAtual: usuario.asaasClienteId,
      });

      if (asaasClienteId !== usuario.asaasClienteId) {
        await repositorioDeposito.atualizarAsaasClienteIdUsuario(
          usuario.id,
          asaasClienteId,
        );
      }

      const hojeIso = new Date().toISOString().slice(0, 10);
      const valorBrl = deCentavos(valorCentavos);

      const cobranca = await clienteAsaas.criarCobrancaPix({
        asaasClienteId,
        valor: valorBrl,
        descricao: `Depósito Mico Mania (${usuario.email})`,
        referenciaExterna: chaveIdempotencia,
        dataVencimento: hojeIso,
      });

      const deposito = await repositorioDeposito.criarDepositoPendente({
        usuarioId: usuario.id,
        asaasCobrancaId: cobranca.asaasCobrancaId,
        asaasClienteId,
        valorCentavos,
        pixCopiaECola: cobranca.pixCopiaECola,
        qrCodeBase64: cobranca.qrCodeBase64,
        expiraEm: cobranca.expiraEm ? new Date(cobranca.expiraEm) : null,
        chaveIdempotencia,
      });

      return {
        deposito,
        idempotente: false,
      };
    },

    async processarWebhookAsaas(tokenRecebido, payload) {
      if (!asaasWebhookToken.trim()) {
        throw new ErroAplicacao(
          'Webhook temporariamente indisponível.',
          503,
          'WEBHOOK_NAO_CONFIGURADO',
        );
      }

      if (
        !tokenRecebido ||
        !tokensIguaisTempoConstante(asaasWebhookToken.trim(), tokenRecebido.trim())
      ) {
        throw new ErroAplicacao(
          'Token de autenticação do webhook inválido.',
          401,
          'WEBHOOK_NAO_AUTORIZADO',
        );
      }

      const paymentId = payload.payment?.id;
      if (!paymentId) {
        return { processado: true, acao: 'ignorado' };
      }

      if (
        payload.event === 'PAYMENT_RECEIVED' ||
        payload.event === 'PAYMENT_CONFIRMED'
      ) {
        const depositoLocal =
          await repositorioDeposito.buscarPorAsaasCobrancaId(paymentId);

        if (!depositoLocal) {
          return { processado: true, acao: 'deposito_desconhecido' };
        }

        if (depositoLocal.status === 'CONFIRMADO') {
          return {
            processado: true,
            acao: 'ja_confirmado',
            deposito: depositoLocal,
          };
        }

        // Confirma o status real diretamente na API do Asaas antes de creditar saldo.
        const statusGateway = await clienteAsaas.consultarStatusCobranca(paymentId);
        const statusValido =
          statusGateway.status === 'RECEIVED' ||
          statusGateway.status === 'CONFIRMED';

        if (!statusValido) {
          return {
            processado: true,
            acao: 'aguardando_confirmacao_gateway',
            deposito: depositoLocal,
          };
        }

        if (paraCentavos(statusGateway.valor) !== paraCentavos(depositoLocal.valor)) {
          throw new ErroAplicacao(
            'Divergência no valor confirmado do pagamento.',
            409,
            'VALOR_DIVERGENTE_GATEWAY',
          );
        }

        const resultado =
          await repositorioDeposito.confirmarDepositoECreditarSaldo({
            asaasCobrancaId: paymentId,
            metadadosWebhook: payload,
          });

        if (
          resultado.encontrado &&
          !resultado.jaConfirmado &&
          resultado.deposito &&
          repositorioIndicacao
        ) {
          await repositorioIndicacao.liquidarIndicacaoSeElegivel({
            indicadoId: resultado.deposito.usuarioId,
            gatilho: 'PRIMEIRO_DEPOSITO',
            valorDepositoCentavos: paraCentavos(resultado.deposito.valor),
            depositoQualificadorId: resultado.deposito.id,
          });
        }

        return {
          processado: true,
          acao: resultado.jaConfirmado ? 'ja_confirmado' : 'creditado',
          deposito: resultado.deposito ?? undefined,
        };
      }

      if (payload.event === 'PAYMENT_OVERDUE') {
        const atualizado = await repositorioDeposito.atualizarStatusSemCredito(
          paymentId,
          'VENCIDO',
          payload,
        );
        return {
          processado: true,
          acao: 'marcado_vencido',
          deposito: atualizado ?? undefined,
        };
      }

      if (payload.event === 'PAYMENT_DELETED') {
        const atualizado = await repositorioDeposito.atualizarStatusSemCredito(
          paymentId,
          'CANCELADO',
          payload,
        );
        return {
          processado: true,
          acao: 'marcado_cancelado',
          deposito: atualizado ?? undefined,
        };
      }

      return { processado: true, acao: 'ignorado' };
    },

    listarDepositosJogador(usuarioId, filtro) {
      return repositorioDeposito.listarPorUsuario(usuarioId, filtro);
    },

    listarDepositosAdmin(filtro) {
      return repositorioDeposito.listarTodos(filtro);
    },
  };
}
