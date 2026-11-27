'use client';

import type { AnchorHTMLAttributes, ImgHTMLAttributes, MouseEvent } from 'react';
import { urlAssinada, useUrlAssinada } from '@/lib/arquivosPrivados';

// <img> para fotos e exames dos buckets privados: troca o endereço gravado
// no banco por um link temporário assinado. Não desenha nada até o link existir.
export function ImgPrivada({ src, alt, ...resto }: ImgHTMLAttributes<HTMLImageElement> & { src?: string | null }) {
  const url = useUrlAssinada(typeof src === 'string' ? src : null);
  if (!url) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt ?? ''} {...resto} />;
}

// <a> que abre um arquivo dos buckets privados em nova aba.
// O link é gerado no clique, então nunca abre um link vencido.
export function LinkPrivado({
  href,
  children,
  onClick,
  ...resto
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href?: string | null }) {
  async function abrir(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e);
    if (e.defaultPrevented || !href) return;
    e.preventDefault();
    // Abre a aba já no clique (senão o navegador bloqueia como pop-up)
    // e só depois aponta para o link assinado.
    const aba = window.open('', '_blank');
    const url = await urlAssinada(href);
    if (!url) {
      aba?.close();
      alert('Não foi possível abrir o arquivo.');
      return;
    }
    if (aba) {
      aba.opener = null;
      aba.location.href = url;
    } else {
      window.location.href = url;
    }
  }

  return (
    <a href={href ?? '#'} onClick={abrir} {...resto}>
      {children}
    </a>
  );
}
