'use client';

import type { ComponentType, ReactNode } from 'react';
import { Bone, Camera, ClipboardList, FileText, Microscope, ScanLine, Sparkles } from 'lucide-react';

interface IconeProps {
  size?: number;
  className?: string;
}

type Componente = ComponentType<IconeProps>;

/**
 * Selo (tile) colorido ao redor de um ícone, no estilo do catálogo de
 * procedimentos do EasyDental: cada categoria/procedimento tem sua própria
 * cor de fundo + cor do traço, em vez de um ícone monocromático só.
 */
function tile(bg: string, fg: string, Icone: Componente): Componente {
  return function IconeComTile({ size = 16, className }: IconeProps) {
    const tamanho = Math.round(size * 1.55);
    return (
      <span
        className={`inline-flex items-center justify-center rounded-md shrink-0 ${className ?? ''}`}
        style={{ width: tamanho, height: tamanho, background: bg, color: fg }}
      >
        <Icone size={Math.round(size * 0.62)} />
      </span>
    );
  };
}

function glifo(desenho: ReactNode): Componente {
  return function Glifo({ size = 16 }: IconeProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {desenho}
      </svg>
    );
  };
}

// Silhueta de um dente (coroa com duas cúspides + raiz única), reaproveitada
// nos ícones de procedimento abaixo.
const DENTE_D =
  'M12 20.5C9.8 18.3 7.5 16.3 7.5 13.2C7.5 11.3 8.2 10 8.2 8.3C8.2 6.3 9.6 5 11 6.1C11.4 6.4 11.7 6.8 12 7.2C12.3 6.8 12.6 6.4 13 6.1C14.4 5 15.8 6.3 15.8 8.3C15.8 10 16.5 11.3 16.5 13.2C16.5 16.3 14.2 18.3 12 20.5Z';

// Procedimentos: ícone = dente + marca distintiva, com a cor da categoria.
export const DenteExtracao = tile(
  '#fee2e2',
  '#b91c1c',
  glifo(
    <>
      <path d={DENTE_D} />
      <path d="M8.8 6.2L6.6 1.8" />
      <path d="M15.2 6.2L17.4 1.8" />
      <path d="M9.3 3.7H14.7" />
    </>
  )
);

export const DenteImplante = tile(
  '#e2e8f0',
  '#334155',
  glifo(
    <>
      <path d="M8.2 8.3C8.2 6.3 9.6 5 11 6.1C11.4 6.4 11.7 6.8 12 7.2C12.3 6.8 12.6 6.4 13 6.1C14.4 5 15.8 6.3 15.8 8.3C15.8 10 16.5 11.3 16.5 13.2V13.6H7.5V13.2C7.5 11.3 8.2 10 8.2 8.3Z" />
      <path d="M6 14.3C8 13.3 10 13.3 12 14.3C14 15.3 16 15.3 18 14.3" />
      <path d="M12 14V20M9.7 15.6H14.3M9.7 17.3H14.3M9.7 19H14.3" />
    </>
  )
);

export const DenteCoroa = tile(
  '#dbeafe',
  '#1d4ed8',
  glifo(
    <>
      <path d={DENTE_D} />
      <path d="M8.1 9.4C8.1 7 9.8 5.2 12 5.2C14.2 5.2 15.9 7 15.9 9.4" />
      <path d="M8.1 9.4H15.9" />
    </>
  )
);

export const DenteFaceta = tile(
  '#ede9fe',
  '#6d28d9',
  glifo(
    <>
      <path d={DENTE_D} />
      <path d="M9 7.1C8.1 9.4 7.7 12 8.1 14.6" />
    </>
  )
);

export const DenteClareamento = tile(
  '#fef3c7',
  '#b45309',
  glifo(
    <>
      <path d={DENTE_D} />
      <path d="M18 3.6L18.7 5.5L20.6 6.2L18.7 6.9L18 8.8L17.3 6.9L15.4 6.2L17.3 5.5Z" fill="currentColor" stroke="none" />
      <path d="M6.6 8L7 9L8 9.4L7 9.8L6.6 10.8L6.2 9.8L5.2 9.4L6.2 9Z" fill="currentColor" stroke="none" />
    </>
  )
);

