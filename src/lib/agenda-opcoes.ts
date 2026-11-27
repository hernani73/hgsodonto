export type CategoriaAgendamento = 'paciente' | 'novo_paciente' | 'compromisso';

export interface OpcaoAgendamento {
  id: string;
  label: string;
  categoria: 'paciente' | 'compromisso';
  duracaoPadrao: number;
  corCard: string; // Classes Tailwind para diferenciar na grade
}

export const TIPOS_ATENDIMENTO_PACIENTE: OpcaoAgendamento[] = [
  {
    id: 'avaliacao',
    label: 'Avaliação / 1ª Consulta',
    categoria: 'paciente',
    duracaoPadrao: 30,
    corCard: 'bg-blue-100 border-l-4 border-blue-600 text-blue-900',
  },
  {
    id: 'consulta',
    label: 'Consulta / Procedimento',
    categoria: 'paciente',
    duracaoPadrao: 60,
    corCard: 'bg-emerald-100 border-l-4 border-emerald-600 text-emerald-900',
  },
  {
    id: 'retorno',
    label: 'Retorno / Revisão',
    categoria: 'paciente',
    duracaoPadrao: 20,
    corCard: 'bg-cyan-100 border-l-4 border-cyan-600 text-cyan-900',
  },
  {
    id: 'urgencia',
    label: 'Urgência / Dor',
    categoria: 'paciente',
    duracaoPadrao: 30,
    corCard: 'bg-red-100 border-l-4 border-red-600 text-red-900',
  },
];

export const MOTIVOS_COMPROMISSO: OpcaoAgendamento[] = [
  {
    id: 'atendimento_outra_clinica',
    label: 'Atendimento em outra Clínica',
    categoria: 'compromisso',
    duracaoPadrao: 240,
    corCard: 'bg-amber-100 border-l-4 border-amber-600 text-amber-900',
  },
  {
    id: 'congresso',
    label: 'Congresso',
    categoria: 'compromisso',
    duracaoPadrao: 480,
    corCard: 'bg-purple-100 border-l-4 border-purple-600 text-purple-900',
  },
  {
    id: 'curso',
    label: 'Curso',
    categoria: 'compromisso',
    duracaoPadrao: 240,
    corCard: 'bg-indigo-100 border-l-4 border-indigo-600 text-indigo-900',
  },
  {
    id: 'reuniao',
    label: 'Reunião',
    categoria: 'compromisso',
    duracaoPadrao: 60,
    corCard: 'bg-slate-200 border-l-4 border-slate-600 text-slate-900',
  },
  {
    id: 'outros',
    label: 'Outros',
    categoria: 'compromisso',
    duracaoPadrao: 60,
    corCard: 'bg-gray-200 border-l-4 border-gray-500 text-gray-800',
  },
];
