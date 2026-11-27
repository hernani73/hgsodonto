'use client';

import { Suspense, useEffect, useRef } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

interface Props {
  /** Executado uma vez quando a URL chega com ?novo=1 (botão "Novo" e busca global). */
  onAcao: () => void;
  /** Espera os dados da tela carregarem antes de abrir o cadastro. */
  pronto?: boolean;
}

function Interno({ onAcao, pronto = true }: Props) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const acaoRef = useRef(onAcao);
  const pedido = params.get('novo') === '1';

  useEffect(() => {
    acaoRef.current = onAcao;
  });

  useEffect(() => {
    if (!pedido || !pronto) return;
    acaoRef.current();
    router.replace(pathname, { scroll: false });
  }, [pedido, pronto, router, pathname]);

  return null;
}

export function AcaoPorParametro(props: Props) {
  return (
    <Suspense fallback={null}>
      <Interno {...props} />
    </Suspense>
  );
}