export const DenteCanal = tile(
  '#ffedd5',
  '#c2410c',
  glifo(
    <>
      <path d={DENTE_D} />
      <path d="M17 2.2L9.8 18.5" />
      <path d="M16.1 3L17.9 1.4" />
    </>
  )
);

export const DenteCapeamento = tile(
  '#e0f2fe',
  '#0369a1',
  glifo(
    <>
      <path d={DENTE_D} />
      <circle cx="12" cy="9.3" r="1.9" fill="currentColor" stroke="none" />
    </>
  )
);

export const DentePeriodontia = tile(
  '#ffe4e6',
  '#be123c',
  glifo(
    <>
      <path d={DENTE_D} />
      <path d="M6.6 14.7C9.3 13.2 14.7 13.2 17.4 14.7" />
      <path d="M9.6 19C9.6 17.2 11 16 12.6 16.3" />
    </>
  )
);

export const DenteOrtodontia = tile(
  '#ccfbf1',
  '#0f766e',
  glifo(
    <>
      <rect x="5" y="6.5" width="5.6" height="7.4" rx="2.3" />
      <rect x="13.4" y="6.5" width="5.6" height="7.4" rx="2.3" />
      <path d="M3 10.3H21" />
      <rect x="7" y="9.2" width="1.6" height="1.6" rx="0.3" fill="currentColor" stroke="none" />
      <rect x="15.4" y="9.2" width="1.6" height="1.6" rx="0.3" fill="currentColor" stroke="none" />
    </>
  )
);

export const DenteDeciduo = tile(
  '#fef9c3',
  '#a16207',
  glifo(
    <g transform="translate(12 13) scale(0.68) translate(-12 -13)">
      <path d={DENTE_D} />
    </g>
  )
);

export const DenteLaser = tile(
  '#fce7f3',
  '#be185d',
  glifo(
    <>
      <path d={DENTE_D} />
      <path d="M20.5 2.8L13 11.3" strokeDasharray="2 2" />
      <path d="M12.3 8V10.6M11 9.3H13.6" />
    </>
  )
);

export const DentePino = tile(
  '#e7e5e4',
  '#57534e',
  glifo(
    <>
      <path d={DENTE_D} />
      <path d="M12 7.4V19.8" strokeWidth={2.6} />
      <path d="M10.3 7.1H13.7" strokeWidth={2.6} />
    </>
  )
);

export const DenteRestauracao = tile(
  '#dcfce7',
  '#15803d',
  glifo(
    <>
      <path d={DENTE_D} />
      <path
        d="M9.6 8.2C10 7.1 11.3 6.6 12.4 7C13.5 7.4 14 8.7 13.6 9.8C13.2 10.9 11.9 11.4 10.8 11C9.7 10.6 9.2 9.3 9.6 8.2Z"
        fill="currentColor"
        stroke="none"
      />
    </>
  )
);

// Categorias de outros procedimentos (sem ícone de dente específico): mesma
// cor da categoria, reaproveitando o ícone genérico do lucide-react.
export const IconeOutrosProcedimentos = tile('#f3e8ff', '#7e22ce', Sparkles);
export const IconeEnxertoOsseo = tile('#f1f5f9', '#475569', Bone);
export const IconeRadiografia = tile('#e0e7ff', '#4338ca', ScanLine);
export const IconeFotografia = tile('#f1f5f9', '#475569', Camera);
export const IconeBiopsia = tile('#f3e8ff', '#7e22ce', Microscope);
export const IconeDocumentacao = tile('#f1f5f9', '#475569', ClipboardList);
export const IconeGenerico = tile('#f1f5f9', '#475569', FileText);

// Ícones de ABA de especialidade: instrumentos/símbolos genéricos, não
// baseados na silhueta do dente (como no EasyDental, onde a aba usa um
// ícone de ferramenta e só a lista de procedimentos usa o dente colorido).
export const IconeDiagnosticoTab = tile(
  '#cffafe',
  '#0e7490',
  glifo(
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15L21 21" />
    </>
  )
);

