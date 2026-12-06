'use client';

import { useCallback, useState } from 'react';
import Image from 'next/image';
import { supabase } from '@/lib/supabase';
import { OdontogramaRegistro } from '@/types/database';
import { useCatalogoProcedimentos } from '@/lib/useCatalogoProcedimentos';
import { useProfissionais } from '@/lib/gestao';
import { agruparBocaToda, ehBocaToda, extrairDadosProcedimento, formatarMoeda, rotuloRegiaoRegistro } from '@/lib/prontuario';
import {
  Plus,
  CheckCircle2,
  Clock,
  Eye,
  Trash2,
  DollarSign,
  EyeOff,
  RotateCcw,
  CheckSquare,
  Square,
  X,
} from 'lucide-react';
import {
  BotaoDetalhes,
  LinhaStatus,
  ResumoDetalhes,
  regiaoDoRegistro,
} from '@/components/prontuario/HistoricoProcedimentos';
import {
  MenuAcoesProcedimento,
  posicaoDoClique,
  type MenuProcedimentoAberto,
} from '@/components/prontuario/MenuAcoesProcedimento';
import { SeletorVisualProcedimentos } from '@/components/odontograma/SeletorVisualProcedimentos';
import { MenuContextoDente, type MenuDenteAberto } from '@/components/odontograma/MenuContextoDente';
import { familiaEndodontica, tipoDetalhe, variantePorCanais } from '@/lib/detalhesClinicos';

interface OdontogramaSVGProps {
  pacienteId: string;
  dataNascimento?: string | null;
  /** Override manual, por posição, de qual dentição mostrar (chave = nº do dente permanente). */
  denticaoOverrides?: Record<string, 'PERMANENTE' | 'DECIDUA'>;
  registros: OdontogramaRegistro[];
  onAtualizar: () => void;
  denteFocado?: number | null;
  onSelecionarDenteFocado?: (dente: number | null) => void;
  /** Abre o submenu Endodontia/Implantodontia do procedimento. */
  onAbrirDetalhes?: (reg: OdontogramaRegistro) => void;
  /** Abre a edição do procedimento (menu do clique esquerdo). */
  onEditar?: (reg: OdontogramaRegistro) => void;
}

type StatusClinico = 'OBSERVADO' | 'PLANEJADO' | 'REALIZADO';

const PERM_SUP_DIR = Array.of(18, 17, 16, 15, 14, 13, 12, 11);
const PERM_SUP_ESQ = Array.of(21, 22, 23, 24, 25, 26, 27, 28);
const PERM_INF_DIR = Array.of(48, 47, 46, 45, 44, 43, 42, 41);
const PERM_INF_ESQ = Array.of(31, 32, 33, 34, 35, 36, 37, 38);

const DEC_SUP_DIR = Array.of(55, 54, 53, 52, 51);
const DEC_SUP_ESQ = Array.of(61, 62, 63, 64, 65);
const DEC_INF_DIR = Array.of(85, 84, 83, 82, 81);
const DEC_INF_ESQ = Array.of(71, 72, 73, 74, 75);

interface PosicaoDente {
  permNumero: number;
  decNumero: number | null;
}

/** Lado direito: array do permanente vem em 8 unidades (8→1), do decíduo em 5 (5→1) alinhadas ao final. */
function zipArcoDireita(perm: number[], dec: number[]): PosicaoDente[] {
  return perm.map((permNumero, i) => {
    const offset = i - (perm.length - dec.length);
    return { permNumero, decNumero: offset >= 0 ? dec[offset] : null };
  });
}

/** Lado esquerdo: array do permanente vem em 8 unidades (1→8), do decíduo em 5 (1→5) alinhadas ao início. */
function zipArcoEsquerda(perm: number[], dec: number[]): PosicaoDente[] {
  return perm.map((permNumero, i) => ({
    permNumero,
    decNumero: i < dec.length ? dec[i] : null,
  }));
}

const POS_SUP_DIR = zipArcoDireita(PERM_SUP_DIR, DEC_SUP_DIR);
const POS_SUP_ESQ = zipArcoEsquerda(PERM_SUP_ESQ, DEC_SUP_ESQ);
const POS_INF_DIR = zipArcoDireita(PERM_INF_DIR, DEC_INF_DIR);
const POS_INF_ESQ = zipArcoEsquerda(PERM_INF_ESQ, DEC_INF_ESQ);

const TODAS_FACES = Array.of('Oclusal', 'Vestibular', 'Lingual', 'Mesial', 'Distal');

// Procedimentos que são feitos por face (não podem ser lançados como "Dente Inteiro").
// Ajuste os termos conforme os nomes do seu catálogo.
const PALAVRAS_PROCEDIMENTO_POR_FACE = [
  'restauração',
  'selante',
  'ionômero',
  'amálgama',
  'cárie',
  'lesão cariosa',
  'inlay',
  'onlay',
  'overlay',
  'curativo',
  'faceta em resina',
  'recontorno',
  'abfração',
  'lesão cervical',
];

const COR_STATUS = {
  OBSERVADO: '#16a34a',
  PLANEJADO: '#dc2626',
  REALIZADO: '#1e3a8a',
} as const;

// Contornos de raiz e coroa (quadro 60x110, dente superior) das imagens em
// public/odontograma/, geradas por scripts/gerar-imagens-odontograma.cjs com os
// mesmos contornos. Servem para pintar a coroa e tingir a raiz por cima da imagem.
const RAIZ_DECIDUO = 'M22,68 C23,48 25,28 30,22 C35,28 37,48 38,68 Z';
const FORMAS_DENTE = {
  'incisivo-central-sup': { raiz: 'M16,64 C17,38 21,15 29,9 C37,15 42,38 43,64 Z', coroa: 'M14,64 C13,80 15,98 20,101 L40,101 C45,98 47,80 45,64 C35,68 25,68 14,64 Z' },
  'incisivo-lateral-sup': { raiz: 'M20,64 C21,40 24,18 29,12 C34,18 38,40 39,64 Z', coroa: 'M18,64 C17,80 18,97 24,100 L36,100 C42,97 43,80 41,64 C34,68 26,68 18,64 Z' },
  'incisivo-inf': { raiz: 'M22,64 C23,40 25,18 30,13 C35,18 37,40 38,64 Z', coroa: 'M20,64 C19,80 20,97 24,99 L36,99 C40,97 41,80 40,64 C34,67 26,67 20,64 Z' },
  'canino': { raiz: 'M17,65 C18,35 22,8 29,2 C36,8 41,35 42,65 Z', coroa: 'M15,65 C13,80 19,96 29,104 C40,96 46,80 44,65 C35,69 25,69 15,65 Z' },
  'primeiro-pre-molar-sup': { raiz: 'M17,64 C16,40 17,16 22,10 C26,16 28,35 30,50 C32,35 34,16 38,10 C43,16 44,40 43,64 Z', coroa: 'M16,64 C13,79 16,97 24,101 C28,103 32,103 36,101 C44,97 47,79 44,64 C35,68 25,68 16,64 Z' },
  'pre-molar': { raiz: 'M18,64 C19,38 22,15 28,8 C34,15 40,38 42,64 Z', coroa: 'M16,64 C13,79 16,97 24,101 C28,103 32,103 36,101 C44,97 47,79 44,64 C35,68 25,68 16,64 Z' },
  'molar': { raiz: 'M12,64 C9,42 9,18 15,9 C19,14 21,34 24,52 C26,31 28,11 31,6 C34,11 35,31 37,52 C40,34 42,14 46,9 C52,18 51,42 48,64 Z', coroa: 'M10,64 C7,78 9,97 18,101 C23,103 27,98 30,98 C33,98 37,103 42,101 C51,97 53,78 50,64 C38,69 22,69 10,64 Z' },
  'terceiro-molar': { raiz: 'M16,64 C14,44 16,24 22,16 C25,21 27,32 29,42 C31,31 33,20 37,16 C42,24 44,44 42,64 Z', coroa: 'M14,64 C11,77 14,94 21,98 C25,100 28,96 30,96 C32,96 35,100 39,98 C46,94 49,77 46,64 C36,68 24,68 14,64 Z' },
  'deciduo-central-sup': { raiz: 'M18,68 C19,46 23,25 29,19 C35,25 40,46 41,68 Z', coroa: 'M15,68 C13,80 15,94 21,96 L39,96 C45,94 47,80 44,68 C35,71 25,71 15,68 Z' },
  'deciduo-lateral-sup': { raiz: RAIZ_DECIDUO, coroa: 'M18,68 C16,80 18,93 24,95 L36,95 C42,93 44,80 41,68 C34,71 26,71 18,68 Z' },
  'deciduo-incisivo': { raiz: RAIZ_DECIDUO, coroa: 'M20,68 C18,80 20,93 24,95 L36,95 C40,93 42,80 40,68 C34,71 26,71 20,68 Z' },
  'deciduo-canino': { raiz: 'M19,68 C20,44 23,19 29,12 C35,19 39,44 40,68 Z', coroa: 'M15,68 C12,80 19,92 29,98 C39,92 46,80 43,68 C35,71 25,71 15,68 Z' },
  'deciduo-primeiro-molar': { raiz: 'M17,68 C12,50 9,28 14,17 C18,21 22,40 27,57 C32,40 37,21 42,17 C47,28 45,50 41,68 Z', coroa: 'M13,68 C9,79 12,93 20,96 C25,98 28,95 30,95 C32,95 35,98 40,96 C48,93 51,79 47,68 C36,72 24,72 13,68 Z' },
  'deciduo-segundo-molar': { raiz: 'M15,68 C9,48 5,24 10,13 C14,17 18,38 23,56 C26,36 28,16 31,11 C34,16 35,36 37,56 C42,38 46,17 50,13 C55,24 51,48 45,68 Z', coroa: 'M11,68 C7,79 10,94 19,97 C24,99 27,95 30,95 C33,95 36,99 41,97 C50,94 53,79 49,68 C37,72 23,72 11,68 Z' },
} as const satisfies Record<string, { raiz: string; coroa: string }>;

type TipoDente = keyof typeof FORMAS_DENTE;

// Ordem dos dentes na tela, da esquerda para a direita, por arcada.
const ARCADAS_EM_ORDEM = [
  [...PERM_SUP_DIR, ...PERM_SUP_ESQ],
  [...PERM_INF_DIR, ...PERM_INF_ESQ],
  [...DEC_SUP_DIR, ...DEC_SUP_ESQ],
  [...DEC_INF_DIR, ...DEC_INF_ESQ],
];

const PRIORIDADE_STATUS: Record<StatusClinico, number> = { OBSERVADO: 1, PLANEJADO: 2, REALIZADO: 3 };

// Prótese fixa / ponte (não inclui prótese removível nem remoção).
function ehPonte(nomeProcedimento: string) {
  const nome = nomeProcedimento.toLowerCase();
  if (nome.includes('removível') || nome.includes('remoção')) return false;
  return nome.includes('prótese parcial fixa') || nome.includes('ponte') || nome.includes('prótese fixa');
}

/**
 * Dentes cobertos por um procedimento de vários dentes:
 * "[Região 16-14]" (importados) ou "(Grupo: Dentes 14, 15, 16)" (lançados no odontograma).
 * Retorna os dentes contínuos entre o primeiro e o último, na ordem da arcada.
 */
const SEXTANTES: Record<string, number[]> = {
  s1: [18, 17, 16, 15, 14],
  s2: [13, 12, 11, 21, 22, 23],
  s3: [24, 25, 26, 27, 28],
  s4: [34, 35, 36, 37, 38],
  s5: [43, 42, 41, 31, 32, 33],
  s6: [48, 47, 46, 45, 44],
};

