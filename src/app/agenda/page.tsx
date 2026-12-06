'use client';

import { abrirWhatsApp, urlWhatsApp } from '@/lib/demo';
import { useState, useEffect, useMemo, type Dispatch, type SetStateAction } from 'react';
import { supabase } from '@/lib/supabase';
import {
  type Agendamento,
  type StatusAgendamento,
  HORARIOS_GRADE,
  conflitoDeHorario,
  UNIDADES_INICIAIS,
  formatarDataISO,
  formatarTelefoneWhatsApp,
  horaParaMinutos,
  mensagemAvaliacao,
  mensagemLembrete,
  minutosParaHora,
  ocupaHorario,
  ultimaLinhaDaGrade,
} from '@/lib/agenda';
import { tokenSessao, usePrestadoresAgenda } from '@/lib/gestao';
import { useClinicaAtual } from '@/lib/useClinicaAtual';
import { LINK_AVALIACAO_GOOGLE, linkConfirmacao } from '@/lib/publico';
import { CalendarioFiltros } from '@/components/agenda/CalendarioFiltros';
import { CartaoAgendamento } from '@/components/agenda/CartaoAgendamento';
import { ModalNovoAgendamento } from '@/components/agenda/ModalNovoAgendamento';
import { GradeSemana, diasDaSemana } from '@/components/agenda/GradeSemana';
import { AcaoPorParametro } from '@/components/layout/AcaoPorParametro';
import { AlcaRedimensionar } from '@/components/agenda/AlcaRedimensionar';
import { useRedimensionarAgendamento } from '@/components/agenda/useRedimensionarAgendamento';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Filter,
} from 'lucide-react';

