'use client';

import React from 'react';
import { MotionConfig } from 'motion/react';

/**
 * Configura preferência global de movimento reduzido nas animações da biblioteca Motion.
 */
export function ProvedorMovimento({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
