import type { ReactNode } from 'react';
import { tipoIconeProcedimento, type TipoIconeProcedimento } from '@/lib/iconesProcedimento';

/*
 * Ícones ilustrados dos procedimentos (desenho próprio, quadro 48x48).
 * Use <IconeProcedimento nome="Extração Simples..." /> ou passe o tipo direto.
 */

const DENTE =
  'M15 6C10 6 6.5 9.8 6.5 15.2C6.5 19.4 8.1 22.2 9.3 25.6C10.7 29.6 10.9 42 15.1 42C18.5 42 18.2 32.8 19.7 30C20.6 28.4 21.8 27.6 24 27.6C26.2 27.6 27.4 28.4 28.3 30C29.8 32.8 29.5 42 32.9 42C37.1 42 37.3 29.6 38.7 25.6C39.9 22.2 41.5 19.4 41.5 15.2C41.5 9.8 38 6 33 6C29.6 6 28 7.8 24 7.8C20 7.8 18.4 6 15 6Z';
const COROA_DO_DENTE =
  'M15 6C10 6 6.5 9.8 6.5 15.2C6.5 19.4 8.1 22.2 9.3 25.6H38.7C39.9 22.2 41.5 19.4 41.5 15.2C41.5 9.8 38 6 33 6C29.6 6 28 7.8 24 7.8C20 7.8 18.4 6 15 6Z';

const COR_DENTE = '#fffbeb';
const CONTORNO = '#a8a29e';
const METAL = '#64748b';
const METAL_ESCURO = '#334155';

function Dente({ transform }: { transform?: string }) {
  return <path d={DENTE} transform={transform} fill={COR_DENTE} stroke={CONTORNO} strokeWidth={1.8} strokeLinejoin="round" />;
}

function Brilho({ x, y, r = 4, cor = '#38bdf8' }: { x: number; y: number; r?: number; cor?: string }) {
  return (
    <path
      d={`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`}
      fill={cor}
    />
  );
}

