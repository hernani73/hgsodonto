// Tipos, opções e utilitários da agenda.

export type StatusAgendamento = 'AGENDADO' | 'CONFIRMADO' | 'ATENDIDO' | 'FALTOU' | 'DESMARCADO';

export const ROTULO_STATUS_AGENDAMENTO: Record<StatusAgendamento, string> = {
  AGENDADO: 'Agendado',
  CONFIRMADO: 'Confirmado',
  ATENDIDO: 'Atendido',
  FALTOU: 'Faltou',
  DESMARCADO: 'Desmarcado',
};

/** Agendamento desmarcado não ocupa o horário na grade. */
export function ocupaHorario(ag: Pick<Agendamento, 'status'>): boolean {
  return ag.status !== 'DESMARCADO';
}

/** Texto do lembrete de consulta (WhatsApp e e-mail). */
export function mensagemLembrete(
  ag: Pick<Agendamento, 'paciente_nome' | 'data' | 'hora_inicio' | 'prestador' | 'unidade'>,
  link?: string | null
): string {
  const primeiroNome = ag.paciente_nome.split(' ')[0];
  const dataBR = new Date(`${ag.data}T12:00:00`).toLocaleDateString('pt-BR');
  const hora = ag.hora_inicio.slice(0, 5);
  const base = `Olá ${primeiroNome}, lembramos da sua consulta odontológica com ${ag.prestador} no dia ${dataBR} às ${hora} (${ag.unidade}).`;
  return link
    ? `${base} Por favor, confirme ou desmarque pelo link: ${link}`
    : `${base} Podemos confirmar sua presença?`;
}

/** Texto do pedido de avaliação no Google, enviado depois do atendimento. */
export function mensagemAvaliacao(
  ag: Pick<Agendamento, 'paciente_nome'>,
  nomeClinica: string,
  link: string
): string {
  const primeiroNome = ag.paciente_nome.split(' ')[0];
  return (
    `Olá ${primeiroNome}! Aqui é da ${nomeClinica} 😊 ` +
    `Obrigado por confiar em nós. Se puder, conte como foi o seu atendimento no Google, ` +
    `leva menos de 1 minuto e ajuda outras pessoas a nos encontrarem: ${link}`
  );
}

export interface Agendamento {
  id: string;
  data: string;
  hora_inicio: string;
  duracao_minutos: number;
  paciente_id?: string | null;
  paciente_nome: string;
  procedimento: string;
  prestador: string;
  unidade: string;
  status: StatusAgendamento;
  cor?: string;
  confirmacao_token?: string | null;
  lembrete_enviado_em?: string | null;
  lembrete_canal?: string | null;
  confirmado_em?: string | null;
  /** 'PACIENTE' (pelo link) ou 'EQUIPE'. */
  confirmado_por?: string | null;
  pacientes?: {
    telefone?: string | null;
    foto_url?: string | null;
    email?: string | null;
  } | null;
}

export interface PacienteResumo {
  id: string;
  nome: string;
  telefone?: string | null;
  cpf?: string | null;
  foto_url?: string | null;
}

export const PRESTADORES_INICIAIS = [
  { nome: 'Dr. Hernani', cor: '#facc15' },
];

export const UNIDADES_INICIAIS = ['Clínica Principal', 'Jardim Nova Manchest'];

export const OPCOES_PACIENTE = [
  { label: 'Avaliação / Consulta', duracao: 30, cor: '#facc15' },
  { label: 'Procedimento / Tratamento', duracao: 60, cor: '#86efac' },
  { label: 'Retorno / Revisão', duracao: 30, cor: '#67e8f9' },
  { label: 'Urgência / Dor', duracao: 30, cor: '#fca5a5' },
  { label: 'Manutenção Ortodôntica', duracao: 30, cor: '#d8b4fe' },
  { label: 'Profilaxia / Limpeza', duracao: 45, cor: '#5eead4' },
];

export const OPCOES_COMPROMISSO = [
  { label: 'Atendimento em outra Clínica', duracao: 240, cor: '#fed7aa' },
  { label: 'Congresso', duracao: 480, cor: '#e9d5ff' },
  { label: 'Curso', duracao: 240, cor: '#c7d2fe' },
  { label: 'Reunião', duracao: 60, cor: '#e2e8f0' },
  { label: 'Outros', duracao: 60, cor: '#f1f5f9' },
];

export const HORARIOS_GRADE = [
  '08:00', '08:30', '09:00', '09:30', '10:00', '10:30',
  '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
  '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
  '17:00', '17:30', '18:00', '18:30', '19:00',
];

export const DIAS_SEMANA_CURTO = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
export const MESES_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

export function formatarDataISO(date: Date): string {
  const ano = date.getFullYear();
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  const dia = String(date.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function horaParaMinutos(horaStr: string): number {
  const [h, m] = horaStr.slice(0, 5).split(':').map(Number);
  return h * 60 + m;
}

export function minutosParaHora(totalMinutos: number): string {
  const h = String(Math.floor(totalMinutos / 60)).padStart(2, '0');
  const m = String(totalMinutos % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function formatarTelefoneWhatsApp(telefone: string): string {
  const apenasNumeros = telefone.replace(/\D/g, '').replace(/^0+/, '');
  if (!apenasNumeros) return '';
  return apenasNumeros.startsWith('55') ? apenasNumeros : `55${apenasNumeros}`;
}

/**
 * Nova duração ao arrastar a borda de baixo de um agendamento até a linha `horaLinha`
 * da grade: o agendamento passa a terminar no fim dessa linha. Nunca fica menor que
 * a primeira linha (o fim da linha onde ele começa).
 */
export function duracaoAteLinha(horaInicio: string, horaLinha: string, minutosLinha = 30): number {
  const inicio = horaParaMinutos(horaInicio);
  const fimLinha = horaParaMinutos(horaLinha) + minutosLinha;
  const fimMinimo = inicio - (inicio % minutosLinha) + minutosLinha;
  return Math.max(fimLinha, fimMinimo) - inicio;
}

/** Outro agendamento do mesmo prestador, no mesmo dia, que se sobrepõe ao intervalo. */
export function conflitoDeHorario(
  ag: Pick<Agendamento, 'id' | 'data' | 'prestador' | 'hora_inicio'>,
  duracao: number,
  outros: Agendamento[]
): Agendamento | undefined {
  const inicio = horaParaMinutos(ag.hora_inicio);
  const fim = inicio + duracao;
  return outros.find((o) => {
    if (o.id === ag.id || o.data !== ag.data || o.prestador !== ag.prestador) return false;
    if (!ocupaHorario(o)) return false;
    const oInicio = horaParaMinutos(o.hora_inicio);
    const oFim = oInicio + (o.duracao_minutos || 30);
    return inicio < oFim && fim > oInicio;
  });
}

/**
 * Linha da grade onde o agendamento termina (onde fica a borda que se arrasta).
 * Respeita os limites da grade, como a própria tela.
 */
export function ultimaLinhaDaGrade(
  ag: Pick<Agendamento, 'hora_inicio' | 'duracao_minutos'>,
  minutosLinha = 30
): string {
  const fim = horaParaMinutos(ag.hora_inicio) + (ag.duracao_minutos || 30);
  const ultima = fim - 1 - ((fim - 1) % minutosLinha);
  const primeiraGrade = horaParaMinutos(HORARIOS_GRADE[0]);
  const ultimaGrade = horaParaMinutos(HORARIOS_GRADE[HORARIOS_GRADE.length - 1]);
  return minutosParaHora(Math.min(Math.max(ultima, primeiraGrade), ultimaGrade));
}
