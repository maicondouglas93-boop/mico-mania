'use client';

import React, { useId } from 'react';
import { SimboloMicoOlimpo } from '@/servicos/api';
import { cn } from '@/utilitarios/cn';

export function OrbeMultiplicadorOlimpo({
  valor,
  className = 'h-10 w-10 sm:h-12 sm:w-12',
}: {
  valor: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const tier =
    valor >= 100
      ? { a: '#fde047', b: '#f43f5e', c: '#7f1d1d', borda: '#fef08a' }
      : valor >= 20
        ? { a: '#e9d5ff', b: '#a855f7', c: '#4c1d95', borda: '#d8b4fe' }
        : valor >= 6
          ? { a: '#bae6fd', b: '#0ea5e9', c: '#0c4a6e', borda: '#7dd3fc' }
          : { a: '#a7f3d0', b: '#10b981', c: '#064e3b', borda: '#6ee7b7' };

  return (
    <div
      className={cn(
        'relative flex items-center justify-center rounded-full select-none',
        className,
      )}
    >
      <svg viewBox="0 0 64 64" className="h-full w-full drop-shadow-[0_4px_12px_rgba(255,184,0,0.55)]" aria-hidden="true">
        <defs>
          <radialGradient id={`${uid}-orbe`} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor={tier.a} />
            <stop offset="55%" stopColor={tier.b} />
            <stop offset="100%" stopColor={tier.c} />
          </radialGradient>
        </defs>
        <circle
          cx="32"
          cy="32"
          r="28"
          fill={`url(#${uid}-orbe)`}
          stroke={tier.borda}
          strokeWidth="2.5"
        />
        <circle
          cx="22"
          cy="20"
          r="7"
          fill="#ffffff"
          opacity="0.32"
        />
        <path
          d="M15 44 Q32 54 49 44"
          fill="none"
          stroke={tier.borda}
          strokeWidth="1.5"
          opacity="0.6"
        />
      </svg>
      <span className="absolute font-[family-name:var(--font-display)] text-[11px] font-black tracking-tight text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] sm:text-sm">
        {valor}×
      </span>
    </div>
  );
}

export function IconeSimboloMicoOlimpo({
  simbolo,
  multiplicador,
  className = 'h-10 w-10 sm:h-12 sm:w-12',
}: {
  simbolo: SimboloMicoOlimpo;
  multiplicador?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');

  if (simbolo === 'MULTIPLICADOR') {
    return (
      <OrbeMultiplicadorOlimpo
        valor={multiplicador ?? 2}
        className={className}
      />
    );
  }

  switch (simbolo) {
    case 'SCATTER_MICO_REI':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-mr-gold`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
            <linearGradient id={`${uid}-mr-halo`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#a855f7" />
              <stop offset="100%" stopColor="#1e1b4b" />
            </linearGradient>
          </defs>
          <circle
            cx="32"
            cy="33"
            r="26"
            fill={`url(#${uid}-mr-halo)`}
            stroke="#fde047"
            strokeWidth="2.5"
          />
          <path
            d="M17 19 L22 9 L28 15 L32 6 L36 15 L42 9 L47 19 Z"
            fill={`url(#${uid}-mr-gold)`}
            stroke="#fef9c3"
            strokeWidth="1.2"
          />
          <circle cx="15" cy="31" r="6" fill="#d97706" stroke="#fde68a" strokeWidth="1.3" />
          <circle cx="49" cy="31" r="6" fill="#d97706" stroke="#fde68a" strokeWidth="1.3" />
          <ellipse cx="32" cy="34" rx="15" ry="14" fill="#92400e" stroke="#fbbf24" strokeWidth="1.5" />
          <ellipse cx="32" cy="39" rx="11" ry="8" fill="#fde68a" />
          <circle cx="26" cy="30" r="2.6" fill="#0f172a" />
          <circle cx="38" cy="30" r="2.6" fill="#0f172a" />
          <circle cx="26.8" cy="29" r="1" fill="#38bdf8" />
          <circle cx="38.8" cy="29" r="1" fill="#38bdf8" />
          <path d="M27 40 Q32 45 37 40" fill="none" stroke="#451a03" strokeWidth="2" strokeLinecap="round" />
          <path d="M35 50 L44 37 L39 37 L43 27 L31 40 L37 40 Z" fill="#fef08a" opacity="0.9" />
        </svg>
      );

    case 'COROA_SOLAR':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-cs`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="50%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <path
            d="M10 47 L13 21 L25 32 L32 13 L39 32 L51 21 L54 47 Z"
            fill={`url(#${uid}-cs)`}
            stroke="#fef08a"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="11" y="46" width="42" height="7" rx="3" fill="#92400e" stroke="#fde68a" strokeWidth="1.4" />
          <circle cx="32" cy="37" r="4.5" fill="#10b981" stroke="#a7f3d0" strokeWidth="1.2" />
          <circle cx="20" cy="40" r="3" fill="#e11d48" />
          <circle cx="44" cy="40" r="3" fill="#3b82f6" />
        </svg>
      );

    case 'AMPULHETA_ASTRAL':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-aa`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#c084fc" />
              <stop offset="100%" stopColor="#312e81" />
            </linearGradient>
          </defs>
          <rect x="15" y="10" width="34" height="6" rx="3" fill="#fbbf24" stroke="#fef08a" strokeWidth="1.2" />
          <rect x="15" y="48" width="34" height="6" rx="3" fill="#fbbf24" stroke="#fef08a" strokeWidth="1.2" />
          <path
            d="M20 16 H44 L34 32 L44 48 H20 L30 32 Z"
            fill={`url(#${uid}-aa)`}
            stroke="#e9d5ff"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M24 46 H40 L32 36 Z" fill="#fde047" opacity="0.9" />
          <circle cx="32" cy="24" r="3" fill="#38bdf8" />
        </svg>
      );

    case 'ANEL_TROVAO':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-at`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="60%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#78350f" />
            </linearGradient>
          </defs>
          <ellipse cx="32" cy="36" rx="18" ry="16" fill="none" stroke={`url(#${uid}-at)`} strokeWidth="7" />
          <ellipse cx="32" cy="36" rx="18" ry="16" fill="none" stroke="#fef9c3" strokeWidth="1.4" />
          <polygon points="32,10 42,20 32,30 22,20" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.6" />
          <path d="M31 15 L36 19 L31 24 L33 19 Z" fill="#ffffff" opacity="0.7" />
        </svg>
      );

    case 'CALICE_ESMERALDA':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-ce`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6ee7b7" />
              <stop offset="55%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#064e3b" />
            </linearGradient>
          </defs>
          <path
            d="M17 13 H47 L42 33 C40 39 24 39 22 33 Z"
            fill={`url(#${uid}-ce)`}
            stroke="#fde047"
            strokeWidth="2"
          />
          <rect x="29" y="36" width="6" height="12" fill="#f59e0b" />
          <rect x="20" y="48" width="24" height="6" rx="3" fill="#fbbf24" stroke="#fef08a" strokeWidth="1.2" />
          <ellipse cx="32" cy="19" rx="10" ry="3.5" fill="#a7f3d0" opacity="0.45" />
        </svg>
      );

    case 'GEMA_RUBI':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-gr`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fda4af" />
              <stop offset="45%" stopColor="#e11d48" />
              <stop offset="100%" stopColor="#881337" />
            </linearGradient>
          </defs>
          <polygon points="18,12 46,12 54,26 32,54 10,26" fill={`url(#${uid}-gr)`} stroke="#fecdd3" strokeWidth="2" />
          <polygon points="22,17 42,17 46,26 32,46 18,26" fill="#fb7185" opacity="0.4" />
        </svg>
      );

    case 'GEMA_AMETISTA':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-gam`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#e9d5ff" />
              <stop offset="50%" stopColor="#9333ea" />
              <stop offset="100%" stopColor="#4c1d95" />
            </linearGradient>
          </defs>
          <polygon points="32,8 52,22 45,50 19,50 12,22" fill={`url(#${uid}-gam)`} stroke="#d8b4fe" strokeWidth="2" />
          <polygon points="32,14 45,24 40,44 24,44 19,24" fill="#c084fc" opacity="0.38" />
        </svg>
      );

    case 'GEMA_SAFIRA':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-gs`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#bae6fd" />
              <stop offset="50%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
          </defs>
          <polygon points="32,8 52,32 32,56 12,32" fill={`url(#${uid}-gs)`} stroke="#93c5fd" strokeWidth="2" />
          <polygon points="32,16 44,32 32,48 20,32" fill="#60a5fa" opacity="0.45" />
        </svg>
      );

    case 'GEMA_ESMERALDA':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-ge`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#a7f3d0" />
              <stop offset="50%" stopColor="#059669" />
              <stop offset="100%" stopColor="#064e3b" />
            </linearGradient>
          </defs>
          <polygon points="20,10 44,10 52,20 52,44 44,54 20,54 12,44 12,20" fill={`url(#${uid}-ge)`} stroke="#6ee7b7" strokeWidth="2" />
          <rect x="20" y="18" width="24" height="28" rx="4" fill="#34d399" opacity="0.32" />
        </svg>
      );

    case 'GEMA_AMBAR':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-ga`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#9a3412" />
            </linearGradient>
          </defs>
          <polygon points="32,10 52,48 12,48" fill={`url(#${uid}-ga)`} stroke="#fde047" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="32,20 43,43 21,43" fill="#fef9c3" opacity="0.35" />
        </svg>
      );
  }
}

export function RetratoMicoRei({
  estado,
  className = 'h-20 w-20 sm:h-24 sm:w-24',
}: {
  estado: 'idle' | 'raio' | 'bonus' | 'vitoria';
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const brilhoRaio = estado === 'raio' || estado === 'vitoria';
  const emBonus = estado === 'bonus';

  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`${uid}-aura`} cx="50%" cy="50%" r="50%">
          <stop
            offset="0%"
            stopColor={brilhoRaio ? '#fef08a' : emBonus ? '#c084fc' : '#60a5fa'}
            stopOpacity="0.5"
          />
          <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-armadura`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
      </defs>

      <circle cx="48" cy="48" r="45" fill={`url(#${uid}-aura)`} />

      {/* Manto roxo real */}
      <path d="M18 88 L26 60 H70 L78 88 Z" fill="#581c87" stroke="#eab308" strokeWidth="2" />
      <path d="M30 62 L48 76 L66 62" fill="none" stroke="#fde047" strokeWidth="2.5" />

      {/* Orelhas */}
      <circle cx="24" cy="44" r="8" fill="#b45309" stroke="#fde68a" strokeWidth="1.5" />
      <circle cx="72" cy="44" r="8" fill="#b45309" stroke="#fde68a" strokeWidth="1.5" />

      {/* Coroa Olímpica */}
      <path
        d="M27 28 L33 13 L42 22 L48 9 L54 22 L63 13 L69 28 Z"
        fill={`url(#${uid}-armadura)`}
        stroke="#fef9c3"
        strokeWidth="1.5"
      />
      <circle cx="48" cy="19" r="3" fill="#01da7f" />

      {/* Rosto do Mico Rei */}
      <ellipse cx="48" cy="46" rx="20" ry="18" fill="#78350f" stroke="#fbbf24" strokeWidth="1.8" />
      <ellipse cx="48" cy="52" rx="15" ry="11" fill="#fde68a" />

      {/* Olhos luminosos */}
      <circle cx="40" cy="41" r="3.6" fill="#0f172a" />
      <circle cx="56" cy="41" r="3.6" fill="#0f172a" />
      <circle cx="41" cy="40" r="1.5" fill={brilhoRaio ? '#fef08a' : '#38bdf8'} />
      <circle cx="57" cy="40" r="1.5" fill={brilhoRaio ? '#fef08a' : '#38bdf8'} />

      {/* Sorriso confiante */}
      <path d="M40 53 Q48 60 56 53" fill="none" stroke="#451a03" strokeWidth="2.4" strokeLinecap="round" />

      {/* Raio dourado na mão */}
      <path
        d="M74 22 L86 38 L78 39 L84 56 L68 38 L75 37 Z"
        fill={brilhoRaio ? '#fef08a' : '#fbbf24'}
        stroke="#ffffff"
        strokeWidth="1"
        opacity={brilhoRaio ? 1 : 0.78}
      />
    </svg>
  );
}