const DESENHOS: Record<TipoIconeProcedimento, ReactNode> = {
  extracao: (
    <>
      {/* Fórceps segurando o dente */}
      <path d="M18.2 8Q16 19 24 28.5M29.8 8Q32 19 24 28.5" stroke={METAL} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Dente transform="translate(13.2 -1.4) scale(.45)" />
      <path d="M24 28.5Q19.5 37 14 46.5M24 28.5Q28.5 37 34 46.5" stroke={METAL} strokeWidth={3.6} fill="none" strokeLinecap="round" />
      <circle cx={24} cy={28.5} r={2.4} fill={METAL_ESCURO} />
    </>
  ),
  ortodontia: (
    <>
      {/* Dois dentes com bráquetes e fio */}
      <Dente transform="translate(-1.5 9) scale(.55)" />
      <Dente transform="translate(21 9) scale(.55)" />
      <rect x={7.9} y={13.5} width={7.6} height={7} rx={1.3} fill="#cbd5e1" stroke={METAL_ESCURO} strokeWidth={1.3} />
      <rect x={30.4} y={13.5} width={7.6} height={7} rx={1.3} fill="#cbd5e1" stroke={METAL_ESCURO} strokeWidth={1.3} />
      <line x1={1.5} y1={17} x2={46.5} y2={17} stroke={METAL_ESCURO} strokeWidth={1.8} strokeLinecap="round" />
      <circle cx={11.7} cy={17} r={2.3} fill="none" stroke="#ec4899" strokeWidth={1.4} />
      <circle cx={34.2} cy={17} r={2.3} fill="none" stroke="#3b82f6" strokeWidth={1.4} />
    </>
  ),
  canal: (
    <>
      <Dente />
      {/* Canal (polpa) e lima endodôntica */}
      <path d="M21 18L17.6 38M27 18L30.4 38" stroke="#dc2626" strokeWidth={2.2} strokeLinecap="round" />
      <path d="M19.5 15Q24 19 28.5 15" stroke="#dc2626" strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <line x1={24} y1={5} x2={24} y2={22} stroke={METAL_ESCURO} strokeWidth={1.6} strokeDasharray="1.6 1.2" />
      <rect x={20} y={0.8} width={8} height={5} rx={1.6} fill="#f59e0b" stroke="#b45309" strokeWidth={1} />
    </>
  ),
  restauracao: (
    <>
      <Dente />
      <path d="M16.5 11.5C20 14 28 14 31.5 11.5L30.3 18.5C27 20 21 20 17.7 18.5Z" fill="#3b82f6" stroke="#1d4ed8" strokeWidth={1.2} strokeLinejoin="round" />
    </>
  ),
  coroa: (
    <>
      <Dente />
      <path d={COROA_DO_DENTE} fill="#fcd34d" stroke="#b45309" strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M13 12Q16 9.5 19 10.5" stroke="#fffbeb" strokeWidth={1.8} fill="none" strokeLinecap="round" />
    </>
  ),
  implante: (
    <>
      <path d="M14 3C10 3 8 6 8 10C8 14 10 17 13 18H35C38 17 40 14 40 10C40 6 38 3 34 3C31 3 29 4.5 24 4.5C19 4.5 17 3 14 3Z" fill={COR_DENTE} stroke={CONTORNO} strokeWidth={1.8} strokeLinejoin="round" />
      <rect x={20} y={18} width={8} height={4.5} fill="#cbd5e1" stroke={METAL} strokeWidth={1.2} />
      <path d="M16.5 22.5H31.5L28.8 43L24 46L19.2 43Z" fill="#94a3b8" stroke={METAL_ESCURO} strokeWidth={1.4} strokeLinejoin="round" />
      <path d="M16.6 27H31.4M17.2 31.5H30.8M17.8 36H30.2M18.6 40.5H29.4" stroke={METAL_ESCURO} strokeWidth={1.5} />
    </>
  ),
  periodontia: (
    <>
      <Dente />
      <path d="M3 24Q13.5 19.5 24 24.5Q34.5 19.5 45 24V33H3Z" fill="#f9a8d4" stroke="#db2777" strokeWidth={1.5} strokeLinejoin="round" opacity={0.95} />
      {/* Cureta */}
      <path d="M46 2L33.5 15.5Q31 18 33 20" stroke={METAL_ESCURO} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    </>
  ),
  clareamento: (
    <>
      <Dente transform="translate(4 4) scale(.84)" />
      <Brilho x={39} y={8} r={6} cor="#fbbf24" />
      <Brilho x={9} y={33} r={4} cor="#38bdf8" />
      <Brilho x={42} y={24} r={3} cor="#fbbf24" />
    </>
  ),
  radiologia: (
    <>
      <rect x={5} y={6} width={38} height={36} rx={4} fill="#1e293b" stroke="#0f172a" strokeWidth={1.4} />
      <path d={DENTE} transform="translate(8.6 8.2) scale(.64)" fill="#e2e8f0" opacity={0.9} />
      <path d="M21.5 19.5L19.6 32M26.5 19.5L28.4 32" transform="translate(0 2)" stroke="#64748b" strokeWidth={1.4} />
    </>
  ),
  prevencao: (
    <>
      <Dente transform="translate(2 6) scale(.8)" />
      {/* Escova */}
      <path d="M45 3L29 21" stroke="#22c55e" strokeWidth={4} strokeLinecap="round" />
      <path d="M27 18.5L32 24M25.5 20.5L30 25.5M29 16.5L34 22" stroke="#bae6fd" strokeWidth={2.4} strokeLinecap="round" />
      <Brilho x={40} y={36} r={4} cor="#38bdf8" />
    </>
  ),
  cirurgia: (
    <>
      {/* Bisturi */}
      <path d="M5 44L24 25" stroke={METAL} strokeWidth={5} strokeLinecap="round" />
      <path d="M23 26L41 5Q45 9 31 28Z" fill="#e2e8f0" stroke={METAL_ESCURO} strokeWidth={1.5} strokeLinejoin="round" />
      <path d="M9 37.5L12 40.5M12.5 34L15.5 37" stroke="#94a3b8" strokeWidth={1.2} />
    </>
  ),
  consulta: (
    <>
      {/* Espelho clínico */}
      <path d="M25 21L9 45" stroke={METAL} strokeWidth={3.6} strokeLinecap="round" />
      <circle cx={30.5} cy={13.5} r={10} fill="#e0f2fe" stroke={METAL} strokeWidth={2.6} />
      <path d="M25 11Q27 7.5 31 7" stroke="#fff" strokeWidth={2.2} fill="none" strokeLinecap="round" />
    </>
  ),
  removivel: (
    <>
      {/* Dentadura: gengiva rosa e fileira de dentes */}
      <path d="M4 22Q4 10 24 10Q44 10 44 22V25H4Z" fill="#f472b6" stroke="#be185d" strokeWidth={1.5} strokeLinejoin="round" />
      {[6, 13.5, 21, 28.5, 36].map((x) => (
        <rect key={x} x={x} y={22} width={6.5} height={12} rx={2.6} fill={COR_DENTE} stroke={CONTORNO} strokeWidth={1.3} />
      ))}
    </>
  ),
  placa: (
    <>
      {/* Placa oclusal (moldeira transparente) */}
      <path d="M9 10Q9 41 24 41Q39 41 39 10" fill="none" stroke="#7dd3fc" strokeWidth={9} strokeLinecap="round" opacity={0.75} />
      <path d="M9 10Q9 41 24 41Q39 41 39 10" fill="none" stroke="#0284c7" strokeWidth={1.4} strokeLinecap="round" />
    </>
  ),
  laser: (
    <>
      <Dente transform="translate(0 10) scale(.75)" />
      <path d="M46 2L36 12" stroke={METAL_ESCURO} strokeWidth={6} strokeLinecap="round" />
      <path d="M35 13L22 25" stroke="#ef4444" strokeWidth={2.4} strokeLinecap="round" />
      <circle cx={21} cy={26} r={4} fill="#ef4444" opacity={0.35} />
    </>
  ),
  hof: (
    <g transform="rotate(-45 24 24)">
      {/* Seringa */}
      <line x1={3} y1={24} x2={14} y2={24} stroke={METAL} strokeWidth={1.6} strokeLinecap="round" />
      <rect x={13} y={21.5} width={4} height={5} rx={0.8} fill="#94a3b8" />
      <rect x={17} y={18} width={19} height={12} rx={2} fill="#e0f2fe" stroke="#0284c7" strokeWidth={1.5} />
      <rect x={17.8} y={18.8} width={10} height={10.4} rx={1.4} fill="#7dd3fc" />
      <rect x={36} y={22} width={6} height={4} fill="#cbd5e1" />
      <rect x={42} y={17} width={3} height={14} rx={1} fill={METAL} />
    </g>
  ),
  maisusados: (
    <>
      <path d="M24 3.5L29.9 16.1L43.6 17.8L33.5 27.3L36.2 40.9L24 34.2L11.8 40.9L14.5 27.3L4.4 17.8L18.1 16.1Z" fill="#fbbf24" stroke="#b45309" strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M17.5 17.5L24 8.5" stroke="#fef3c7" strokeWidth={2} strokeLinecap="round" />
    </>
  ),
  geral: <Dente />,
};

export function IconeProcedimento({
  nome,
  tipo,
  tamanho = 40,
  className = '',
}: {
  nome?: string | null;
  tipo?: TipoIconeProcedimento;
  tamanho?: number;
  className?: string;
}) {
  const t = tipo ?? tipoIconeProcedimento(nome);
  return (
    <svg viewBox="0 0 48 48" width={tamanho} height={tamanho} className={`shrink-0 ${className}`} aria-hidden>
      {DESENHOS[t]}
    </svg>
  );
}
