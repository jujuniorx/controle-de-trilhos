'use client';

import { useState, type ComponentProps } from 'react';

/** <details> que decide só na entrada se nasce aberto: o envio automático atualiza a tela e não pode fechar o que está em uso. */
export function Bloco({ aberto, ...resto }: { aberto: boolean } & Omit<ComponentProps<'details'>, 'open'>) {
  const [inicial] = useState(aberto);
  return <details {...resto} open={inicial} />;
}