/** Arcada (permanente) do dente, na ordem da tela. */
function arcadaDoDente(dente: number): number[] {
  const quadrante = Math.floor(dente / 10);
  return quadrante === 1 || quadrante === 2 || quadrante === 5 || quadrante === 6
    ? ARCADAS_EM_ORDEM[0]
    : ARCADAS_EM_ORDEM[1];
}

function dentesDaRegiao(texto: string, denteDoRegistro: number): number[] {
  if (/\[Arcada\s+Superior\]/i.test(texto)) return ARCADAS_EM_ORDEM[0];
  if (/\[Arcada\s+Inferior\]/i.test(texto)) return ARCADAS_EM_ORDEM[1];
  const sextantes = texto.match(/\[Região\s+(s\d(?:\s*,\s*s\d)*)\]/i);
  if (sextantes) {
    return sextantes[1]
      .split(',')
      .flatMap((sx) => SEXTANTES[sx.trim().toLowerCase()] ?? []);
  }

  let extremos: number[] = [];
  const regiao = texto.match(/\[Região\s+(\d{2})\s*-\s*(\d{2})\]/i);
  const grupo = texto.match(/\(Grupo:\s*Dentes\s+([\d,\s]+)\)/i);
  if (regiao) extremos = [Number(regiao[1]), Number(regiao[2])];
  else if (grupo) extremos = grupo[1].split(',').map((n) => Number(n.trim())).filter(Boolean);
  if (extremos.length < 2) return [denteDoRegistro];

  const arcada = ARCADAS_EM_ORDEM.find((a) => extremos.every((d) => a.includes(d)));
  if (!arcada) return [denteDoRegistro];
  const posicoes = extremos.map((d) => arcada.indexOf(d));
  return arcada.slice(Math.min(...posicoes), Math.max(...posicoes) + 1);
}

interface PonteNoDente {
  status: StatusClinico;
  pontes: Set<string>;
}

/**
 * Coroa lançada só para este dente sobre o seu próprio implante
 * (ex.: "Coroa total metalo cerâmica sobre implante"): é uma peça independente.
 */
function ehCoroaIndividualSobreImplante(r: OdontogramaRegistro) {
  return (
    casa(r.procedimento, MARCAS.coroa) &&
    r.procedimento.toLowerCase().includes('implante') &&
    !ehPonte(r.procedimento) &&
    dentesDaRegiao(r.procedimento, r.numero_dente).length === 1
  );
}

/** Para cada dente que faz parte de uma ponte: o status (para a cor) e quais pontes. */
function mapearPontes(registros: OdontogramaRegistro[]): Map<number, PonteNoDente> {
  const mapa = new Map<number, PonteNoDente>();
  const vistas = new Set<string>();
  // Dentes com coroa individual sobre implante não entram em ponte: cada coroa é
  // independente e não deve aparecer unida às vizinhas.
  const coroasIndependentes = new Set(
    registros.filter(ehCoroaIndividualSobreImplante).map((r) => r.numero_dente)
  );
  for (const r of registros) {
    if (!ehPonte(r.procedimento)) continue;
    const dentes = dentesDaRegiao(r.procedimento, r.numero_dente);
    if (dentes.length < 2) continue;
    // No formato "Grupo" cada dente tem um registro igual: conta a ponte uma vez só.
    const chave = `${r.procedimento}|${r.status}|${dentes.join(',')}`;
    if (vistas.has(chave)) continue;
    vistas.add(chave);
    const statusReg = (r.status || 'PLANEJADO') as StatusClinico;
    for (const d of dentes) {
      if (coroasIndependentes.has(d)) continue;
      const atual = mapa.get(d) ?? { status: statusReg, pontes: new Set<string>() };
      if (PRIORIDADE_STATUS[statusReg] > PRIORIDADE_STATUS[atual.status]) atual.status = statusReg;
      atual.pontes.add(chave);
      mapa.set(d, atual);
    }
  }
  return mapa;
}

interface ProteseNoDente extends PonteNoDente {
  tipo: 'TOTAL' | 'PARCIAL';
  /** Prótese total já realizada: os dentes naturais dão lugar aos da prótese. */
  totalRealizada: boolean;
}

/** Prótese total / protocolo / overdenture e prótese parcial removível, por dente. */
function mapearProteses(registros: OdontogramaRegistro[]): Map<number, ProteseNoDente> {
  const mapa = new Map<number, ProteseNoDente>();
  // Dentes com implante não fazem parte da prótese parcial removível da arcada.
  const comImplante = new Set(
    registros.filter((r) => ehImplante(r.procedimento)).map((r) => r.numero_dente)
  );
  for (const r of registros) {
    const total = casa(r.procedimento, PROTESE_TOTAL);
    if (!total && !casa(r.procedimento, PROTESE_PARCIAL_REMOVIVEL)) continue;

    let dentes = dentesDaRegiao(r.procedimento, r.numero_dente);
    // Prótese total sem região: a arcada inteira do dente em que foi lançada.
    if (total && dentes.length < 2) dentes = arcadaDoDente(r.numero_dente);
    if (!total) dentes = dentes.filter((d) => !comImplante.has(d));

    const chave = `${r.id}`;
    const statusReg = (r.status || 'PLANEJADO') as StatusClinico;
    for (const d of dentes) {
      const atual: ProteseNoDente = mapa.get(d) ?? {
        status: statusReg,
        pontes: new Set<string>(),
        tipo: total ? 'TOTAL' : 'PARCIAL',
        totalRealizada: false,
      };
      if (PRIORIDADE_STATUS[statusReg] > PRIORIDADE_STATUS[atual.status]) atual.status = statusReg;
      if (total) atual.tipo = 'TOTAL';
      if (total && statusReg === 'REALIZADO') atual.totalRealizada = true;
      atual.pontes.add(chave);
      mapa.set(d, atual);
    }
  }
  return mapa;
}

/** true se os dois dentes fazem parte da mesma ponte. */
function mesmaPonte(a?: PonteNoDente, b?: PonteNoDente) {
  if (!a || !b) return false;
  return [...a.pontes].some((p) => b.pontes.has(p));
}

function vizinhosNaTela(dente: number): [number | undefined, number | undefined] {
  const arcada = ARCADAS_EM_ORDEM.find((a) => a.includes(dente));
  if (!arcada) return [undefined, undefined];
  const i = arcada.indexOf(dente);
  return [arcada[i - 1], arcada[i + 1]];
}

function ehExtracao(nomeProcedimento: string) {
  const nome = nomeProcedimento.toLowerCase();
  return nome.includes('extração') || nome.includes('exodontia');
}

// Implante (ou coroa sobre implante); não conta remoção, mini-implante ortodôntico
// nem próteses de arcada inteira (protocolo/overdenture) e manutenções.
function ehImplante(nomeProcedimento: string) {
  const nome = nomeProcedimento.toLowerCase();
  return (
    nome.includes('implante') &&
    !['mini-implante', 'remoção de implante', 'protocolo', 'overdenture', 'manutenção'].some((p) =>
      nome.includes(p)
    )
  );
}

type Palavras = { incluir: string[]; excluir?: string[] };

function casa(nomeProcedimento: string, { incluir, excluir = [] }: Palavras) {
  const nome = nomeProcedimento.toLowerCase();
  return incluir.some((p) => nome.includes(p)) && !excluir.some((e) => nome.includes(e));
}

// Procedimentos desenhados no dente, por tipo de marca.
const MARCAS = {
  canal: { incluir: ['endodôntico', 'pulpectomia', 'apicectomia', 'retratamento'] },
  pino: { incluir: ['pino', 'núcleo'], excluir: ['remoção'] },
  coroa: {
    incluir: ['coroa', 'onlay', 'inlay', 'overlay', 'prótese', 'ponte'],
    excluir: [
      'removível', 'prótese total', 'dentadura', 'protocolo', 'overdenture', 'aumento de coroa',
      'conserto', 'reembasamento de prótese', 'manutenção de prótese', 'remoção de trabalho',
    ],
  },
  faceta: { incluir: ['faceta', 'lente de contato'] },
  ortodontia: {
    incluir: ['aparelho', 'ortodôntic', 'alinhador', 'contenção', 'hawley', 'mini-implante', 'splintagem', 'imobilização'],
  },
  clareamento: { incluir: ['clareamento'] },
  gengiva: {
    incluir: ['raspagem', 'curetagem', 'gengivectomia', 'gengivoplastia', 'aumento de coroa', 'frenectomia', 'frenulectomia', 'manutenção periodontal'],
  },
  enxertoGengival: { incluir: ['enxerto gengival', 'enxerto conjuntivo', 'conjuntivo subepitelial', 'recobrimento radicular'] },
  enxertoOsseo: {
    incluir: ['enxerto ósseo', 'enxerto com osso', 'osso liofilizado', 'osso autógeno', 'biomaterial', 'seio maxilar', 'sinus lift', 'alveoloplastia', 'regularização de rebordo'],
  },
  polpa: { incluir: ['capeamento', 'pulpotomia', 'curativo de demora'] },
  apice: { incluir: ['apicectomia', 'paraendodôntica', 'amputação radicular', 'abscesso', 'biópsia', 'cisto', 'perfuração radicular'] },
  componente: { incluir: ['cicatrizador', 'reabertura', 'intermediário protético', 'pilar', 'munhão', 'componente protético'] },
  // Desenhadas nas faces da vista oclusal.
  restauracao: {
    incluir: ['restauração', 'selante', 'ionômero', 'resina', 'amálgama', 'preenchimento', 'fechamento de diastema', 'polimento e acabamento'],
  },
} satisfies Record<string, Palavras>;

type Marca = keyof typeof MARCAS;

const PROTESE_TOTAL: Palavras = {
  incluir: ['prótese total', 'dentadura', 'protocolo', 'overdenture'],
  excluir: ['conserto', 'reembasamento', 'manutenção'],
};
const PROTESE_PARCIAL_REMOVIVEL: Palavras = {
  incluir: ['parcial removível'],
  excluir: ['conserto', 'reembasamento', 'manutenção'],
};

function ehRemocaoImplante(nomeProcedimento: string) {
  return nomeProcedimento.toLowerCase().includes('remoção de implante');
}

function exigeFaceEspecifica(nomeProcedimento: string) {
  const nome = nomeProcedimento.toLowerCase();
  return PALAVRAS_PROCEDIMENTO_POR_FACE.some((p) => nome.includes(p));
}

function extrairResumoProcedimento(reg: OdontogramaRegistro) {
  const texto = reg.procedimento || 'Procedimento';
  const match = texto.match(
    /\((\d{2}\/\d{2}\/\d{4})(?:\s+\d{2}:\d{2})?(?:\s*-\s*([^)]+))?\)\s*$/
  );
  if (match) {
    const [trechoCompleto, dataStr] = match;
    return {
      titulo: texto.replace(trechoCompleto, '').trim() || texto,
      data: dataStr,
    };
  }
  const dt = reg.criado_em ? new Date(String(reg.criado_em)).toLocaleDateString('pt-BR') : '';
  return { titulo: texto, data: dt };
}

