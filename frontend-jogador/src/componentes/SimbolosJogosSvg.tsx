'use client';

import React, { useId } from 'react';
import { SimboloCacaNiquel, SimboloTigre } from '@/servicos/api';

export function IconeSimboloTigre({
  simbolo,
  className = 'h-12 w-12',
}: {
  simbolo: SimboloTigre;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');

  switch (simbolo) {
    case 'WILD':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-w-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff3b0" />
              <stop offset="42%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
            <linearGradient id={`${uid}-w-coroa`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          {/* Halo e placa de fundo imperial */}
          <circle cx="32" cy="34" r="24" fill="#451a03" opacity="0.45" />
          {/* Coroa real */}
          <path
            d="M17 21 L21 9 L28 16 L32 7 L36 16 L43 9 L47 21 Z"
            fill={`url(#${uid}-w-coroa)`}
            stroke="#fef3c7"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="14" r="2" fill="#e11d48" />
          {/* Orelhas */}
          <circle cx="17" cy="24" r="5" fill="#d97706" stroke="#78350f" strokeWidth="1.8" />
          <circle cx="17" cy="24" r="2.4" fill="#fef3c7" opacity="0.65" />
          <circle cx="47" cy="24" r="5" fill="#d97706" stroke="#78350f" strokeWidth="1.8" />
          <circle cx="47" cy="24" r="2.4" fill="#fef3c7" opacity="0.65" />
          {/* Cabeça do tigre */}
          <path
            d="M14 27 C14 19 50 19 50 27 L52 40 C52 50 42 56 32 56 C22 56 12 50 12 40 Z"
            fill={`url(#${uid}-w-bg)`}
            stroke="#fef3c7"
            strokeWidth="1.6"
          />
          {/* Bochechas claras */}
          <ellipse cx="25" cy="45" rx="6" ry="4.5" fill="#fef3c7" opacity="0.88" />
          <ellipse cx="39" cy="45" rx="6" ry="4.5" fill="#fef3c7" opacity="0.88" />
          {/* Listras imperiais */}
          <path
            d="M32 21 L32 28 M27 23 L29 27 M37 23 L35 27 M15 32 L22 33 M49 32 L42 33 M14 38 L20 38 M50 38 L44 38"
            stroke="#78350f"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Olhos expressivos */}
          <ellipse cx="24" cy="35" rx="3.2" ry="3.4" fill="#1c1917" />
          <ellipse cx="40" cy="35" rx="3.2" ry="3.4" fill="#1c1917" />
          <circle cx="25" cy="33.8" r="1.1" fill="#fffbeb" />
          <circle cx="41" cy="33.8" r="1.1" fill="#fffbeb" />
          {/* Focinho e bigodes */}
          <polygon points="28.5,40.5 35.5,40.5 32,44.5" fill="#991b1b" />
          <path d="M27 47 Q32 51.5 37 47" fill="none" stroke="#451a03" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'LINGOTE':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-l-corpo`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="48%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#78350f" />
            </linearGradient>
            <linearGradient id={`${uid}-l-topo`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          <ellipse cx="32" cy="51" rx="20" ry="3.5" fill="#000" opacity="0.35" />
          <path
            d="M8 29 Q32 20 56 29 L51 46 Q32 53 13 46 Z"
            fill={`url(#${uid}-l-corpo)`}
            stroke="#fef3c7"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M15 35 Q32 41 49 35 L47 44 Q32 49 17 44 Z"
            fill="#92400e"
            opacity="0.32"
          />
          <ellipse cx="32" cy="25.5" rx="15" ry="7.5" fill={`url(#${uid}-l-topo)`} stroke="#fef3c7" strokeWidth="1.5" />
          <ellipse cx="30" cy="23.5" rx="8" ry="3" fill="#fffbeb" opacity="0.55" />
          <path d="M20 39 Q32 43 44 39" fill="none" stroke="#fef3c7" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
        </svg>
      );
    case 'AMULETO':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-a-jade`} cx="35%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#a7f3d0" />
              <stop offset="45%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#064e3b" />
            </radialGradient>
            <linearGradient id={`${uid}-a-aro`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <circle cx="32" cy="34" r="22" fill="#000" opacity="0.35" />
          <circle cx="32" cy="32" r="22" fill={`url(#${uid}-a-jade)`} stroke={`url(#${uid}-a-aro)`} strokeWidth="3.2" />
          <circle cx="32" cy="32" r="16.5" fill="none" stroke="#a7f3d0" strokeWidth="1" opacity="0.45" strokeDasharray="3 2.5" />
          <rect x="24.5" y="24.5" width="15" height="15" rx="2.5" fill="#120e0c" stroke="#fcd34d" strokeWidth="2.2" />
          <circle cx="32" cy="10" r="2.3" fill="#fef08a" />
          <circle cx="32" cy="54" r="2.3" fill="#fef08a" />
          <circle cx="10" cy="32" r="2.3" fill="#fef08a" />
          <circle cx="54" cy="32" r="2.3" fill="#fef08a" />
        </svg>
      );
    case 'SACO_MOEDAS':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-s-ouro`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
          </defs>
          <ellipse cx="32" cy="55" rx="17" ry="3.2" fill="#000" opacity="0.35" />
          <path d="M21 13 L32 17 L43 13 L39 23 L25 23 Z" fill="#b91c1c" stroke="#fde68a" strokeWidth="1.5" strokeLinejoin="round" />
          <path
            d="M25 23 C13 28 12 52 24 54 L40 54 C52 52 51 28 39 23 Z"
            fill={`url(#${uid}-s-ouro)`}
            stroke="#fef3c7"
            strokeWidth="1.6"
          />
          <rect x="22" y="20.5" width="20" height="4.5" rx="2.2" fill="#991b1b" stroke="#fde68a" strokeWidth="1.2" />
          <circle cx="32" cy="39" r="8" fill="#fef08a" stroke="#92400e" strokeWidth="1.6" />
          <circle cx="32" cy="39" r="6" fill="none" stroke="#d97706" strokeWidth="1" opacity="0.55" />
          <text x="32" y="42.8" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#78350f">
            $
          </text>
        </svg>
      );
    case 'ENVELOPE':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-e-v`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="100%" stopColor="#7f1d1d" />
            </linearGradient>
          </defs>
          <rect x="15" y="12" width="34" height="42" rx="5.5" fill={`url(#${uid}-e-v)`} stroke="#fbbf24" strokeWidth="2.2" />
          <path d="M16 17 L32 32 L48 17" fill="#dc2626" stroke="#fde68a" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M19 49 H45" stroke="#fbbf24" strokeWidth="1.4" opacity="0.55" strokeLinecap="round" />
          <circle cx="32" cy="33" r="7" fill="#fbbf24" stroke="#78350f" strokeWidth="1.6" />
          <circle cx="32" cy="33" r="3" fill="#fef9c3" />
        </svg>
      );
    case 'FOGOS':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-f-c`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f87171" />
              <stop offset="100%" stopColor="#991b1b" />
            </linearGradient>
          </defs>
          <rect x="19" y="25" width="11" height="26" rx="3" fill="#991b1b" stroke="#fbbf24" strokeWidth="1.4" transform="rotate(-10 24 38)" />
          <rect x="34" y="25" width="11" height="26" rx="3" fill="#991b1b" stroke="#fbbf24" strokeWidth="1.4" transform="rotate(10 39 38)" />
          <rect x="25" y="21" width="14" height="32" rx="3.5" fill={`url(#${uid}-f-c)`} stroke="#fde68a" strokeWidth="1.8" />
          <path d="M25.5 29 L38.5 26 M25.5 39 L38.5 36" stroke="#fde68a" strokeWidth="2.2" />
          <path d="M32 21 Q33 14 40 11" fill="none" stroke="#e7e5e4" strokeWidth="2" strokeLinecap="round" />
          <circle cx="42" cy="10" r="4" fill="#fde047" />
          <path d="M42 4 L42 7 M48 10 L45 10 M46.5 5.5 L44.5 7.5 M37.5 6 L39.5 8" stroke="#fb923c" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'LARANJA':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-o`} cx="35%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="52%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#9a3412" />
            </radialGradient>
          </defs>
          <ellipse cx="32" cy="54.5" rx="15" ry="2.8" fill="#000" opacity="0.35" />
          <path d="M32 17 Q43 8 50 15 Q43 22 32 19 Z" fill="#10b981" stroke="#065f46" strokeWidth="1.4" />
          <path d="M32 17 Q24 11 19 15 Q24 20 32 18 Z" fill="#059669" stroke="#065f46" strokeWidth="1.2" />
          <circle cx="32" cy="36" r="18.5" fill={`url(#${uid}-o)`} stroke="#fed7aa" strokeWidth="1.6" />
          <ellipse cx="25.5" cy="28.5" rx="5.5" ry="2.6" transform="rotate(-26 25.5 28.5)" fill="#fff7ed" opacity="0.6" />
          <circle cx="32" cy="19" r="1.8" fill="#78350f" />
        </svg>
      );
  }
}

export function IconeSimboloSlot({
  simbolo,
  className = 'h-14 w-14',
}: {
  simbolo: SimboloCacaNiquel;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');

  switch (simbolo) {
    case 'SETE':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-7-corpo`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fda4af" />
              <stop offset="35%" stopColor="#e11d48" />
              <stop offset="100%" stopColor="#881337" />
            </linearGradient>
            <linearGradient id={`${uid}-7-borda`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          <ellipse cx="26" cy="54" rx="14" ry="3" fill="#000" opacity="0.35" />
          <path
            d="M14 13 L51 13 L46 24 L30 53 L18 53 L34 24 L14 24 Z"
            fill={`url(#${uid}-7-corpo)`}
            stroke={`url(#${uid}-7-borda)`}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path d="M17 16 H47" stroke="#ffe4e6" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
        </svg>
      );
    case 'COROA':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-c-ouro`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
          </defs>
          <ellipse cx="32" cy="54" rx="19" ry="3" fill="#000" opacity="0.35" />
          <path
            d="M11 45 L14 20 L25 31 L32 15 L39 31 L50 20 L53 45 Z"
            fill={`url(#${uid}-c-ouro)`}
            stroke="#fef3c7"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <rect x="11.5" y="44.5" width="41" height="6.5" rx="2.5" fill="#92400e" stroke="#fde68a" strokeWidth="1.4" />
          <circle cx="32" cy="13" r="3.2" fill="#e11d48" stroke="#fef3c7" strokeWidth="1" />
          <circle cx="14" cy="18.5" r="2.2" fill="#fef08a" />
          <circle cx="50" cy="18.5" r="2.2" fill="#fef08a" />
          <circle cx="32" cy="37" r="2.4" fill="#10b981" stroke="#fef3c7" strokeWidth="0.9" />
        </svg>
      );
    case 'MOEDA':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-m-ouro`} cx="34%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="52%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#78350f" />
            </radialGradient>
          </defs>
          <ellipse cx="32" cy="55" rx="17" ry="3" fill="#000" opacity="0.35" />
          <circle cx="32" cy="32" r="21.5" fill={`url(#${uid}-m-ouro)`} stroke="#fef3c7" strokeWidth="2.2" />
          <circle cx="32" cy="32" r="15.5" fill="none" stroke="#78350f" strokeWidth="1.5" strokeDasharray="3 2" />
          <ellipse cx="25" cy="21" rx="7" ry="2.8" transform="rotate(-24 25 21)" fill="#fffbeb" opacity="0.45" />
          <text x="32" y="37.5" textAnchor="middle" fontSize="15.5" fontWeight="900" fill="#451a03">
            R$
          </text>
        </svg>
      );
    case 'BANANA':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-b-amarelo`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="58%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#a16207" />
            </linearGradient>
          </defs>
          <ellipse cx="32" cy="53" rx="16" ry="2.8" fill="#000" opacity="0.32" />
          <path
            d="M46 13 C49 30 37 48 13 48 C19 41 29 34 37 16 Z"
            fill={`url(#${uid}-b-amarelo)`}
            stroke="#fef9c3"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M40 20 C37 31 30 39 20 43" fill="none" stroke="#fffbeb" strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
          <path d="M44 13 L49 10" stroke="#78350f" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
    case 'FOLHA':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-fo-verde`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6ee7b7" />
              <stop offset="55%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#064e3b" />
            </linearGradient>
          </defs>
          <ellipse cx="30" cy="53" rx="15" ry="2.8" fill="#000" opacity="0.32" />
          <path
            d="M15 49 C15 24 31 13 51 13 C49 35 38 49 15 49 Z"
            fill={`url(#${uid}-fo-verde)`}
            stroke="#a7f3d0"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M15 49 L43 21 M27 37 L27 28 M35 29 L43 29" stroke="#ecfdf5" strokeWidth="1.6" strokeLinecap="round" opacity="0.75" />
        </svg>
      );
  }
}
