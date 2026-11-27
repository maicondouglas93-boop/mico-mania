import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Combina classes CSS com suporte a condicionais e resolução de conflitos Tailwind.
 */
export function cn(...entradas: ClassValue[]): string {
  return twMerge(clsx(entradas));
}