function calcularCronologiaPorIdade(dataNascimento?: string | null) {
  if (!dataNascimento) {
    return {
      modoInicial: 'PERMANENTE' as const,
      idadeAnos: null as number | null,
      denteVisivelNaIdade: () => true,
    };
  }

  const nasc = new Date(dataNascimento + 'T12:00:00');
  if (Number.isNaN(nasc.getTime())) {
    return {
      modoInicial: 'PERMANENTE' as const,
      idadeAnos: null as number | null,
      denteVisivelNaIdade: () => true,
    };
  }

  const hoje = new Date();
  const idadeAnos = (hoje.getTime() - nasc.getTime()) / (1000 * 60 * 60 * 24 * 365.25);

  const modoInicial: 'PERMANENTE' | 'DECIDUA' | 'MISTA' =
    idadeAnos < 6 ? 'DECIDUA' : idadeAnos < 12.5 ? 'MISTA' : 'PERMANENTE';

  function denteVisivelNaIdade(numero: number): boolean {
    const isDeciduo = numero >= 51;
    const unidade = numero % 10;
    const quadrante = Math.floor(numero / 10);
    const isSuperior = quadrante === 1 || quadrante === 2 || quadrante === 5 || quadrante === 6;

    if (idadeAnos < 6) {
      return isDeciduo;
    }

    if (idadeAnos >= 12.5) {
      if (isDeciduo) return false;
      if (unidade === 8 && idadeAnos < 17) return false;
      return true;
    }

    // Dentição Mista (6 a 12.5 anos)
    if (isDeciduo) {
      if (unidade === 1) return idadeAnos < (isSuperior ? 7.5 : 6.5);
      if (unidade === 2) return idadeAnos < (isSuperior ? 8.5 : 7.5);
      if (unidade === 3) return idadeAnos < (isSuperior ? 11.5 : 9.8);
      if (unidade === 4) return idadeAnos < 10.2;
      if (unidade === 5) return idadeAnos < 11.8;
      return true;
    } else {
      if (unidade === 6) return idadeAnos >= 6.0;
      if (unidade === 1) return idadeAnos >= (isSuperior ? 7.2 : 6.2);
      if (unidade === 2) return idadeAnos >= (isSuperior ? 8.2 : 7.3);
      if (unidade === 3) return idadeAnos >= (isSuperior ? 11.2 : 9.8);
      if (unidade === 4) return idadeAnos >= 10.2;
      if (unidade === 5) return idadeAnos >= 11.2;
      if (unidade === 7) return idadeAnos >= 12.0;
      if (unidade === 8) return false;
      return true;
    }
  }

  return { modoInicial, idadeAnos, denteVisivelNaIdade };
}

