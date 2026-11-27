import { Request, Response } from 'express';
import { z } from 'zod';
import { obterConsultaValidada } from '../intermediarios/validarRequisicao';
import { SaudeServico } from '../servicos/saudeServico';

/**
 * Esquema de validação da query string do endpoint GET /api/saude.
 */
export const esquemaConsultaSaude = z.object({
  verificarBanco: z
    .enum(['true', 'false', '1', '0'], {
      error: 'O parâmetro verificarBanco deve ser "true", "false", "1" ou "0".',
    })
    .optional()
    .transform((valor) => valor === 'true' || valor === '1'),
});

type ConsultaSaudeValidada = z.infer<typeof esquemaConsultaSaude>;

/**
 * Cria o controlador HTTP para verificação de saúde da API.
 */
export function criarSaudeControlador(saudeServico: SaudeServico) {
  return {
    async verificar(_requisicao: Request, resposta: Response): Promise<void> {
      const consulta = obterConsultaValidada<ConsultaSaudeValidada>(resposta);
      const resultado = await saudeServico.obterSaude(consulta.verificarBanco);
      const codigoHttp = resultado.status === 'ok' ? 200 : 503;

      resposta.status(codigoHttp).json(resultado);
    },
  };
}