export const IconeCirurgiaTab = tile(
  '#fee2e2',
  '#b91c1c',
  glifo(
    <>
      <path d="M6 18L13 11" strokeWidth={2.6} />
      <path
        d="M19.5 4.5C20.3 3.7 21.6 3.7 22 4.5C22.4 5.3 22.3 6 21.5 6.8L15.5 12.5L13 11Z"
        fill="currentColor"
        stroke="none"
      />
    </>
  )
);

export const IconeDentisticaTab = tile(
  '#dcfce7',
  '#15803d',
  glifo(
    <>
      <path d="M5 19L11 13" strokeWidth={2.4} />
      <path d="M11 13L15.5 8.5" />
      <circle cx="17" cy="7" r="2.3" />
      <path d="M18.6 5.4L20.5 3.5" />
    </>
  )
);

export const IconeEndodontiaTab = tile(
  '#ffedd5',
  '#c2410c',
  glifo(
    <>
      <circle cx="12" cy="3.4" r="1.6" fill="currentColor" stroke="none" />
      <path d="M12 5.2V21" />
      <path d="M9.3 8H14.7M9.3 11.2H14.7M9.3 14.4H14.7M9.3 17.6H14.7" strokeWidth={1.4} />
    </>
  )
);

export const IconePeriodontiaTab = tile(
  '#ffe4e6',
  '#be123c',
  glifo(
    <>
      <circle cx="17.3" cy="4.7" r="1.6" fill="currentColor" stroke="none" />
      <path d="M16.2 5.8C13 9 9.5 12 7.5 19" />
    </>
  )
);

export const IconeProteseTab = tile(
  '#dbeafe',
  '#1d4ed8',
  glifo(
    <>
      <path d="M5.5 15C5.5 9 8.4 5 12 5C15.6 5 18.5 9 18.5 15" />
      <path d="M5.5 15H18.5" />
      <path d="M9.2 7.8V14M12 6.3V15M14.8 7.8V14" strokeWidth={1.3} />
    </>
  )
);

export const IconeImplanteTab = tile(
  '#e2e8f0',
  '#334155',
  glifo(
    <>
      <rect x="9" y="2.5" width="6" height="3" rx="1" />
      <path d="M12 5.5V20" strokeWidth={2.2} />
      <path d="M9 9H15M9 12H15M9 15H15M9 18H15" strokeWidth={1.3} />
    </>
  )
);

export const IconeOrtodontiaTab = tile(
  '#ccfbf1',
  '#0f766e',
  glifo(
    <>
      <path d="M4 9.5C7.5 15 16.5 15 20 9.5" />
      <rect x="6.6" y="11.7" width="2.1" height="2.1" rx="0.4" fill="currentColor" stroke="none" />
      <rect x="10.9" y="13.3" width="2.1" height="2.1" rx="0.4" fill="currentColor" stroke="none" />
      <rect x="15.2" y="11.7" width="2.1" height="2.1" rx="0.4" fill="currentColor" stroke="none" />
    </>
  )
);

export const IconeOdontopediatriaTab = tile(
  '#fef9c3',
  '#a16207',
  glifo(
    <>
      <circle cx="12" cy="11" r="7" />
      <path d="M9 10.5h.01M15 10.5h.01" strokeWidth={2.4} />
      <path d="M9 14c1 1.2 5 1.2 6 0" />
    </>
  )
);

export const IconeHofTab = tile(
  '#f3e8ff',
  '#7e22ce',
  glifo(
    <>
      <path d="M12 3.5L13.3 8.7L18.5 10L13.3 11.3L12 16.5L10.7 11.3L5.5 10L10.7 8.7Z" />
      <path d="M19 15.5L19.6 17.6L21.7 18.2L19.6 18.8L19 20.9L18.4 18.8L16.3 18.2L18.4 17.6Z" fill="currentColor" stroke="none" />
    </>
  )
);

export const IconeLaserTab = tile(
  '#fce7f3',
  '#be185d',
  glifo(
    <>
      <path d="M4 4L13.5 13.5" strokeDasharray="2.2 2.2" />
      <circle cx="14.5" cy="14.5" r="1.6" fill="currentColor" stroke="none" />
      <path d="M14.5 9.5V11.8M14.5 17.2V19.5M9.5 14.5H11.8M17.2 14.5H19.5" strokeWidth={1.4} />
    </>
  )
);