export function OdontogramaSVG({
  pacienteId,
  dataNascimento,
  denticaoOverrides = {},
  registros: todosRegistros,
  onAtualizar,
  denteFocado,
  onSelecionarDenteFocado,
  onAbrirDetalhes,
  onEditar,
}: OdontogramaSVGProps) {
  const [menuProcedimento, setMenuProcedimento] = useState<MenuProcedimentoAberto | null>(null);
  const fecharMenuProcedimento = useCallback(() => setMenuProcedimento(null), []);
  const [menuDente, setMenuDente] = useState<MenuDenteAberto | null>(null);
  const fecharMenuDente = useCallback(() => setMenuDente(null), []);
  const cronologia = calcularCronologiaPorIdade(dataNascimento);
  // Só os registros de dente/região são desenhados; os de boca toda não marcam nenhum.
  const registros = todosRegistros.filter((r) => !ehBocaToda(r.procedimento));
  // Formulário aberto sem dente selecionado, para lançar na boca toda.
  const [formBocaToda, setFormBocaToda] = useState(false);

  const [dentesSelecionados, setDentesSelecionados] = useState<number[]>([]);
  const [facesSelecionadas, setFacesSelecionadas] = useState<string[]>([]);
  const [procedimento, setProcedimento] = useState<string>(
    'Restauração em Resina Fotopolimerizável (1 Face)'
  );
  const [buscaProc, setBuscaProc] = useState('');
  // Filtro/select de texto ficam ocultos por padrão: os ícones já cobrem a
  // escolha do procedimento, igual ao Easy Dental (sem dropdown visível).
  const [buscaTextoAberta, setBuscaTextoAberta] = useState(false);
  // Nome digitado em "+ Outro procedimento personalizado..." (procedimento === 'CUSTOM').
  const [nomePersonalizado, setNomePersonalizado] = useState('');

  // O filtro precisa trocar o procedimento selecionado de verdade: se o atual sumir da
  // lista filtrada, o <select> mostraria outro item mas salvaria o antigo.
  function filtrarProcedimentos(termo: string) {
    setBuscaProc(termo);
    if (procedimento === 'CUSTOM') return;
    const visiveis = catalogoProcedimentos
      .flatMap((g) => g.itens)
      .filter((item) => item.toLowerCase().includes(termo.toLowerCase()));
    if (visiveis.length > 0 && !visiveis.includes(procedimento)) {
      setProcedimento(visiveis[0]);
    }
  }
  const [status, setStatus] = useState<StatusClinico>('PLANEJADO');
  // Profissional responsável (base das comissões). Vazio = profissional padrão.
  const { profissionais } = useProfissionais();
  const profissionaisAtivos = profissionais.filter((p) => p.ativo);
  const [profissionalId, setProfissionalId] = useState('');
  const [valor, setValor] = useState('');
  const [salvando, setSalvando] = useState(false);
  // Catálogo padrão + procedimentos cadastrados pela clínica, com os preços.
  const { catalogo: catalogoProcedimentos, precos: tabelaPrecos } = useCatalogoProcedimentos();

  // Recalcula o valor sugerido quando procedimento, dentes, status ou tabela mudam.
  const bocaToda = ehBocaToda(procedimento === 'CUSTOM' ? nomePersonalizado : procedimento);
  const mostrarFormulario =
    formBocaToda || (dentesSelecionados.length > 0 && facesSelecionadas.length > 0);
  const qtdSelecionados = bocaToda ? 1 : dentesSelecionados.length;
  const [baseValorAnterior, setBaseValorAnterior] = useState<{
    procedimento: string;
    qtd: number;
    status: StatusClinico;
    tabela: Record<string, number>;
  } | null>(null);
  if (
    !baseValorAnterior ||
    baseValorAnterior.procedimento !== procedimento ||
    baseValorAnterior.qtd !== qtdSelecionados ||
    baseValorAnterior.status !== status ||
    baseValorAnterior.tabela !== tabelaPrecos
  ) {
    setBaseValorAnterior({ procedimento, qtd: qtdSelecionados, status, tabela: tabelaPrecos });
    if (status !== 'OBSERVADO' && procedimento !== 'CUSTOM') {
      const valorUnitario = tabelaPrecos[procedimento];
      if (valorUnitario !== undefined && valorUnitario > 0) {
        setValor((valorUnitario * Math.max(qtdSelecionados, 1)).toFixed(2));
      } else {
        setValor('');
      }
    }
  }

  // Sincroniza a seleção com o dente clicado no odontograma da página.
  const [denteFocadoAnterior, setDenteFocadoAnterior] = useState<number | null | undefined>(
    undefined
  );
  if (denteFocadoAnterior !== denteFocado) {
    setDenteFocadoAnterior(denteFocado);
    if (denteFocado === null) {
      setDentesSelecionados([]);
      setFacesSelecionadas([]);
    } else if (denteFocado !== undefined) {
      setDentesSelecionados([denteFocado]);
      setFacesSelecionadas(['Dente Inteiro']);
      if (familiaEndodontica(procedimento)) {
        const variante = variantePorCanais(
          procedimento,
          [denteFocado],
          catalogoProcedimentos.flatMap((g) => g.itens)
        );
        if (variante && variante !== procedimento) setProcedimento(variante);
      }
    }
  }

  // Pontes (prótese fixa) por dente, para a faixa que une as coroas.
  const pontes = mapearPontes(registros);
  // Prótese total / parcial removível por dente (base rosa na gengiva).
  const proteses = mapearProteses(registros);

  // Marcado à mão com "Marcar ausente" (registro "Dente Ausente / Removido").
  function isMarcadoAusente(dente: number) {
    return registros.some(
      (r) =>
        r.numero_dente === dente &&
        r.procedimento.toLowerCase().includes('dente ausente / removido')
    );
  }

  function extracoesDoDente(dente: number) {
    return registros.filter((r) => r.numero_dente === dente && ehExtracao(r.procedimento));
  }

  // Ausente quando marcado à mão ou quando há extração/exodontia realizada.
  function isDenteAusente(dente: number) {
    return (
      isMarcadoAusente(dente) ||
      extracoesDoDente(dente).some((r) => r.status === 'REALIZADO')
    );
  }

  // Cor do X de extração conforme o status (mesmas cores da legenda).
  function corDoXExtracao(dente: number): string | null {
    const extracoes = extracoesDoDente(dente);
    if (extracoes.length === 0) return null;
    if (extracoes.some((r) => r.status === 'REALIZADO')) return COR_STATUS.REALIZADO;
    if (extracoes.some((r) => r.status === 'PLANEJADO')) return COR_STATUS.PLANEJADO;
    return COR_STATUS.OBSERVADO;
  }

  function sincronizarProcedimentoPorDenteEFaces(dentes: number[], faces: string[]) {
    if (procedimento === 'CUSTOM' || dentes.length === 0) return;

    // Tratamento/retratamento de canal: Uni, Bi ou Multirradicular pelo número de
    // canais do dente (incisivos e caninos 1, pré-molares superiores 2...).
    if (familiaEndodontica(procedimento)) {
      const variante = variantePorCanais(
        procedimento,
        dentes,
        catalogoProcedimentos.flatMap((g) => g.itens)
      );
      if (variante && variante !== procedimento) setProcedimento(variante);
      return;
    }

    const procAtualLower = procedimento.toLowerCase();
    const isRestauracao =
      procAtualLower.includes('restauração em resina fotopolimerizável') ||
      procAtualLower.includes('restauração em dente decíduo');

    if (!isRestauracao) return;

    const todosDeciduos = dentes.every((d) => d >= 51);

    if (todosDeciduos) {
      const procDeciduo = catalogoProcedimentos.flatMap((g) => g.itens).find(
        (item) => item === 'Restauração em Dente Decíduo'
      );
      if (procDeciduo && procDeciduo !== procedimento) {
        setProcedimento(procDeciduo);
      }
      return;
    }

    const facesReais = faces.filter((f) => f !== 'Dente Inteiro');
    const qtd = facesReais.length <= 1 ? 1 : facesReais.length;

    const sufixoAlvo =
      qtd === 1
        ? '(1 Face)'
        : qtd === 2
        ? '(2 Faces)'
        : qtd === 3
        ? '(3 Faces'
        : '(4 ou mais Faces)';

    const encontrado = catalogoProcedimentos.flatMap((g) => g.itens).find(
      (item) =>
        item.toLowerCase().includes('restauração em resina fotopolimerizável') &&
        item.includes(sufixoAlvo)
    );

    if (encontrado && encontrado !== procedimento) {
      setProcedimento(encontrado);
    }
  }

  // Ao escolher um tratamento de canal com dente já marcado, já vem a variante
  // certa para o dente. Trocar entre Uni/Bi/Multi da mesma família é respeitado
  // (o profissional pode querer outra, ex.: incisivo inferior com 2 canais).
  function escolherProcedimento(novo: string) {
    const familiaNova = familiaEndodontica(novo);
    if (familiaNova && familiaNova !== familiaEndodontica(procedimento) && dentesSelecionados.length > 0) {
      const variante = variantePorCanais(
        novo,
        dentesSelecionados,
        catalogoProcedimentos.flatMap((g) => g.itens)
      );
      setProcedimento(variante ?? novo);
      return;
    }
    setProcedimento(novo);
  }

  function toggleDenteInteiro(numero: number) {
    if (dentesSelecionados.includes(numero) && facesSelecionadas.includes('Dente Inteiro')) {
      const restantes = dentesSelecionados.filter((d) => d !== numero);
      setDentesSelecionados(restantes);
      if (restantes.length === 0) {
        setFacesSelecionadas([]);
        onSelecionarDenteFocado?.(null);
      } else {
        sincronizarProcedimentoPorDenteEFaces(restantes, ['Dente Inteiro']);
        onSelecionarDenteFocado?.(restantes[restantes.length - 1]);
      }
      return;
    }

    const novaLista = dentesSelecionados.includes(numero)
      ? dentesSelecionados
      : dentesSelecionados.concat(numero);

    setDentesSelecionados(novaLista);
    setFacesSelecionadas(Array.of('Dente Inteiro'));
    sincronizarProcedimentoPorDenteEFaces(novaLista, Array.of('Dente Inteiro'));
    onSelecionarDenteFocado?.(numero);
  }

  function toggleFace(dente: number, face: string) {
    if (dentesSelecionados.length !== 1 || dentesSelecionados.at(0) !== dente) {
      const novosDentes = Array.of(dente);
      const novasFaces = Array.of(face);
      setDentesSelecionados(novosDentes);
      setFacesSelecionadas(novasFaces);
      sincronizarProcedimentoPorDenteEFaces(novosDentes, novasFaces);
      onSelecionarDenteFocado?.(dente);
      return;
    }

    const atuais = facesSelecionadas.filter((f) => f !== 'Dente Inteiro');

    if (atuais.includes(face)) {
      const restantes = atuais.filter((f) => f !== face);
      setFacesSelecionadas(restantes);
      if (restantes.length === 0) {
        setDentesSelecionados([]);
        onSelecionarDenteFocado?.(null);
      } else {
        sincronizarProcedimentoPorDenteEFaces(Array.of(dente), restantes);
        onSelecionarDenteFocado?.(dente);
      }
    } else {
      const novasFaces = atuais.concat(face);
      setFacesSelecionadas(novasFaces);
      sincronizarProcedimentoPorDenteEFaces(Array.of(dente), novasFaces);
      onSelecionarDenteFocado?.(dente);
    }
  }

  function getCorFace(dente: number, face: string) {
    if (
      dentesSelecionados.includes(dente) &&
      (facesSelecionadas.includes(face) || facesSelecionadas.includes('Dente Inteiro'))
    ) {
      return '#93c5fd';
    }

    // Somente faces gravadas explicitamente são coloridas.
    // Procedimentos de "Dente Inteiro" (endodontia, coroa, extração...) já têm
    // seus próprios ícones no desenho anatômico e não pintam as faces.
    const itensFace = registros.filter((r) => {
      if (r.numero_dente !== dente) return false;
      if (r.procedimento.toLowerCase().includes('dente ausente / removido')) return false;
      if (r.face === 'Dente Inteiro') return false;
      const facesSalvas = r.face.split(',').map((f) => f.trim());
      return facesSalvas.includes(face);
    });

    if (itensFace.length === 0) return '#ffffff';

    if (itensFace.some((r) => r.status === 'REALIZADO')) return COR_STATUS.REALIZADO;
    if (itensFace.some((r) => r.status === 'PLANEJADO')) return COR_STATUS.PLANEJADO;
    return COR_STATUS.OBSERVADO;
  }

  /**
   * Status do implante a desenhar no dente. Uma remoção de implante realizada só
   * apaga os implantes realizados antes dela; implantes a realizar (ou observados)
   * continuam aparecendo, ex.: novo implante planejado na região.
   */
  function statusImplanteDoDente(dente: number): StatusClinico | null {
    const doDente = registros.filter((r) => r.numero_dente === dente);
    const ultimaRemocao = Math.max(
      -Infinity,
      ...doDente
        .filter((r) => ehRemocaoImplante(r.procedimento) && r.status === 'REALIZADO')
        .map((r) => extrairDadosProcedimento(r).timestamp)
    );
    const vigentes = doDente.filter(
      (r) =>
        ehImplante(r.procedimento) &&
        (r.status !== 'REALIZADO' || extrairDadosProcedimento(r).timestamp > ultimaRemocao)
    );
    if (vigentes.some((r) => r.status === 'REALIZADO')) return 'REALIZADO';
    if (vigentes.some((r) => r.status === 'PLANEJADO')) return 'PLANEJADO';
    if (vigentes.length > 0) return 'OBSERVADO';

    // Pré-visualização: implante escolhido no formulário para o dente selecionado.
    if (dentesSelecionados.includes(dente) && ehImplante(procedimento)) return status;
    return null;
  }

  /**
   * Status (para a cor) dos registros do dente cujo nome contém alguma das palavras.
   * Prioridade: Realizado > A realizar > Observado. Inclui a pré-visualização do
   * procedimento escolhido no formulário para o dente selecionado.
   */
  function statusPorPalavras(
    dente: number,
    palavras: string[],
    excluir: string[] = []
  ): StatusClinico | null {
    const confere = (texto: string) => casa(texto, { incluir: palavras, excluir });
    const itens = registros.filter((r) => r.numero_dente === dente && confere(r.procedimento));
    if (itens.some((r) => r.status === 'REALIZADO')) return 'REALIZADO';
    if (itens.some((r) => r.status === 'PLANEJADO')) return 'PLANEJADO';
    if (itens.length > 0) return 'OBSERVADO';
    if (dentesSelecionados.includes(dente) && procedimento !== 'CUSTOM' && confere(procedimento)) {
      return status;
    }
    return null;
  }

  function statusDaMarca(dente: number, marca: Marca) {
    const { incluir, excluir } = MARCAS[marca] as Palavras;
    return statusPorPalavras(dente, incluir, excluir);
  }

  /** Procedimentos do dente que não têm marca própria no desenho (ponto ao lado do número). */
  function outrosProcedimentos(dente: number) {
    const itens = registros.filter((r) => {
      if (r.numero_dente !== dente) return false;
      const nome = r.procedimento;
      if (nome.toLowerCase().includes('dente ausente / removido')) return false;
      if (ehExtracao(nome) || ehImplante(nome) || ehPonte(nome)) return false;
      if (casa(nome, PROTESE_TOTAL) || casa(nome, PROTESE_PARCIAL_REMOVIVEL)) return false;
      return !(Object.values(MARCAS) as Palavras[]).some((m) => casa(nome, m));
    });
    if (itens.length === 0) return null;
    const status: StatusClinico = itens.some((r) => r.status === 'REALIZADO')
      ? 'REALIZADO'
      : itens.some((r) => r.status === 'PLANEJADO')
      ? 'PLANEJADO'
      : 'OBSERVADO';
    const contagem = new Map<string, number>();
    for (const r of itens) {
      const titulo = extrairDadosProcedimento(r).titulo;
      contagem.set(titulo, (contagem.get(titulo) ?? 0) + 1);
    }
    const nomes = [...contagem].map(([titulo, n]) => (n > 1 ? `${titulo} (${n}x)` : titulo));
    return { status, nomes };
  }

  function analisarProcedimentosVisuais(dente: number) {
    const cor = (marca: Marca, padrao: StatusClinico = 'PLANEJADO') =>
      COR_STATUS[statusDaMarca(dente, marca) ?? padrao];
    const tem = (marca: Marca) => statusDaMarca(dente, marca) !== null;
    const extraido =
      registros.some((r) => r.numero_dente === dente && ehExtracao(r.procedimento)) ||
      (dentesSelecionados.includes(dente) && ehExtracao(procedimento));

    return {
      extraido,
      implante: statusImplanteDoDente(dente) !== null,
      corImplante: COR_STATUS[statusImplanteDoDente(dente) ?? 'REALIZADO'],
      canal: tem('canal'),
      corCanal: cor('canal'),
      pino: tem('pino'),
      corPino: cor('pino'),
      coroa: tem('coroa') || pontes.has(dente),
      corCoroa: COR_STATUS[statusDaMarca(dente, 'coroa') ?? pontes.get(dente)?.status ?? 'PLANEJADO'],
      faceta: tem('faceta'),
      corFaceta: cor('faceta'),
      ortodontia: tem('ortodontia'),
      corOrtodontia: cor('ortodontia'),
      clareamento: tem('clareamento'),
      corClareamento: cor('clareamento'),
      raspagem: tem('gengiva'),
      corGengiva: cor('gengiva'),
      enxertoGengival: tem('enxertoGengival'),
      corEnxertoGengival: cor('enxertoGengival'),
      enxertoOsseo: tem('enxertoOsseo'),
      corEnxertoOsseo: cor('enxertoOsseo'),
      polpa: tem('polpa'),
      corPolpa: cor('polpa'),
      apice: tem('apice'),
      corApice: cor('apice'),
      componente: tem('componente'),
      corComponente: cor('componente'),
    };
  }

  function getCorRaizAnatomica(dente: number) {
    const itensDente = registros.filter(
      (r) =>
        r.numero_dente === dente &&
        !r.procedimento.toLowerCase().includes('dente ausente / removido')
    );

    if (itensDente.length === 0) {
      return dentesSelecionados.includes(dente) ? '#dbeafe' : '#f8fafc';
    }

    if (itensDente.some((r) => r.status === 'REALIZADO')) return '#bfdbfe';
    if (itensDente.some((r) => r.status === 'PLANEJADO')) return '#fee2e2';
    return '#bbf7d0';
  }

  async function handleAdicionarProcedimento(e: React.FormEvent) {
    e.preventDefault();
    const nomeProcedimento =
      procedimento === 'CUSTOM' ? nomePersonalizado.trim().replace(/\s+/g, ' ') : procedimento;
    if (!nomeProcedimento) {
      alert('Digite o nome do procedimento personalizado.');
      return;
    }

    const lancarBocaToda = ehBocaToda(nomeProcedimento);
    if (!lancarBocaToda && (dentesSelecionados.length === 0 || facesSelecionadas.length === 0)) {
      alert('Selecione um dente ou face no mapa para este procedimento.');
      return;
    }

    if (exigeFaceEspecifica(nomeProcedimento) && facesSelecionadas.includes('Dente Inteiro')) {
      alert(
        'Este procedimento é feito por face. Selecione as faces tratadas (Oclusal, Mesial, Distal, Vestibular, Lingual).'
      );
      return;
    }

    setSalvando(true);

    const valorNumerico =
      status === 'OBSERVADO' ? 0 : valor ? parseFloat(valor.replace(',', '.')) : 0;

    // Boca toda: um registro só. A coluna numero_dente exige um número, então
    // guarda 11 (não é exibido nem desenhado).
    const dentesDoLancamento = lancarBocaToda ? [11] : dentesSelecionados;

    const valorPorDente =
      dentesDoLancamento.length > 1
        ? Number((valorNumerico / dentesDoLancamento.length).toFixed(2))
        : valorNumerico;

    const descricaoFinal =
      dentesDoLancamento.length > 1
        ? `${nomeProcedimento} (Grupo: Dentes ${dentesDoLancamento.join(', ')})`
        : nomeProcedimento;

    const novosRegistros = dentesDoLancamento.map((numDente) => ({
      paciente_id: pacienteId,
      numero_dente: numDente,
      face: lancarBocaToda ? 'Dente Inteiro' : facesSelecionadas.join(', '),
      procedimento: descricaoFinal,
      status,
      valor: valorPorDente,
      ...(profissionalId ? { profissional_id: profissionalId } : {}),
    }));

    const { data: inseridos, error } = await supabase
      .from('odontograma_registros')
      .insert(novosRegistros)
      .select();

    setSalvando(false);

    if (error) {
      alert('Erro ao lançar procedimento: ' + error.message);
      return;
    }

    // Endodontia/implante num dente: abre o submenu para registrar os dados técnicos.
    if (inseridos?.length === 1 && tipoDetalhe(nomeProcedimento)) {
      onAbrirDetalhes?.(inseridos[0] as OdontogramaRegistro);
    }

    setValor('');
    setFormBocaToda(false);
    setFacesSelecionadas([]);
    setDentesSelecionados([]);
    onSelecionarDenteFocado?.(null);
    onAtualizar();
  }

  async function marcarDentesComoAusentes(dentesAlvo: number[] = dentesSelecionados) {
    if (dentesAlvo.length === 0) return;

    setSalvando(true);
    const registrosAusencia = dentesAlvo.map((numDente) => ({
      paciente_id: pacienteId,
      numero_dente: numDente,
      face: 'Dente Inteiro',
      procedimento: 'Dente Ausente / Removido do Odontograma',
      status: 'OBSERVADO',
      valor: 0,
    }));

    const { error } = await supabase.from('odontograma_registros').insert(registrosAusencia);
    setSalvando(false);

    if (!error) {
      setDentesSelecionados([]);
      setFacesSelecionadas([]);
      onSelecionarDenteFocado?.(null);
      onAtualizar();
    }
  }

  async function restaurarDenteAusente(dente: number) {
    const registroAusente = registros.find(
      (r) =>
        r.numero_dente === dente &&
        r.procedimento.toLowerCase().includes('dente ausente / removido')
    );

    if (!registroAusente) return;

    const { error } = await supabase
      .from('odontograma_registros')
      .delete()
      .eq('id', registroAusente.id);

    if (!error) onAtualizar();
  }

  async function alterarStatusItem(item: OdontogramaRegistro, novoStatus: StatusClinico) {
    if (item.status === novoStatus) return;

    const payload: { status: StatusClinico; valor?: number } = { status: novoStatus };
    if (novoStatus === 'OBSERVADO') {
      payload.valor = 0;
    }

    const { error } = await supabase
      .from('odontograma_registros')
      .update(payload)
      .eq('id', item.id);

    if (error) {
      alert('Erro ao atualizar status: ' + error.message);
      return;
    }

    onAtualizar();
  }

  async function excluirRegistro(id: string) {
    const { error } = await supabase.from('odontograma_registros').delete().eq('id', id);
    if (!error) onAtualizar();
  }

  /**
   * Decide, por posição, qual número mostrar: override manual > já tem
   * procedimento lançado (sinal clínico real) > cronologia por idade > sem
   * data de nascimento, assume permanente (igual comportamento de antes).
   */
  function numeroAtivoNaPosicao(permNumero: number, decNumero: number | null): number {
    if (decNumero === null) return permNumero;
    const override = denticaoOverrides[String(permNumero)];
    if (override) return override === 'DECIDUA' ? decNumero : permNumero;
    if (registros.some((r) => r.numero_dente === permNumero)) return permNumero;
    if (registros.some((r) => r.numero_dente === decNumero)) return decNumero;
    if (cronologia.idadeAnos === null) return permNumero;
    return cronologia.denteVisivelNaIdade(decNumero) ? decNumero : permNumero;
  }

  async function trocarDenticaoPosicao(permNumero: number, tipo: 'PERMANENTE' | 'DECIDUA') {
    const novo = { ...denticaoOverrides, [String(permNumero)]: tipo };
    const { error } = await supabase
      .from('pacientes')
      .update({ denticao_overrides: novo })
      .eq('id', pacienteId);
    if (!error) onAtualizar();
  }

  function renderDenteAnatomico(
    numero: number,
    isInferior: boolean,
    permNumero: number = numero,
    decNumero: number | null = null
  ) {
    const isDeciduo = numero >= 51;
    const ausente = isDenteAusente(numero);
    const isDenteSelecionado = dentesSelecionados.includes(numero);
    const temRegistroNoDente = registros.some((r) => r.numero_dente === numero);
    const visivelPelaIdade = cronologia.denteVisivelNaIdade(numero);

    const abrirMenuContexto = (e: React.MouseEvent) => {
      e.preventDefault();
      setMenuDente({
        permNumero,
        decNumero,
        ativoAtual: numero,
        ausente,
        x: e.clientX,
        y: e.clientY,
      });
    };

    if (!visivelPelaIdade && !temRegistroNoDente && !isDenteSelecionado && dataNascimento) {
      return (
        <div
          key={numero}
          onClick={() => toggleDenteInteiro(numero)}
          onContextMenu={abrirMenuContexto}
          title={`Dente ${numero} (Não erupcionado / esfoliado pela idade — clique para selecionar)`}
          className="flex flex-col items-center justify-center w-full min-h-[96px] baixa:min-h-[64px] opacity-30 hover:opacity-70 cursor-pointer transition"
        >
          <span className="text-[13px] font-semibold text-slate-600">
            {isDeciduo ? numero : numero % 10}
          </span>
        </div>
      );
    }

    // Prótese total / parcial removível que cobre este dente.
    const protese = proteses.get(numero);
    // Prótese total realizada: os dentes naturais dão lugar aos dentes da prótese.
    const dentaduraRealizada = protese?.totalRealizada === true;

    // Ausente com implante, ponte ou prótese: usa o mesmo desenho dos demais dentes
    // (vista oclusal + implante ou dente artificial), só com o número riscado.
    // Na prótese parcial removível os dentes presentes continuam como estão.
    const ausenteComImplante =
      ausente &&
      (statusImplanteDoDente(numero) !== null || pontes.has(numero) || protese !== undefined);
    const semRaiz = ausente || dentaduraRealizada;

    if (ausente && !ausenteComImplante) {
      const visualAusente = analisarProcedimentosVisuais(numero);
      const marcadoAusente = isMarcadoAusente(numero);
      // O X só aparece quando a exodontia foi realizada; ausência apenas
      // observada (marcada à mão) continua como "Aus.".
      const extraidoRealizado = extracoesDoDente(numero).some((r) => r.status === 'REALIZADO');

      return (
        <div
          key={numero}
          onClick={() => toggleDenteInteiro(numero)}
          onContextMenu={abrirMenuContexto}
          title={
            marcadoAusente
              ? `Área edêntula (Região ${numero}) - Clique para selecionar`
              : `Dente ${numero} extraído - Clique para selecionar`
          }
          className={`flex flex-col items-center justify-between w-full min-h-[96px] baixa:min-h-[64px] p-0.5 rounded border border-dashed cursor-pointer transition ${
            isDenteSelecionado
              ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-400'
              : 'border-slate-400 bg-slate-50/70 hover:border-blue-400 hover:bg-blue-50/40'
          }`}
        >
          {!isInferior && (
            <span
              className={`text-xs font-bold ${
                isDenteSelecionado ? 'text-blue-700' : 'text-slate-600 line-through'
              }`}
            >
              {numero}
            </span>
          )}

          {visualAusente.implante || visualAusente.coroa ? (
            <svg
              viewBox="0 0 60 90"
              className={`w-full max-w-[34px] baixa:max-w-[22px] h-auto ${isInferior ? 'rotate-180' : ''}`}
            >
              {visualAusente.implante && (
                <g>
                  <rect
                    x="23"
                    y="40"
                    width="14"
                    height="10"
                    fill="#94a3b8"
                    stroke={visualAusente.corImplante}
                    strokeWidth="1.8"
                  />
                  <path
                    d="M21,12 L39,12 L37,40 L23,40 Z"
                    fill="#cbd5e1"
                    stroke={visualAusente.corImplante}
                    strokeWidth="2"
                  />
                  <line x1="20" y1="17" x2="40" y2="17" stroke={visualAusente.corImplante} strokeWidth="2" />
                  <line x1="20" y1="23" x2="40" y2="23" stroke={visualAusente.corImplante} strokeWidth="2" />
                  <line x1="21" y1="29" x2="39" y2="29" stroke={visualAusente.corImplante} strokeWidth="2" />
                  <line x1="22" y1="35" x2="38" y2="35" stroke={visualAusente.corImplante} strokeWidth="2" />
                </g>
              )}

              {visualAusente.coroa && (
                <path
                  d="M14,48 C12,64 15,81 24,83 L36,83 C45,81 48,64 46,48 C35,51 25,51 14,48 Z"
                  fill={visualAusente.corCoroa}
                  stroke={visualAusente.corCoroa}
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
              )}
            </svg>
          ) : !extraidoRealizado ? (
            <div className="my-auto text-[13px] font-semibold text-slate-600">Aus.</div>
          ) : (
            // X no lugar do dente extraído (exodontia realizada)
            <svg
              viewBox="0 0 60 90"
              aria-label="Dente ausente"
              className="w-full max-w-[34px] baixa:max-w-[22px] h-auto my-auto"
            >
              <g stroke={COR_STATUS.REALIZADO} strokeWidth="5" strokeLinecap="round">
                <line x1="12" y1="14" x2="48" y2="76" />
                <line x1="48" y1="14" x2="12" y2="76" />
              </g>
            </svg>
          )}

          {marcadoAusente ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                restaurarDenteAusente(numero);
              }}
              title={`Restaurar dente ${numero} no mapa`}
              className="text-slate-500 hover:text-blue-700"
            >
              <RotateCcw size={15} />
            </button>
          ) : (
            // Ausente por extração realizada: volta se a extração deixar de ser "Realizado".
            <span className="h-3" aria-hidden />
          )}

          {isInferior && (
            <span
              className={`text-xs font-bold ${
                isDenteSelecionado ? 'text-blue-700' : 'text-slate-600 line-through'
              }`}
            >
              {numero}
            </span>
          )}
        </div>
      );
    }

    const unidade = numero % 10;
    const quadrante = Math.floor(numero / 10);

    const isMolar = !isDeciduo && unidade >= 6;
    const isTerceiroMolar = !isDeciduo && unidade === 8;
    const isPreMolar = !isDeciduo && (unidade === 4 || unidade === 5);
    const isCanino = !isDeciduo && unidade === 3;
    const isIncisivoCentralSup = !isDeciduo && (quadrante === 1 || quadrante === 2) && unidade === 1;
    const isIncisivoLateralSup = !isDeciduo && (quadrante === 1 || quadrante === 2) && unidade === 2;
    // Pré-molares superiores (14, 15, 24, 25): desenho com 2 raízes, igual à regra
    // de 2 canais do submenu Endodontia.
    const isPreMolarSupDuasRaizes =
      !isDeciduo && (quadrante === 1 || quadrante === 2) && (unidade === 4 || unidade === 5);

    const isDeciduoSegundoMolar = isDeciduo && unidade === 5;
    const isDeciduoPrimeiroMolar = isDeciduo && unidade === 4;
    const isDeciduoCanino = isDeciduo && unidade === 3;
    const isDeciduoCentralSup = isDeciduo && (quadrante === 5 || quadrante === 6) && unidade === 1;
    const isDeciduoLateralSup = isDeciduo && (quadrante === 5 || quadrante === 6) && unidade === 2;

    const isAnterior = unidade <= 3;
    const isDireita = quadrante === 1 || quadrante === 4 || quadrante === 5 || quadrante === 8;

    const faceTopo = isInferior ? 'Lingual' : 'Vestibular';
    const faceBase = isInferior ? 'Vestibular' : 'Lingual';
    const faceEsquerda = isDireita ? 'Distal' : 'Mesial';
    const faceDireita = isDireita ? 'Mesial' : 'Distal';
    const faceCentro = 'Oclusal';

    const corRaiz = getCorRaizAnatomica(numero);
    const visual = analisarProcedimentosVisuais(numero);

    // Dente extraído com implante: só o implante (e a coroa, se houver uma lançada).
    const mostrarCoroa = !(ausenteComImplante && !visual.coroa && !protese);

    // Compacto: molar com até 34 px de largura (encolhe se a coluna for estreita;
    // a imagem tem margem transparente nas laterais).
    const larguraMaximaDente = isDeciduo ? 'w-full max-w-[28px] baixa:max-w-[20px]' : 'w-full max-w-[34px] baixa:max-w-[24px]';

    const tipoImagem: TipoDente = isDeciduo
      ? isDeciduoSegundoMolar
        ? 'deciduo-segundo-molar'
        : isDeciduoPrimeiroMolar
        ? 'deciduo-primeiro-molar'
        : isDeciduoCanino
        ? 'deciduo-canino'
        : isDeciduoCentralSup
        ? 'deciduo-central-sup'
        : isDeciduoLateralSup
        ? 'deciduo-lateral-sup'
        : 'deciduo-incisivo'
      : isTerceiroMolar
      ? 'terceiro-molar'
      : isMolar
      ? 'molar'
      : isPreMolarSupDuasRaizes
      ? 'primeiro-pre-molar-sup'
      : isPreMolar
      ? 'pre-molar'
      : isCanino
      ? 'canino'
      : isIncisivoCentralSup
      ? 'incisivo-central-sup'
      : isIncisivoLateralSup
      ? 'incisivo-lateral-sup'
      : 'incisivo-inf';
    const forma = FORMAS_DENTE[tipoImagem];
    const mostrarRaiz = !visual.implante && !semRaiz;
    // Raiz tingida pelo status dos procedimentos do dente (ou azul claro quando selecionado).
    const corTintaRaiz = corRaiz === '#f8fafc' ? null : corRaiz;

    const diagramaAnatomico = (
      <div
        onClick={() => toggleDenteInteiro(numero)}
        title={
          isDeciduo
            ? `Dente Decíduo ${numero} (Clique para selecionar)`
            : `Dente ${numero} (Clique para selecionar)`
        }
        className={`shrink-0 ${larguraMaximaDente} cursor-pointer transition-transform hover:scale-105`}
      >
        {/* Imagens dos dentes (raster) com uma camada vetorial por cima para as marcações.
            O quadro é 60x110 nas duas camadas, então os contornos coincidem. */}
        <div
          className={`relative w-full aspect-[60/110] ${isInferior ? 'rotate-180' : ''} ${
            isDireita ? '-scale-x-100' : ''
          }`}
        >
          {mostrarRaiz && (
            <Image
              src={`/odontograma/raiz-${tipoImagem}.webp`}
              alt=""
              width={60}
              height={110}
              unoptimized
              draggable={false}
              className="absolute inset-0 w-full h-full select-none"
            />
          )}
          {visual.implante && (
            <Image
              src="/odontograma/implante.webp"
              alt=""
              width={60}
              height={110}
              unoptimized
              draggable={false}
              className="absolute inset-0 w-full h-full select-none"
            />
          )}
          {mostrarCoroa && (
            <Image
              src={`/odontograma/coroa-${tipoImagem}.webp`}
              alt=""
              width={60}
              height={110}
              unoptimized
              draggable={false}
              className="absolute inset-0 w-full h-full select-none"
            />
          )}

          <svg viewBox="0 0 60 110" className="absolute inset-0 w-full h-full pointer-events-none">
            {mostrarRaiz && corTintaRaiz && (
              <path
                d={forma.raiz}
                fill={corTintaRaiz}
                fillOpacity="0.9"
                style={{ mixBlendMode: 'multiply' }}
              />
            )}

            {visual.implante && (
              // O implante mantém a cor do titânio; o status aparece no contorno e no colar.
              <g fill="none" stroke={visual.corImplante} strokeLinejoin="round">
                <path d="M18.5,57 L21.8,15.5 Q30,3 38.2,15.5 L41.5,57 Z" strokeWidth="1.4" />
                <rect x="18.5" y="53.5" width="23" height="4.5" rx="1.2" strokeWidth="2.2" />
              </g>
            )}

            {visual.enxertoOsseo && (
              <g fill={visual.corEnxertoOsseo}>
                {[[11, 22], [49, 22], [9, 34], [51, 34], [11, 46], [49, 46], [14, 57], [46, 57], [30, 6]].map(
                  ([cx, cy]) => (
                    <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2.8" />
                  )
                )}
              </g>
            )}

            {visual.enxertoGengival && (
              <path
                d={isDeciduo ? 'M9,66 Q30,74 51,66' : 'M8,62 Q30,71 52,62'}
                fill="none"
                stroke={visual.corEnxertoGengival}
                strokeWidth="6"
                strokeOpacity="0.85"
                strokeLinecap="round"
              />
            )}

            {visual.raspagem && (
              <path
                d={isDeciduo ? 'M11,68 Q30,74 49,68' : 'M10,64 Q30,70 50,64'}
                fill="none"
                stroke={visual.corGengiva}
                strokeWidth="3"
                strokeDasharray="4 3"
                strokeLinecap="round"
              />
            )}

            {mostrarCoroa && visual.coroa && (
              <path
                d={forma.coroa}
                fill={visual.corCoroa}
                fillOpacity="0.55"
                stroke={visual.corCoroa}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
            )}

            {mostrarCoroa && visual.clareamento && !visual.coroa && (
              <path d={forma.coroa} fill="#fef9c3" fillOpacity="0.45" />
            )}

            {visual.faceta && (
              <rect
                x="18"
                y="69"
                width="24"
                height="27"
                rx="6"
                fill={visual.corFaceta}
                fillOpacity="0.4"
                stroke={visual.corFaceta}
                strokeWidth="1.8"
              />
            )}

            {visual.clareamento && (
              <path
                d="M45,70 L46.6,74.4 L51,76 L46.6,77.6 L45,82 L43.4,77.6 L39,76 L43.4,74.4 Z"
                fill={visual.corClareamento}
              />
            )}

            {visual.canal && !visual.implante && (
              <g stroke={visual.corCanal} strokeWidth="2.3" strokeLinecap="round">
                {isMolar || isDeciduoSegundoMolar ? (
                  <>
                    <path d="M16,13 L21,74" />
                    <path d="M31,10 L30,74" />
                    <path d="M45,13 L39,74" />
                  </>
                ) : isPreMolarSupDuasRaizes || isDeciduoPrimeiroMolar ? (
                  <>
                    <path d="M22,13 L26,74" />
                    <path d="M38,13 L34,74" />
                  </>
                ) : (
                  <path d="M30,12 L30,76" />
                )}
              </g>
            )}

            {visual.pino && !visual.implante && (
              <rect x="27" y="32" width="6" height="42" rx="2" fill={visual.corPino} />
            )}

            {visual.polpa && (
              <circle cx="30" cy="77" r="4.5" fill={visual.corPolpa} stroke="#ffffff" strokeWidth="1" />
            )}

            {visual.apice && (
              <circle cx="30" cy="9" r="6" fill="none" stroke={visual.corApice} strokeWidth="2.5" />
            )}

            {visual.componente && (
              <rect x="25" y="60" width="10" height="9" rx="1.5" fill={visual.corComponente} stroke="#ffffff" strokeWidth="0.8" />
            )}

            {visual.ortodontia && (
              <g>
                <line x1="4" y1="82" x2="56" y2="82" stroke={visual.corOrtodontia} strokeWidth="2" />
                <rect
                  x="24"
                  y="76"
                  width="12"
                  height="12"
                  rx="2"
                  fill={visual.corOrtodontia}
                  stroke="#ffffff"
                  strokeWidth="1.2"
                />
              </g>
            )}

            {visual.extraido &&
              !dentaduraRealizada &&
              !(ausente && (pontes.has(numero) || protese !== undefined)) && (
              <g
                stroke={corDoXExtracao(numero) ?? COR_STATUS.PLANEJADO}
                strokeWidth="4.5"
                strokeLinecap="round"
              >
                <line x1="12" y1="16" x2="48" y2="96" />
                <line x1="48" y1="16" x2="12" y2="96" />
              </g>
            )}
          </svg>
        </div>
      </div>
    );

    const corFaceCentral = getCorFace(numero, faceCentro);

    const larguraMaximaOclusal = isDeciduo ? 'max-w-[24px] baixa:max-w-[18px]' : 'max-w-[30px] baixa:max-w-[22px]';

    // Vista oclusal no estilo do EasyDental: oval cinza-claro com um retângulo no
    // centro e as 5 faces clicáveis (4 trapézios + centro), coloridas quando há
    // procedimento. Quadro 100x84 (proporção 26x22 px).
    const centro = { x: 28, y: 26, w: 44, h: 32 };
    const cx2 = centro.x + centro.w;
    const cy2 = centro.y + centro.h;

    const propsFace = (face: string, cor = getCorFace(numero, face)) => ({
      fill: cor === '#ffffff' ? '#ffffff' : cor,
      fillOpacity: cor === '#ffffff' ? 1 : 0.8,
      stroke: '#c4c4c4',
      strokeWidth: 3.5,
      strokeLinejoin: 'round' as const,
      className: 'cursor-pointer hover:fill-sky-200 hover:[fill-opacity:1]',
      onClick: () => toggleFace(numero, face),
    });

    const diagramaOclusal = (
      <div
        className={`relative w-[85%] ${larguraMaximaOclusal} aspect-[100/84] cursor-pointer transition-transform hover:scale-110`}
      >
        <svg viewBox="-3 -3 106 90" className="absolute inset-0 w-full h-full overflow-visible">
          <defs>
            <clipPath id={`clip-dente-${numero}`}>
              <ellipse cx="50" cy="42" rx="50" ry="42" />
            </clipPath>
          </defs>

          <g clipPath={`url(#clip-dente-${numero})`}>
            <polygon points={`0,0 100,0 ${cx2},${centro.y} ${centro.x},${centro.y}`} {...propsFace(faceTopo)}>
              <title>{`Dente ${numero} - ${faceTopo}`}</title>
            </polygon>
            <polygon points={`${centro.x},${cy2} ${cx2},${cy2} 100,84 0,84`} {...propsFace(faceBase)}>
              <title>{`Dente ${numero} - ${faceBase}`}</title>
            </polygon>
            <polygon points={`0,0 ${centro.x},${centro.y} ${centro.x},${cy2} 0,84`} {...propsFace(faceEsquerda)}>
              <title>{`Dente ${numero} - ${faceEsquerda}`}</title>
            </polygon>
            <polygon points={`${cx2},${centro.y} 100,0 100,84 ${cx2},${cy2}`} {...propsFace(faceDireita)}>
              <title>{`Dente ${numero} - ${faceDireita}`}</title>
            </polygon>
            <rect
              x={centro.x}
              y={centro.y}
              width={centro.w}
              height={centro.h}
              rx={6}
              {...propsFace(faceCentro, corFaceCentral)}
            >
              <title>
                {isAnterior ? `Dente ${numero} - Incisal (${faceCentro})` : `Dente ${numero} - ${faceCentro}`}
              </title>
            </rect>
          </g>

          {/* contorno externo */}
          <ellipse
            cx="50"
            cy="42"
            rx="50"
            ry="42"
            fill="none"
            stroke={isDenteSelecionado ? '#2563eb' : '#c4c4c4'}
            strokeWidth={isDenteSelecionado ? 6 : 4}
            className="pointer-events-none"
          />

          {visual.implante && !visual.coroa && (
            <circle
              cx="50"
              cy="42"
              r="24"
              fill="none"
              stroke={visual.corImplante}
              strokeWidth="5"
              className="pointer-events-none"
            />
          )}
        </svg>
      </div>
    );

    // Número do dente: sempre visível, em negrito e com bom contraste
    const classeNumero = `text-[14px] baixa:text-[12px] font-semibold leading-none ${
      isDenteSelecionado
        ? 'text-blue-700 font-bold'
        : isDeciduo
        ? 'text-marca-700'
        : 'text-slate-400'
    }`;

    // Faixa da ponte na altura das coroas, ligando aos dentes vizinhos da mesma ponte.
    const ponte = pontes.get(numero);
    const [vizinhoEsq, vizinhoDir] = vizinhosNaTela(numero);
    const ligaEsquerda = mesmaPonte(ponte, vizinhoEsq ? pontes.get(vizinhoEsq) : undefined);
    const ligaDireita = mesmaPonte(ponte, vizinhoDir ? pontes.get(vizinhoDir) : undefined);
    // Na linha média (ex.: 11|21) há o separador entre os quadrantes: a faixa avança mais.
    const cruzaLinhaMedia = (vizinho?: number) =>
      vizinho !== undefined && Math.floor(vizinho / 10) !== Math.floor(numero / 10);
    const classeEsquerda = !ligaEsquerda
      ? 'left-[12%] rounded-l-full'
      : cruzaLinhaMedia(vizinhoEsq)
      ? '-left-[12px]'
      : '-left-[5px]';
    const classeDireita = !ligaDireita
      ? 'right-[12%] rounded-r-full'
      : cruzaLinhaMedia(vizinhoDir)
      ? '-right-[12px]'
      : '-right-[5px]';

    // Base rosa da prótese total / parcial removível, na altura da gengiva.
    const ligaBaseEsq = mesmaPonte(protese, vizinhoEsq ? proteses.get(vizinhoEsq) : undefined);
    const ligaBaseDir = mesmaPonte(protese, vizinhoDir ? proteses.get(vizinhoDir) : undefined);
    const classeBaseEsq = !ligaBaseEsq
      ? 'left-[6%] rounded-l-full'
      : cruzaLinhaMedia(vizinhoEsq)
      ? '-left-[12px]'
      : '-left-[5px]';
    const classeBaseDir = !ligaBaseDir
      ? 'right-[6%] rounded-r-full'
      : cruzaLinhaMedia(vizinhoDir)
      ? '-right-[12px]'
      : '-right-[5px]';

    const outros = outrosProcedimentos(numero);

    const anatomicoComPonte = (
      <div className="relative w-full flex justify-center">
        {protese && (
          <div
            aria-hidden
            title={protese.tipo === 'TOTAL' ? 'Prótese total' : 'Prótese parcial removível'}
            className={`absolute h-[13%] pointer-events-none border-y-2 ${
              isInferior ? 'top-[31%]' : 'top-[56%]'
            } ${classeBaseEsq} ${classeBaseDir}`}
            style={{ backgroundColor: '#fbcfe8', borderColor: COR_STATUS[protese.status] }}
          />
        )}
        {ponte && (
          <div
            aria-hidden
            title="Ponte / prótese fixa"
            className={`absolute h-[12%] pointer-events-none ${
              isInferior ? 'top-[19%]' : 'top-[69%]'
            } ${classeEsquerda} ${classeDireita}`}
            style={{ backgroundColor: COR_STATUS[ponte.status] }}
          />
        )}
        <div className="relative w-full flex justify-center">{diagramaAnatomico}</div>
      </div>
    );

    // Bolinha de "outros procedimentos" e botão de restaurar dente marcado como ausente.
    const indicadoresDoDente = (
      <>
        {outros && (
          <span
            title={`Outros procedimentos no dente ${numero}:\n• ${outros.nomes.join('\n• ')}`}
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: COR_STATUS[outros.status] }}
          />
        )}
        {ausenteComImplante && isMarcadoAusente(numero) && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              restaurarDenteAusente(numero);
            }}
            title={`Restaurar dente ${numero} no mapa`}
            className="text-slate-400 hover:text-blue-700"
          >
            <RotateCcw size={13} />
          </button>
        )}
      </>
    );

    const numeroDoDente = (
      <span className="inline-flex items-center gap-0.5">
        <span
          title={
            ausenteComImplante || dentaduraRealizada ? `Dente ${numero} ausente` : `Dente ${numero}`
          }
          className={`${classeNumero} ${ausenteComImplante || dentaduraRealizada ? 'line-through' : ''}`}
        >
          {isDeciduo ? numero : unidade}
        </span>
        {indicadoresDoDente}
      </span>
    );

    // Uma só linha de números, entre as arcadas: a numeração fica embaixo do dente
    // de cima e o dente de baixo da mesma posição não repete o número. Só repete
    // quando a dentição difere (ex.: decíduo embaixo e permanente em cima).
    const numeroDeCimaDaPosicao = (() => {
      if (!isInferior) return numero;
      const permCima = permNumero >= 40 ? permNumero - 30 : permNumero - 10;
      const decCima = decNumero === null ? null : decNumero >= 80 ? decNumero - 30 : decNumero - 10;
      return numeroAtivoNaPosicao(permCima, decCima);
    })();
    const numeroProprioNaLinha = !isInferior || numeroDeCimaDaPosicao >= 51 !== isDeciduo;

    return (
      <div
        key={numero}
        onContextMenu={abrirMenuContexto}
        className={`flex flex-col items-center w-full py-0.5 baixa:py-0 rounded-md border transition ${
          isDenteSelecionado ? 'bg-slate-200/70 border-slate-300' : 'border-transparent'
        }`}
      >
        {!isInferior ? (
          <>
            {anatomicoComPonte}
            <div className="mt-0.5 w-full flex justify-center">{diagramaOclusal}</div>
            <span className="mt-0.5">{numeroDoDente}</span>
          </>
        ) : (
          <>
            {numeroProprioNaLinha ? (
              <span className="mb-0.5">{numeroDoDente}</span>
            ) : (
              // Sem número próprio: só os avisos (bolinha / restaurar), sem ocupar altura.
              <span className="h-0 overflow-visible -translate-y-2 flex items-center">
                {indicadoresDoDente}
              </span>
            )}
            <div className="mb-0.5 w-full flex justify-center">{diagramaOclusal}</div>
            {anatomicoComPonte}
          </>
        )}
      </div>
    );
  }

  const registrosVisiveis = todosRegistros.filter(
    (r) => !r.procedimento.toLowerCase().includes('dente ausente / removido')
  );

  return (
    <div className="flex flex-col lg:h-full gap-2 baixa:gap-1 w-full lg:overflow-hidden">
      {/* ARCADA DENTÁRIA ÚNICA (dentição decidida por posição, ver numeroAtivoNaPosicao) */}
      <div className="bg-white px-1 pt-1 pb-1 baixa:py-0 w-full shrink-0">
        <div className="w-full flex flex-col space-y-0">
          <div className="w-full grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
            <div className="grid grid-cols-8 gap-0.5 w-full">
              {POS_SUP_DIR.map(({ permNumero, decNumero }) =>
                renderDenteAnatomico(numeroAtivoNaPosicao(permNumero, decNumero), false, permNumero, decNumero)
              )}
            </div>
            <div className="h-12 baixa:h-6 w-px bg-transparent"></div>
            <div className="grid grid-cols-8 gap-0.5 w-full">
              {POS_SUP_ESQ.map(({ permNumero, decNumero }) =>
                renderDenteAnatomico(numeroAtivoNaPosicao(permNumero, decNumero), false, permNumero, decNumero)
              )}
            </div>
          </div>

          <div className="w-full grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
            <div className="grid grid-cols-8 gap-0.5 w-full">
              {POS_INF_DIR.map(({ permNumero, decNumero }) =>
                renderDenteAnatomico(numeroAtivoNaPosicao(permNumero, decNumero), true, permNumero, decNumero)
              )}
            </div>
            <div className="h-12 baixa:h-6 w-px bg-transparent"></div>
            <div className="grid grid-cols-8 gap-0.5 w-full">
              {POS_INF_ESQ.map(({ permNumero, decNumero }) =>
                renderDenteAnatomico(numeroAtivoNaPosicao(permNumero, decNumero), true, permNumero, decNumero)
              )}
            </div>
          </div>
        </div>
      </div>

      {/* FAIXA ABAIXO DA ARCADA: DENTIÇÃO + IDADE + LEGENDA (como a faixa de datas do EasyDental) */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-200 pb-1.5 baixa:pb-0.5 shrink-0">
        <div className="flex items-center gap-1">
          {cronologia.idadeAnos !== null && (
            <span className="text-[14px] text-slate-500">
              Cronologia: {Math.floor(cronologia.idadeAnos)} anos
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[14px] text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-green-600 inline-block"></span> Observado
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block"></span> A realizar
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1e3a8a] inline-block"></span> Realizado
          </span>
        </div>
      </div>

      {/* ÁREA INFERIOR ROLÁVEL INDEPENDENTE (FORMULÁRIO + TABELA DO DENTE) */}
      <div className="flex-1 lg:overflow-y-auto space-y-1.5 pr-0.5">
        <div className="bg-white p-2 baixa:p-1.5 rounded border border-slate-300">
          <div className="flex items-center justify-between gap-2 mb-1.5 baixa:mb-1">
            {mostrarFormulario ? (
              <>
                <span className="text-sm font-bold text-[#0b5461]">
                  {bocaToda
                    ? 'Boca toda'
                    : dentesSelecionados.length === 0
                    ? 'Selecione um dente'
                    : dentesSelecionados.length === 1
                    ? `Dente ${dentesSelecionados.at(0)}`
                    : `Dentes (${dentesSelecionados.length}): ${dentesSelecionados
                        .slice()
                        .sort((a, b) => a - b)
                        .join(', ')}`}
                </span>
                <div className="flex items-center gap-2.5 shrink-0">
                  {!bocaToda && dentesSelecionados.some((d) => !isDenteAusente(d)) && (
                    <button
                      type="button"
                      onClick={() => marcarDentesComoAusentes()}
                      disabled={salvando}
                      title="Marcar ausente"
                      className="text-rose-700 hover:text-rose-900"
                    >
                      <EyeOff size={18} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setFormBocaToda(false);
                      setDentesSelecionados([]);
                      setFacesSelecionadas([]);
                      onSelecionarDenteFocado?.(null);
                    }}
                    title="Limpar seleção"
                    className="text-slate-500 hover:text-slate-800"
                  >
                    <X size={18} />
                  </button>
                </div>
              </>
            ) : (
              <>
                <h3 className="text-[15px] font-semibold text-slate-800">Lançar procedimento / achado</h3>
                <div className="flex items-center gap-2.5 text-[14px]">
                  <span className="text-slate-500">Boca toda:</span>
                  {['Profilaxia', 'Flúor'].map((atalho) => (
                    <button
                      key={atalho}
                      type="button"
                      onClick={() => {
                        const item = catalogoProcedimentos
                          .flatMap((g) => g.itens)
                          .find((i) => ehBocaToda(i) && i.includes(atalho));
                        if (item) setProcedimento(item);
                        setFormBocaToda(true);
                      }}
                      className="font-semibold text-marca-600 hover:underline"
                    >
                      {atalho}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {mostrarFormulario ? (
            <form onSubmit={handleAdicionarProcedimento} className="space-y-1.5 baixa:space-y-1 text-[15px] baixa:text-[13px]">
              {!bocaToda &&
                dentesSelecionados.length === 1 &&
                !isDenteAusente(dentesSelecionados.at(0) || 0) && (
                  <div className="flex flex-wrap gap-1">
                    {TODAS_FACES.map((faceItem) => {
                      const unicoDente = dentesSelecionados.at(0) || 0;
                      const marcada =
                        facesSelecionadas.includes(faceItem) ||
                        facesSelecionadas.includes('Dente Inteiro');
                      return (
                        <button
                          key={faceItem}
                          type="button"
                          onClick={() => toggleFace(unicoDente, faceItem)}
                          className={`px-2.5 py-1 baixa:py-0.5 rounded text-xs font-bold transition ${
                            marcada
                              ? 'bg-marca-600 text-white'
                              : 'bg-white border border-slate-400 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {faceItem}
                        </button>
                      );
                    })}
                  </div>
                )}

              {procedimento !== 'CUSTOM' && (
                <SeletorVisualProcedimentos
                  catalogo={catalogoProcedimentos}
                  procedimentoSelecionado={procedimento}
                  onSelecionar={escolherProcedimento}
                />
              )}

              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-[14px] text-slate-700 truncate"
                  title={procedimento === 'CUSTOM' ? nomePersonalizado : procedimento}
                >
                  {procedimento === 'CUSTOM'
                    ? nomePersonalizado || 'Procedimento personalizado'
                    : procedimento}
                </span>
                <button
                  type="button"
                  onClick={() => setBuscaTextoAberta((v) => !v)}
                  className="shrink-0 text-[13px] font-semibold text-marca-600 hover:underline"
                >
                  {buscaTextoAberta ? 'Ocultar busca' : 'Buscar por nome...'}
                </button>
              </div>

              {buscaTextoAberta && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={buscaProc}
                    onChange={(e) => filtrarProcedimentos(e.target.value)}
                    placeholder="Filtrar procedimento..."
                    className="w-full border border-slate-400 rounded px-2.5 py-1.5 text-[15px] text-slate-900 placeholder:text-slate-500 bg-slate-50 focus:bg-white focus:outline-none focus:border-marca-600"
                  />

                  <select
                    value={procedimento}
                    onChange={(e) => escolherProcedimento(e.target.value)}
                    className="w-full border border-slate-400 rounded px-2 py-1.5 text-[15px] text-slate-900 focus:outline-none focus:border-marca-600"
                  >
                    {catalogoProcedimentos.map((grupo) => {
                      const itensFiltrados = grupo.itens.filter((item) =>
                        item.toLowerCase().includes(buscaProc.toLowerCase())
                      );
                      if (itensFiltrados.length === 0) return null;

                      return (
                        <optgroup key={grupo.especialidade} label={grupo.especialidade}>
                          {itensFiltrados.map((proc) => (
                            <option key={proc} value={proc}>
                              {proc}
                            </option>
                          ))}
                        </optgroup>
                      );
                    })}
                    <option value="CUSTOM">+ Outro procedimento personalizado...</option>
                  </select>
                </div>
              )}

              {procedimento === 'CUSTOM' && (
                <input
                  type="text"
                  required
                  placeholder="Digite o nome exato do procedimento..."
                  value={nomePersonalizado}
                  onChange={(e) => setNomePersonalizado(e.target.value)}
                  className="w-full border border-marca-600 bg-marca-50/30 rounded px-2.5 py-1.5 text-[15px] text-slate-900 placeholder:text-slate-500 focus:outline-none"
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 baixa:gap-1 items-center">
                <div className="sm:col-span-7 grid grid-cols-3 gap-1 p-0.5 bg-slate-100 rounded border border-slate-300">
                  <button
                    type="button"
                    onClick={() => setStatus('OBSERVADO')}
                    className={`flex items-center justify-center gap-1 py-1 baixa:py-0.5 rounded text-xs font-bold transition ${
                      status === 'OBSERVADO'
                        ? 'bg-green-600 text-white'
                        : 'text-slate-700 hover:bg-green-50'
                    }`}
                  >
                    <Eye size={15} /> Observado
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus('PLANEJADO')}
                    className={`flex items-center justify-center gap-1 py-1 baixa:py-0.5 rounded text-xs font-bold transition ${
                      status === 'PLANEJADO'
                        ? 'bg-red-600 text-white'
                        : 'text-slate-700 hover:bg-red-50'
                    }`}
                  >
                    <Clock size={15} /> A Realizar
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus('REALIZADO')}
                    className={`flex items-center justify-center gap-1 py-1 baixa:py-0.5 rounded text-xs font-bold transition ${
                      status === 'REALIZADO'
                        ? 'bg-[#1e3a8a] text-white'
                        : 'text-slate-700 hover:bg-blue-50'
                    }`}
                  >
                    <CheckCircle2 size={15} /> Realizado
                  </button>
                </div>

                <div className="sm:col-span-5 relative">
                  <DollarSign size={16} className="absolute left-2 top-2 baixa:top-1.5 text-slate-500" />
                  <input
                    type="number"
                    step="0.01"
                    disabled={status === 'OBSERVADO'}
                    placeholder={status === 'OBSERVADO' ? 'Sem valor' : 'Valor R$'}
                    value={status === 'OBSERVADO' ? '' : valor}
                    onChange={(e) => setValor(e.target.value)}
                    className="w-full border border-slate-400 rounded pl-6 pr-2 py-1.5 baixa:py-0.5 text-[15px] baixa:text-[13px] text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-marca-600 disabled:bg-slate-100"
                  />
                </div>
              </div>

              {/* Em janela baixa, profissional e botão dividem a mesma linha. */}
              <div className="space-y-1.5 baixa:space-y-0 baixa:flex baixa:gap-1">
                {profissionaisAtivos.length > 1 && (
                  <select
                    value={profissionalId}
                    onChange={(e) => setProfissionalId(e.target.value)}
                    title="Profissional responsável (usado no cálculo de comissões)"
                    className="w-full border border-slate-400 rounded px-2.5 py-1.5 baixa:py-0.5 text-[15px] baixa:text-[13px] text-slate-900 focus:outline-none focus:border-marca-600"
                  >
                    <option value="">
                      Profissional: {profissionaisAtivos.find((p) => p.padrao)?.nome ?? 'padrão'} (padrão)
                    </option>
                    {profissionaisAtivos
                      .filter((p) => !p.padrao)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          Profissional: {p.nome}
                        </option>
                      ))}
                  </select>
                )}

                <button
                  type="submit"
                  disabled={salvando}
                  className="w-full flex items-center justify-center gap-1.5 bg-marca-600 hover:bg-marca-700 text-white py-1.5 baixa:py-1 rounded text-[15px] baixa:text-[13px] font-bold transition disabled:opacity-50"
                >
                  <Plus size={19} />
                  {salvando
                    ? 'Salvando...'
                    : !bocaToda && dentesSelecionados.length > 1
                    ? `Lançar nas ${dentesSelecionados.length} regiões`
                    : 'Adicionar ao Tratamento'}
                </button>
              </div>
            </form>
          ) : (
            <div className="py-2.5 px-4 text-center border border-dashed border-slate-300 rounded text-[14px] text-slate-500">
              Selecione um dente ou face oclusal no mapa acima para lançar um procedimento.
            </div>
          )}
        </div>

        {/* TABELA INFERIOR: HISTÓRICO APENAS DO(S) DENTE(S) SELECIONADO(S) */}
        {(() => {
          const dentesAtivos =
            dentesSelecionados.length > 0
              ? dentesSelecionados
              : denteFocado
              ? [denteFocado]
              : [];

          if (dentesAtivos.length === 0) {
            return (
              <div className="bg-[#f8fafc] rounded border border-dashed border-slate-300 px-3 py-2.5 text-center text-[14px] text-slate-500">
                Clique em um ou mais dentes acima (ou em um procedimento ao lado) para visualizar aqui apenas o histórico do dente selecionado.
              </div>
            );
          }

          const dentesOrdenados = dentesAtivos.slice().sort((a, b) => a - b);
          // Registros de arcada/região ficam guardados num dente só (ex.: 41), mas
          // aparecem no histórico de qualquer dente que cobrem.
          const listaHistoricoDente = registrosVisiveis.filter((r) =>
            (rotuloRegiaoRegistro(r.procedimento)
              ? dentesDaRegiao(r.procedimento, r.numero_dente)
              : [r.numero_dente]
            ).some((d) => dentesOrdenados.includes(d))
          );

          return (
            <div className="bg-white rounded border border-slate-300 overflow-hidden">
              {/* Cabeçalho em forma de aba, como "Boca | Dente 48" no EasyDental */}
              <div className="flex items-end justify-between border-b border-slate-300 bg-[#f4f6f8] px-2 pt-1">
                <span className="px-2.5 py-1 -mb-px bg-white border border-slate-300 border-b-white rounded-t text-[14px] text-slate-800">
                  {dentesOrdenados.length === 1
                    ? `Dente ${dentesOrdenados.at(0)}`
                    : `Dentes ${dentesOrdenados.join(', ')}`}
                  <span className="ml-1 text-slate-500">({listaHistoricoDente.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDentesSelecionados([]);
                    setFacesSelecionadas([]);
                    onSelecionarDenteFocado?.(null);
                  }}
                  className="mb-1 text-[14px] text-slate-500 hover:text-slate-800 hover:underline"
                >
                  Limpar seleção
                </button>
              </div>

              {listaHistoricoDente.length === 0 ? (
                <div className="py-1.5 px-3 text-center text-[14px] text-slate-500">
                  Nenhum procedimento ainda.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 max-h-[180px] overflow-y-auto">
                  {agruparBocaToda(listaHistoricoDente).map(({ reg: item, quantidade }) => {
                    const statusAtual = (item.status || 'PLANEJADO') as StatusClinico;
                    const resumo = extrairResumoProcedimento(item);
                    return (
                      <div
                        key={item.id}
                        onClick={(e) => setMenuProcedimento(posicaoDoClique(e, item))}
                        title="Clique para ver as opções do procedimento"
                        className="px-3 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-[15px] text-slate-800 leading-snug">
                            {resumo.titulo}
                            {quantidade > 1 && <span className="ml-1 text-[13px] text-slate-500">({quantidade}x)</span>}
                            <span className="ml-1.5 text-[14px] text-slate-500">{regiaoDoRegistro(item)}</span>
                          </div>
                          <LinhaStatus reg={item} />
                          <ResumoDetalhes reg={item} />
                        </div>

                        <div
                          className="flex items-center gap-2 shrink-0 text-[14px] text-slate-700"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span>
                            {statusAtual === 'OBSERVADO' ? '—' : formatarMoeda(Number(item.valor || 0))}
                          </span>
                          <BotaoDetalhes reg={item} onAbrir={onAbrirDetalhes} />
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm('Deseja remover este procedimento do prontuário?')) {
                                excluirRegistro(item.id);
                              }
                            }}
                            title="Excluir"
                            className="p-0.5 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-[18px] h-[18px]" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              alterarStatusItem(
                                item,
                                statusAtual === 'REALIZADO' ? 'PLANEJADO' : 'REALIZADO'
                              )
                            }
                            title={statusAtual === 'REALIZADO' ? 'Marcar como A realizar' : 'Marcar como Realizado'}
                            className="p-0.5"
                          >
                            {statusAtual === 'REALIZADO' ? (
                              <CheckSquare className="w-5 h-5 text-blue-700" />
                            ) : (
                              <Square className="w-5 h-5 text-slate-400 hover:text-blue-600" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}
      </div>

      <MenuAcoesProcedimento
        menu={menuProcedimento}
        onFechar={fecharMenuProcedimento}
        onEditar={onEditar}
        onDetalhes={onAbrirDetalhes}
        onStatus={alterarStatusItem}
        onExcluir={(reg) => {
          if (window.confirm('Deseja remover este procedimento do prontuário?')) excluirRegistro(reg.id);
        }}
      />

      <MenuContextoDente
        menu={menuDente}
        onFechar={fecharMenuDente}
        onMarcarAusente={(numero) => marcarDentesComoAusentes([numero])}
        onRestaurar={restaurarDenteAusente}
        onTrocarDenticao={trocarDenticaoPosicao}
      />
    </div>
  );
}
