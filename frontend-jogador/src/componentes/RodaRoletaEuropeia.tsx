'use client';

import React from 'react';

export const SEQUENCIA_ROLETA_EUROPEIA = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24,
  16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

const VERMELHOS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export function obterIndiceRoda(numero: number): number {
  const indice = SEQUENCIA_ROLETA_EUROPEIA.indexOf(numero);
  return indice >= 0 ? indice : 0;
}

export function RodaRoletaEuropeia({
  rotacaoGraus,
  girando,
  numeroDestaque,
}: {
  rotacaoGraus: number;
  girando: boolean;
  numeroDestaque: number | null;
}) {
  const totalCasas = SEQUENCIA_ROLETA_EUROPEIA.length;
  const anguloCasa = 360 / totalCasas;

  return (
    <div className="relative mx-auto flex aspect-square w-full max-w-[270px] items-center justify-center select-none">
      {/* Ponteiro fixo no topo */}
      <div
        aria-hidden="true"
        className="absolute -top-2 left-1/2 z-20 -translate-x-1/2 drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]"
      >
        <svg width="26" height="28" viewBox="0 0 26 28">
          <polygon
            points="13,26 2,4 24,4"
            fill="#fbbf24"
            stroke="#451a03"
            strokeWidth="2"
          />
          <circle cx="13" cy="6" r="3" fill="#fef3c7" />
        </svg>
      </div>

      {/* Aro externo de mogno + ouro */}
      <div className="relative h-full w-full rounded-full border-4 border-amber-400/70 bg-gradient-to-b from-[#3f1e14] via-[#27110b] to-[#160906] p-3 shadow-[0_18px_50px_rgba(0,0,0,0.85)]">
        {/* Disco giratório */}
        <svg
          viewBox="0 0 320 320"
          className="h-full w-full will-change-transform"
          style={{
            transform: `rotate(${rotacaoGraus}deg)`,
            transition: girando
              ? 'transform 3.2s cubic-bezier(0.12, 0.85, 0.16, 1)'
              : 'transform 0.5s ease-out',
          }}
        >
          <circle cx="160" cy="160" r="154" fill="#1b120e" stroke="#f59e0b" strokeWidth="2.5" />

          {SEQUENCIA_ROLETA_EUROPEIA.map((num, idx) => {
            const angInicio = idx * anguloCasa - anguloCasa / 2 - 90;
            const angFim = angInicio + anguloCasa;
            const rad1 = (angInicio * Math.PI) / 180;
            const rad2 = (angFim * Math.PI) / 180;

            const rExt = 150;
            const rInt = 96;

            const x1 = 160 + rExt * Math.cos(rad1);
            const y1 = 160 + rExt * Math.sin(rad1);
            const x2 = 160 + rExt * Math.cos(rad2);
            const y2 = 160 + rExt * Math.sin(rad2);

            const x3 = 160 + rInt * Math.cos(rad2);
            const y3 = 160 + rInt * Math.sin(rad2);
            const x4 = 160 + rInt * Math.cos(rad1);
            const y4 = 160 + rInt * Math.sin(rad1);

            const cor =
              num === 0 ? '#059669' : VERMELHOS.has(num) ? '#b91c1c' : '#18181b';
            const ativo = !girando && numeroDestaque === num;
            const angTexto = idx * anguloCasa;

            return (
              <g key={num}>
                <path
                  d={`M ${x1} ${y1} A ${rExt} ${rExt} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${rInt} ${rInt} 0 0 0 ${x4} ${y4} Z`}
                  fill={cor}
                  stroke={ativo ? '#fde047' : '#d6b25e'}
                  strokeWidth={ativo ? 2.2 : 0.7}
                />
                <text
                  x="160"
                  y="31"
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="700"
                  fill={ativo ? '#fef08a' : '#f8fafc'}
                  transform={`rotate(${angTexto} 160 160)`}
                >
                  {num}
                </text>
              </g>
            );
          })}

          {/* Anel interno metálico e cruz central */}
          <circle cx="160" cy="160" r="95" fill="#1a120e" stroke="#fbbf24" strokeWidth="2" />
          <circle cx="160" cy="160" r="76" fill="#0d3b2b" stroke="#d97706" strokeWidth="1.5" />
          <line x1="160" y1="84" x2="160" y2="236" stroke="#f59e0b" strokeWidth="2.5" opacity="0.65" />
          <line x1="84" y1="160" x2="236" y2="160" stroke="#f59e0b" strokeWidth="2.5" opacity="0.65" />
          <circle cx="160" cy="160" r="18" fill="#fbbf24" stroke="#78350f" strokeWidth="2.5" />
          <circle cx="160" cy="160" r="7" fill="#fef3c7" />
        </svg>

        {/* Bola parada no bolso vencedor quando o giro conclui */}
        {!girando && numeroDestaque !== null && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-[22%] z-10 h-3 w-3 -translate-x-1/2 rounded-full border border-stone-300 bg-white shadow-[0_0_10px_rgba(255,255,255,0.95)]"
          />
        )}
      </div>
    </div>
  );
}