export default function AgendaPage() {
  const clinica = useClinicaAtual();
  const [dataSelecionada, setDataSelecionada] = useState<Date>(() => new Date());
  const [mesCalendario, setMesCalendario] = useState<Date>(() => {
    const hoje = new Date();
    return new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  });

  const [filtrosMobileAbertos, setFiltrosMobileAbertos] = useState(false);
  const [agendamentos, setAgendamentos] = useState<Agendamento[]>([]);
  // Data cujos agendamentos estão na tela; enquanto difere da data selecionada, está carregando.
  const [dataCarregada, setDataCarregada] = useState<string | null>(null);
  const [buscaTexto, setBuscaTexto] = useState('');

  const prestadores = usePrestadoresAgenda();
  // null = todos os prestadores (inclusive nomes antigos que já não estão no cadastro).
  const [selecaoPrestadores, setSelecaoPrestadores] = useState<string[] | null>(null);
  const prestadoresSelecionados = selecaoPrestadores ?? prestadores.map((p) => p.nome);
  const setPrestadoresSelecionados: Dispatch<SetStateAction<string[]>> = (valor) =>
    setSelecaoPrestadores((anterior) =>
      typeof valor === 'function' ? valor(anterior ?? prestadores.map((p) => p.nome)) : valor
    );
  const [unidadesSelecionadas, setUnidadesSelecionadas] = useState<string[]>(UNIDADES_INICIAIS);

  const [modalAberto, setModalAberto] = useState(false);
  const [horaModal, setHoraModal] = useState('09:00');
  // Data do novo agendamento (na visão Semana pode ser outro dia que não o selecionado).
  const [dataModal, setDataModal] = useState<Date>(() => new Date());
  const [visao, setVisao] = useState<'DIA' | 'SEMANA'>('DIA');

  const dataISO = useMemo(() => formatarDataISO(dataSelecionada), [dataSelecionada]);
  const diasSemana = useMemo(() => diasDaSemana(dataSelecionada), [dataSelecionada]);
  // Intervalo carregado: o dia ou a semana (segunda a domingo).
  const inicioISO = visao === 'DIA' ? dataISO : formatarDataISO(diasSemana[0]);
  const fimISO = visao === 'DIA' ? dataISO : formatarDataISO(diasSemana[6]);
  const chaveIntervalo = `${inicioISO}|${fimISO}`;
  const carregando = dataCarregada !== chaveIntervalo;

  async function buscarAgendamentos(inicio: string, fim: string): Promise<Agendamento[]> {
    const { data: itens, error } = await supabase
      .from('agendamentos')
      .select('*, pacientes ( telefone, foto_url, email )')
      .gte('data', inicio)
      .lte('data', fim)
      .order('data', { ascending: true })
      .order('hora_inicio', { ascending: true });
    return !error && itens ? (itens as Agendamento[]) : [];
  }

  // Recarrega o intervalo atual (após confirmar, salvar ou excluir).
  async function carregarAgendamentos() {
    const chave = chaveIntervalo;
    const itens = await buscarAgendamentos(inicioISO, fimISO);
    setAgendamentos(itens);
    setDataCarregada(chave);
  }

  useEffect(() => {
    let ativo = true;
    buscarAgendamentos(inicioISO, fimISO).then((itens) => {
      if (!ativo) return; // o usuário já trocou de data ou de visão
      setAgendamentos(itens);
      setDataCarregada(`${inicioISO}|${fimISO}`);
    });
    return () => {
      ativo = false;
    };
  }, [inicioISO, fimISO]);

  function selecionarDia(novaData: Date) {
    setDataSelecionada(novaData);
    setMesCalendario(new Date(novaData.getFullYear(), novaData.getMonth(), 1));
    setFiltrosMobileAbertos(false);
  }

  function navegarDias(delta: number) {
    const nova = new Date(dataSelecionada);
    nova.setDate(nova.getDate() + (visao === 'SEMANA' ? delta * 7 : delta));
    selecionarDia(nova);
  }

  function abrirNovoHorario(hora: string, data: Date = dataSelecionada) {
    setHoraModal(hora);
    setDataModal(data);
    setModalAberto(true);
  }

  function abrirDia(data: Date) {
    selecionarDia(data);
    setVisao('DIA');
  }

  async function enviarLembreteWhatsApp(item: Agendamento) {
    const telBruto = item.pacientes?.telefone;
    if (!telBruto) return;

    const telFormatado = formatarTelefoneWhatsApp(telBruto);
    if (!telFormatado) return;

    // A mensagem leva o link para o paciente confirmar ou desmarcar sozinho.
    // A consulta só vira "Confirmado" quando ele responder pelo link (ou a equipe marcar).
    const link = item.confirmacao_token ? linkConfirmacao(item.confirmacao_token) : null;
    const mensagem = mensagemLembrete(item, link);

    abrirWhatsApp(urlWhatsApp(telFormatado, mensagem));

    const { error } = await supabase
      .from('agendamentos')
      .update({ lembrete_enviado_em: new Date().toISOString(), lembrete_canal: 'WHATSAPP' })
      .eq('id', item.id);
    if (!error) carregarAgendamentos();
  }

  function pedirAvaliacaoWhatsApp(item: Agendamento) {
    const telFormatado = formatarTelefoneWhatsApp(item.pacientes?.telefone ?? '');
    if (!telFormatado || !clinica) return;
    const mensagem = mensagemAvaliacao(item, clinica.nome, LINK_AVALIACAO_GOOGLE);
    abrirWhatsApp(urlWhatsApp(telFormatado, mensagem));
  }

  async function enviarLembreteEmail(item: Agendamento) {
    const token = await tokenSessao();
    if (!token) return;
    const resp = await fetch('/api/lembretes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ agendamentoId: item.id }),
    });
    const corpo = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      alert('Não foi possível enviar o e-mail: ' + (corpo.erro || resp.statusText));
      return;
    }
    alert(`Lembrete enviado para ${item.pacientes?.email}.`);
    carregarAgendamentos();
  }

  async function alterarStatus(item: Agendamento, status: StatusAgendamento) {
    const alteracoes: Partial<Agendamento> = { status };
    if (status === 'CONFIRMADO') {
      alteracoes.confirmado_em = new Date().toISOString();
      alteracoes.confirmado_por = 'EQUIPE';
    }
    const { error } = await supabase.from('agendamentos').update(alteracoes).eq('id', item.id);
    if (error) {
      alert('Erro ao alterar status: ' + error.message);
      return;
    }
    carregarAgendamentos();
  }

  async function excluirAgendamento(item: Agendamento) {
    const confirmar = window.confirm(
      `Cancelar o agendamento de "${item.paciente_nome}" às ${item.hora_inicio.slice(0, 5)}?`
    );
    if (!confirmar) return;
    const { error } = await supabase.from('agendamentos').delete().eq('id', item.id);
    if (!error) {
      carregarAgendamentos();
    }
  }

  async function alterarDuracao(item: Agendamento, duracao: number) {
    const conflito = conflitoDeHorario(item, duracao, agendamentos);
    if (
      conflito &&
      !window.confirm(
        `Com ${duracao} min, "${item.paciente_nome}" passa a coincidir com "${conflito.paciente_nome}" (${conflito.hora_inicio.slice(0, 5)}). Deseja manter assim mesmo?`
      )
    ) {
      return;
    }
    // Mostra a nova duração na hora; se o banco recusar, a recarga desfaz.
    setAgendamentos((lista) =>
      lista.map((ag) => (ag.id === item.id ? { ...ag, duracao_minutos: duracao } : ag))
    );
    const { error } = await supabase
      .from('agendamentos')
      .update({ duracao_minutos: duracao })
      .eq('id', item.id);
    if (error) alert('Erro ao alterar a duração: ' + error.message);
    carregarAgendamentos();
  }

  const redimensionar = useRedimensionarAgendamento(alterarDuracao);

  const agendamentosFiltrados = useMemo(() => {
    return agendamentos.filter((ag) => {
      if (visao === 'DIA' && ag.data !== dataISO) return false;
      const matchPrestador =
        selecaoPrestadores === null ||
        selecaoPrestadores.length === 0 ||
        selecaoPrestadores.includes(ag.prestador);
      const matchUnidade =
        unidadesSelecionadas.length === 0 || unidadesSelecionadas.includes(ag.unidade);
      const matchTexto =
        !buscaTexto.trim() ||
        ag.paciente_nome.toLowerCase().includes(buscaTexto.toLowerCase()) ||
        ag.procedimento.toLowerCase().includes(buscaTexto.toLowerCase());

      return matchPrestador && matchUnidade && matchTexto;
    });
  }, [agendamentos, selecaoPrestadores, unidadesSelecionadas, buscaTexto, visao, dataISO]);

  // Durante o arraste da borda, a grade mostra a duração nova antes de salvar.
  const agendamentosNaGrade = redimensionar.comPrevia(agendamentosFiltrados);

  // Pendências do dia: consultas sem confirmação e desmarcadas pelo paciente.
  const pendencias = useMemo(() => {
    const consultas = agendamentosFiltrados.filter((ag) => !ag.procedimento.startsWith('COMPROMISSO'));
    return {
      semConfirmacao: consultas.filter((ag) => ag.status === 'AGENDADO').length,
      semLembrete: consultas.filter((ag) => ag.status === 'AGENDADO' && !ag.lembrete_enviado_em).length,
      desmarcados: consultas.filter((ag) => ag.status === 'DESMARCADO').length,
    };
  }, [agendamentosFiltrados]);

  const dataFormatadaCabecalho = useMemo(() => {
    if (visao === 'SEMANA') {
      const [ini, fim] = [diasSemana[0], diasSemana[6]];
      const fimTexto = fim.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
      const iniTexto =
        ini.getMonth() === fim.getMonth()
          ? String(ini.getDate())
          : ini.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
      return `Semana de ${iniTexto} a ${fimTexto}`;
    }
    return dataSelecionada.toLocaleDateString('pt-BR', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }, [dataSelecionada, visao, diasSemana]);
  return (
    <div className="flex flex-col lg:flex-row bg-white min-h-full">
      <AcaoPorParametro onAcao={() => abrirNovoHorario('09:00')} />
      <div className="lg:hidden bg-slate-50 border-b border-slate-200 p-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setFiltrosMobileAbertos((prev) => !prev)}
          className="inline-flex items-center gap-1.5 bg-white border border-slate-300 text-slate-700 text-xs font-bold px-3 py-2 rounded-lg shadow-2xs"
        >
          <Filter size={18} className="text-marca-700" />
          {filtrosMobileAbertos ? 'Ocultar Calendário' : 'Calendário e Filtros'}
        </button>

        <button
          type="button"
          onClick={() => abrirNovoHorario('09:00')}
          className="inline-flex items-center gap-1 bg-marca-600 hover:bg-marca-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg shadow-xs transition"
        >
          <Plus size={19} /> Novo Agendamento
        </button>
      </div>

      <CalendarioFiltros
        dataISO={dataISO}
        mesCalendario={mesCalendario}
        setMesCalendario={setMesCalendario}
        onSelecionarDia={selecionarDia}
        onAgendar={() => abrirNovoHorario('09:00')}
        visivelMobile={filtrosMobileAbertos}
        prestadores={prestadores}
        prestadoresSelecionados={prestadoresSelecionados}
        setPrestadoresSelecionados={setPrestadoresSelecionados}
        unidadesSelecionadas={unidadesSelecionadas}
        setUnidadesSelecionadas={setUnidadesSelecionadas}
      />
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="bg-white border-b border-slate-200 px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => selecionarDia(new Date())}
              className="text-xs font-semibold text-slate-700 border border-slate-300 hover:bg-slate-50 px-3 py-1.5 rounded-lg transition"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => navegarDias(-1)}
              className="p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 rounded-lg transition"
              title={visao === 'SEMANA' ? 'Semana anterior' : 'Dia anterior'}
            >
              <ChevronLeft size={21} />
            </button>
            <button
              type="button"
              onClick={() => navegarDias(1)}
              className="p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 rounded-lg transition"
              title={visao === 'SEMANA' ? 'Próxima semana' : 'Próximo dia'}
            >
              <ChevronRight size={21} />
            </button>
          </div>

          <h2 className={`text-sm sm:text-base font-semibold text-slate-800 ${visao === 'DIA' ? 'capitalize' : ''}`}>
            {dataFormatadaCabecalho}
          </h2>

          <div className="flex items-center gap-2 ml-auto w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search size={18} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={buscaTexto}
                onChange={(e) => setBuscaTexto(e.target.value)}
                placeholder="Filtrar agendamentos..."
                className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:bg-white focus:border-marca-400"
              />
            </div>
            <div className="flex p-0.5 rounded-lg bg-slate-100 text-xs font-semibold">
              {(['DIA', 'SEMANA'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVisao(v)}
                  className={`px-3 py-1 rounded-md transition ${
                    visao === v ? 'bg-white text-marca-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {v === 'DIA' ? 'Dia' : 'Semana'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-slate-50/70 border-b border-slate-200 px-4 py-1.5 flex flex-wrap items-center gap-2 text-[13px]">
          <span className="font-semibold text-slate-600">{agendamentosFiltrados.length} agendamento(s)</span>
          {pendencias.semConfirmacao > 0 && (
            <span
              className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-semibold"
              title={`${pendencias.semLembrete} ainda sem lembrete enviado`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              {pendencias.semConfirmacao} sem confirmação
            </span>
          )}
          {pendencias.desmarcados > 0 && (
            <span className="inline-flex items-center gap-1 bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
              {pendencias.desmarcados} desmarcado(s)
            </span>
          )}
        </div>
        {visao === 'SEMANA' ? (
          carregando ? (
            <div className="p-8 text-center text-sm text-slate-400">Carregando semana...</div>
          ) : (
            <GradeSemana
              dataSelecionada={dataSelecionada}
              agendamentos={agendamentosNaGrade}
              onAbrirDia={abrirDia}
              onNovoHorario={(data, hora) => abrirNovoHorario(hora, data)}
              onRedimensionar={redimensionar.iniciar}
              arrastandoId={redimensionar.arrastandoId}
            />
          )
        ) : (
        <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
          {carregando ? (
            <div className="p-8 text-center text-sm text-slate-400">Carregando agenda...</div>
          ) : (
            HORARIOS_GRADE.map((hora) => {
              const minAtual = horaParaMinutos(hora);

              const itensIniciando = agendamentosNaGrade.filter(
                (ag) => ag.hora_inicio.slice(0, 5) === hora
              );

              const itensEmAndamento = agendamentosNaGrade.filter((ag) => {
                if (!ocupaHorario(ag)) return false;
                const inicio = horaParaMinutos(ag.hora_inicio);
                const fim = inicio + (ag.duracao_minutos || 30);
                return minAtual > inicio && minAtual < fim;
              });

              const horarioOcupado = itensIniciando.some(ocupaHorario) || itensEmAndamento.length > 0;

              // A alça de arrastar fica na linha onde o agendamento termina.
              const alcaSeTermina = (ag: Agendamento) =>
                ocupaHorario(ag) && ultimaLinhaDaGrade(ag) === hora ? (
                  <AlcaRedimensionar
                    onPointerDown={(e) => redimensionar.iniciar(ag, e)}
                    ativa={redimensionar.arrastandoId === ag.id}
                  />
                ) : null;

              return (
                <div
                  key={hora}
                  data-linha-hora={hora}
                  data-linha-data={dataISO}
                  className="flex min-h-[48px] group hover:bg-slate-50/80"
                >
                  <div className="w-14 sm:w-16 shrink-0 border-r border-slate-200 bg-slate-50/60 px-2 py-3 text-right text-xs font-semibold text-slate-500">
                    {hora}
                  </div>

                  <div
                    onClick={() => {
                      if (!horarioOcupado) abrirNovoHorario(hora);
                    }}
                    className={`flex-1 p-1.5 flex flex-col gap-1.5 relative ${
                      horarioOcupado ? 'cursor-default' : 'cursor-pointer'
                    }`}
                  >
                    {itensIniciando.map((item) => (
                      <CartaoAgendamento
                        key={item.id}
                        item={item}
                        onWhatsApp={enviarLembreteWhatsApp}
                        onEmail={enviarLembreteEmail}
                        onPedirAvaliacao={LINK_AVALIACAO_GOOGLE && clinica?.principal ? pedirAvaliacaoWhatsApp : undefined}
                        onAlterarStatus={alterarStatus}
                        onExcluir={excluirAgendamento}
                        alca={alcaSeTermina(item)}
                      />
                    ))}

                    {itensEmAndamento.map((item) => {
                      const ehCompromisso = item.procedimento.startsWith('COMPROMISSO');
                      const horaFim = minutosParaHora(
                        horaParaMinutos(item.hora_inicio) + (item.duracao_minutos || 30)
                      );

                      return (
                        <div
                          key={`${item.id}-${hora}`}
                          style={{ backgroundColor: item.cor || '#fef08a' }}
                          className={`relative group/alca rounded-md px-3 py-1 border opacity-75 flex items-center justify-between text-[13px] text-slate-800 ${
                            ehCompromisso
                              ? 'border-l-4 border-l-slate-700 border-dashed border-black/20'
                              : 'border-dashed border-black/15'
                          }`}
                        >
                          <span className="font-medium truncate">
                            ↳ Continuação: <strong>{item.paciente_nome}</strong> (até {horaFim})
                          </span>
                          <span className="text-[12px] uppercase font-bold tracking-wide text-slate-600 shrink-0 ml-2">
                            Ocupado
                          </span>
                          {alcaSeTermina(item)}
                        </div>
                      );
                    })}

                    {!horarioOcupado && (
                      <div className="opacity-70 lg:opacity-0 lg:group-hover:opacity-100 text-[13px] text-marca-600 font-medium px-2 py-1.5 flex items-center gap-1 transition-opacity">
                        <Plus size={16} /> Toque para agendar às {hora}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
        )}
      </div>
      {modalAberto && (
        <ModalNovoAgendamento
          data={dataModal}
          dataISO={formatarDataISO(dataModal)}
          horaInicial={horaModal}
          agendamentosDoDia={agendamentos.filter(
            (ag) => ag.data === formatarDataISO(dataModal) && ocupaHorario(ag)
          )}
          prestadores={prestadores}
          onFechar={() => setModalAberto(false)}
          onSalvo={() => {
            setModalAberto(false);
            carregarAgendamentos();
          }}
        />
      )}
    </div>
  );
}
