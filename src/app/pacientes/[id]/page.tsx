'use client';

import { useEffect, useState, useCallback, useRef, Suspense } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { clinicaAtualId } from '@/lib/clinica';
import { comprimirImagem } from '@/lib/comprimirImagem';
import { calcularIdade } from '@/lib/prontuario';
import { HistoricoProcedimentos } from '@/components/prontuario/HistoricoProcedimentos';
import type { StatusProcedimento } from '@/components/prontuario/MenuAcoesProcedimento';
import {
  AbaDadosCadastrais,
  type FormDadosPaciente,
} from '@/components/prontuario/AbaDadosCadastrais';
import { ModalFotoAmpliada } from '@/components/prontuario/ModalFotoAmpliada';
import { ModalEditarProcedimento } from '@/components/prontuario/ModalEditarProcedimento';
import { ModalDetalhesProcedimento } from '@/components/prontuario/ModalDetalhesProcedimento';
import { tipoDetalhe } from '@/lib/detalhesClinicos';
import { Paciente, OdontogramaRegistro, ExameIdoc } from '@/types/database';
import { OdontogramaSVG } from '@/components/odontograma/OdontogramaSVG';
import { FinanceiroPaciente } from '@/components/financeiro/FinanceiroPaciente';
import { VisualizadorIdoc } from '@/components/exames/VisualizadorIdoc';
import { GeradorDocumentos } from '@/components/documentos/GeradorDocumentos';
import { AbaAnamnese } from '@/components/prontuario/AbaAnamnese';
import { AbaOrcamentos } from '@/components/orcamentos/AbaOrcamentos';
import { AbaAutorizacoes } from '@/components/autorizacoes/AbaAutorizacoes';
import { AbaHistorico } from '@/components/prontuario/AbaHistorico';
import { type Anamnese, alertasDaAnamnese, anamneseDesatualizada, moeda } from '@/lib/gestao';
import { formatarCPF, formatarTelefone } from '@/lib/cpf';
import {
  AlertTriangle,
  User,
  Camera,
  Printer,
  DollarSign,
  Eye,
  Trash2,
  Image as ImageIcon,
  Plus,
  ChevronLeft,
  FileImage,
  ScanLine,
} from 'lucide-react';
import { ImgPrivada } from '@/components/ArquivoPrivado';
import { useRecorteFoto } from '@/components/RecorteFoto';

const ABAS = [
  { id: 'odontograma', rotulo: 'Tratamento' },
  { id: 'anamnese', rotulo: 'Anamnese' },
  { id: 'orcamentos', rotulo: 'Orçamentos' },
  { id: 'autorizacoes', rotulo: 'Autorizações' },
  { id: 'financeiro', rotulo: 'Financeiro' },
  { id: 'exames', rotulo: 'Exames (iDoc)' },
  { id: 'documentos', rotulo: 'Documentos' },
  { id: 'dados', rotulo: 'Dados Cadastrais' },
  { id: 'historico', rotulo: 'Histórico' },
] as const;

type AbaProntuario = (typeof ABAS)[number]['id'];

function ConteudoProntuario() {
  const params = useParams();
  const pacienteId = params.id as string;

  const inputCameraRef = useRef<HTMLInputElement | null>(null);
  const inputGaleriaRef = useRef<HTMLInputElement | null>(null);
  // Atalho "Fotografar exame": a foto vai para o formulário da aba Exames.
  const inputExameRef = useRef<HTMLInputElement | null>(null);
  const [fotoExame, setFotoExame] = useState<File | null>(null);
  // Atalho "Adquirir imagem": abre a janela dentro da aba Exames.
  const [pedirAdquirir, setPedirAdquirir] = useState(false);
  const { recortarAutomatico, modalRecorte } = useRecorteFoto();
  const menuFotoRef = useRef<HTMLDivElement | null>(null);

  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const [registrosOdonto, setRegistrosOdonto] = useState<OdontogramaRegistro[]>([]);
  const [examesIdoc, setExamesIdoc] = useState<ExameIdoc[]>([]);
  // undefined = tabela de anamnese indisponível (migration não rodada); null = não preenchida.
  const [anamnese, setAnamnese] = useState<Anamnese | null | undefined>(undefined);
  const [totalPago, setTotalPago] = useState(0);
  const [abaAtiva, setAbaAtiva] = useState<AbaProntuario>('odontograma');
  const [denteFocado, setDenteFocado] = useState<number | null>(null);
  const [registroEditando, setRegistroEditando] = useState<OdontogramaRegistro | null>(null);
  // Procedimento com o submenu Endodontia/Implantodontia aberto.
  const [registroDetalhes, setRegistroDetalhes] = useState<OdontogramaRegistro | null>(null);
  const tipoDetalheAberto = registroDetalhes ? tipoDetalhe(registroDetalhes.procedimento) : null;
  const [loading, setLoading] = useState(true);
  const [enviandoFoto, setEnviandoFoto] = useState(false);

  const [menuFotoAberto, setMenuFotoAberto] = useState(false);
  const [fotoAmpliadaAberta, setFotoAmpliadaAberta] = useState(false);
  const [erroCarregarFoto, setErroCarregarFoto] = useState(false);

  const [editandoDados, setEditandoDados] = useState(false);
  const [salvandoDados, setSalvandoDados] = useState(false);
  const [formDados, setFormDados] = useState<FormDadosPaciente>({
    nome: '',
    cpf: '',
    telefone: '',
    data_nascimento: '',
    profissao: '',
    endereco: '',
    alergias: '',
    email: '',
    convenio_id: '',
  });

  const buscarDados = useCallback(async () => {
    return Promise.all([
      supabase.from('pacientes').select('*').eq('id', pacienteId).single(),
      supabase
        .from('odontograma_registros')
        .select('*')
        .eq('paciente_id', pacienteId)
        .order('criado_em', { ascending: false }),
      supabase
        .from('exames_idoc')
        .select('*')
        .eq('paciente_id', pacienteId)
        .order('data_exame', { ascending: false }),
      supabase.from('anamneses').select('*').eq('paciente_id', pacienteId).maybeSingle(),
      supabase.from('paciente_pagamentos').select('valor').eq('paciente_id', pacienteId),
    ]);
  }, [pacienteId]);

  const aplicarDados = useCallback(
    ([resPaciente, resOdonto, resExames, resAnamnese, resPagamentos]: Awaited<
      ReturnType<typeof buscarDados>
    >) => {
      if (resPaciente.data) {
        setPaciente(resPaciente.data);
        setErroCarregarFoto(false);
        setFormDados({
          nome: resPaciente.data.nome || '',
          cpf: resPaciente.data.cpf || '',
          telefone: resPaciente.data.telefone || '',
          data_nascimento: resPaciente.data.data_nascimento || '',
          profissao: resPaciente.data.profissao || '',
          endereco: resPaciente.data.endereco || '',
          alergias: resPaciente.data.alergias || '',
          email: resPaciente.data.email || '',
          convenio_id: resPaciente.data.convenio_id || '',
        });
      }
      if (resOdonto.data) setRegistrosOdonto(resOdonto.data);
      if (resExames.data) setExamesIdoc(resExames.data);
      setAnamnese(resAnamnese.error ? undefined : ((resAnamnese.data as Anamnese | null) ?? null));
      setTotalPago(
        (resPagamentos.data ?? []).reduce((s, p: { valor: number }) => s + Number(p.valor || 0), 0)
      );
      setLoading(false);
    },
    []
  );

  const carregarDados = useCallback(async () => {
    if (!pacienteId) return;
    aplicarDados(await buscarDados());
  }, [pacienteId, buscarDados, aplicarDados]);

  useEffect(() => {
    if (!pacienteId) return;
    let ativo = true;
    buscarDados().then((res) => {
      if (ativo) aplicarDados(res);
    });
    return () => {
      ativo = false;
    };
  }, [pacienteId, buscarDados, aplicarDados]);

  useEffect(() => {
    function handleClickFora(event: MouseEvent) {
      if (menuFotoRef.current && !menuFotoRef.current.contains(event.target as Node)) {
        setMenuFotoAberto(false);
      }
    }
    if (menuFotoAberto) {
      document.addEventListener('mousedown', handleClickFora);
    }
    return () => document.removeEventListener('mousedown', handleClickFora);
  }, [menuFotoAberto]);
  async function handleAtualizarFotoDireto(e: React.ChangeEvent<HTMLInputElement>) {
    const original = e.target.files?.item(0);
    e.target.value = '';
    if (!original || !paciente) return;

    setMenuFotoAberto(false);
    const { arquivo: file } = await recortarAutomatico(original, 'ROSTO');
    setEnviandoFoto(true);

    const fotoAnteriorUrl = paciente.foto_url;

    let arquivoParaEnviar: File = file;
    try {
      arquivoParaEnviar = await comprimirImagem(file);
    } catch {
      arquivoParaEnviar = file;
    }

    const clinicaId = await clinicaAtualId();
    if (!clinicaId) {
      alert('Clínica não encontrada. Recarregue a página.');
      setEnviandoFoto(false);
      return;
    }
    const nomeArquivo = `${clinicaId}/${paciente.id}_${Date.now()}.jpg`;

    const { error: uploadError } = await supabase.storage
      .from('fotos_pacientes')
      .upload(nomeArquivo, arquivoParaEnviar, {
        contentType: 'image/jpeg',
        upsert: true,
      });

    if (uploadError) {
      alert('Erro ao enviar foto: ' + uploadError.message);
      setEnviandoFoto(false);
      return;
    }

    const { data: publicUrlData } = supabase.storage
      .from('fotos_pacientes')
      .getPublicUrl(nomeArquivo);

    await supabase
      .from('pacientes')
      .update({ foto_url: publicUrlData.publicUrl })
      .eq('id', paciente.id);

    if (fotoAnteriorUrl && fotoAnteriorUrl.includes('/fotos_pacientes/')) {
      const nomeAntigo = fotoAnteriorUrl.split('/fotos_pacientes/').pop();
      if (nomeAntigo) {
        await supabase.storage.from('fotos_pacientes').remove([nomeAntigo]);
      }
    }

    setEnviandoFoto(false);
    carregarDados();
  }

  async function handleRemoverFoto() {
    if (!paciente || !paciente.foto_url) return;

    setMenuFotoAberto(false);
    setFotoAmpliadaAberta(false);
    setEnviandoFoto(true);

    const urlAntiga = paciente.foto_url;

    const { error } = await supabase
      .from('pacientes')
      .update({ foto_url: null })
      .eq('id', paciente.id);

    if (error) {
      alert('Erro ao remover foto: ' + error.message);
      setEnviandoFoto(false);
      return;
    }

    if (urlAntiga.includes('/fotos_pacientes/')) {
      const nomeAntigo = urlAntiga.split('/fotos_pacientes/').pop();
      if (nomeAntigo) {
        await supabase.storage.from('fotos_pacientes').remove([nomeAntigo]);
      }
    }

    setEnviandoFoto(false);
    carregarDados();
  }

  async function handleSalvarDadosCadastrais(e: React.FormEvent) {
    e.preventDefault();
    if (!paciente || !formDados.nome.trim()) return;

    setSalvandoDados(true);

    const cpfApenasDigitos = formDados.cpf.replace(/\D/g, '');

    // convenio_id só vai no update quando muda (a coluna vem da migration 20261122).
    const extras: { convenio_id?: string | null } = {};
    if (formDados.convenio_id !== (paciente.convenio_id ?? '')) {
      extras.convenio_id = formDados.convenio_id || null;
    }

    const { error } = await supabase
      .from('pacientes')
      .update({
        ...extras,
        email: formDados.email.trim() || null,
        nome: formDados.nome.trim(),
        cpf: cpfApenasDigitos || null,
        telefone: formDados.telefone.trim() || null,
        data_nascimento: formDados.data_nascimento || null,
        profissao: formDados.profissao.trim() || null,
        endereco: formDados.endereco.trim() || null,
        alergias: formDados.alergias.trim() || null,
      })
      .eq('id', paciente.id);

    setSalvandoDados(false);

    if (error) {
      alert('Erro ao salvar dados cadastrais: ' + error.message);
      return;
    }

    setEditandoDados(false);
    carregarDados();
  }
  async function handleAlternarStatusProcedimento(reg: OdontogramaRegistro) {
    const statusAtual = String(reg.status || '').toUpperCase();
    const novoStatus = statusAtual === 'REALIZADO' ? 'PLANEJADO' : 'REALIZADO';

    const { error } = await supabase
      .from('odontograma_registros')
      .update({ status: novoStatus })
      .eq('id', reg.id);

    if (error) {
      alert('Erro ao atualizar status: ' + error.message);
      return;
    }

    carregarDados();
  }

  async function handleDefinirStatusProcedimento(reg: OdontogramaRegistro, status: StatusProcedimento) {
    if (String(reg.status || '').toUpperCase() === status) return;
    // Observado não entra no valor do tratamento.
    const payload = status === 'OBSERVADO' ? { status, valor: 0 } : { status };
    const { error } = await supabase.from('odontograma_registros').update(payload).eq('id', reg.id);
    if (error) {
      alert('Erro ao atualizar status: ' + error.message);
      return;
    }
    carregarDados();
  }

  async function handleExcluirProcedimento(id: string) {
    const confirmou = window.confirm(
      'Deseja remover este procedimento do prontuário? Ele sai do odontograma, mas fica registrado na aba Histórico.'
    );
    if (!confirmou) return;

    const { error } = await supabase
      .from('odontograma_registros')
      .delete()
      .eq('id', id);

    if (error) {
      alert('Erro ao excluir procedimento: ' + error.message);
      return;
    }

    carregarDados();
  }

  if (loading) {
    return (
      <div className="p-6 text-xs text-slate-500">Carregando prontuário clínico...</div>
    );
  }

  if (!paciente) {
    return (
      <div className="p-6 text-xs">
        <p className="text-red-600 mb-3">Paciente não encontrado.</p>
        <Link href="/pacientes" className="text-marca-600 underline">
          Voltar para Pacientes
        </Link>
      </div>
    );
  }

  const temFotoValida = Boolean(paciente.foto_url && !erroCarregarFoto);
  const idadeTexto = calcularIdade(paciente.data_nascimento);
  const alertasClinicos = alertasDaAnamnese(anamnese ?? null);
  // Débito: o que já foi realizado e ainda não foi pago.
  const totalRealizado = registrosOdonto
    .filter((r) => r.status === 'REALIZADO')
    .reduce((s, r) => s + Number(r.valor || 0), 0);
  const debito = Math.max(0, totalRealizado - totalPago);

  return (
    <div className="flex flex-col h-full bg-white text-slate-700">
      {modalRecorte}
      <input
        ref={inputCameraRef}
        type="file"
        accept="image/*"
        capture="user"
        onChange={handleAtualizarFotoDireto}
        className="hidden"
      />
      <input
        ref={inputGaleriaRef}
        type="file"
        accept="image/*"
        onChange={handleAtualizarFotoDireto}
        className="hidden"
      />
      <input
        ref={inputExameRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          const arquivo = e.target.files?.item(0);
          e.target.value = '';
          if (!arquivo) return;
          setFotoExame(arquivo);
          setAbaAtiva('exames');
        }}
        className="hidden"
      />

      {/* BARRA SUPERIOR DO PACIENTE */}
      <div className="border-b border-slate-200 bg-white px-4 pt-2.5 baixa:pt-1 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 baixa:pb-1">
          <div className="flex items-center gap-3">
            <Link
              href="/pacientes"
              title="Voltar para pacientes"
              className="p-1.5 rounded hover:bg-slate-100 text-slate-400 hover:text-marca-600"
            >
              <ChevronLeft className="w-6 h-6 baixa:w-5 baixa:h-5" />
            </Link>

            <div ref={menuFotoRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMenuFotoAberto((prev) => !prev)}
                title="Opções da foto do paciente"
                className="relative w-14 h-14 baixa:w-10 baixa:h-10 rounded-full bg-slate-100 border border-marca-600/40 flex items-center justify-center overflow-hidden cursor-pointer group"
              >
                {temFotoValida && paciente.foto_url ? (
                   
                  <ImgPrivada
                    src={paciente.foto_url}
                    alt={paciente.nome}
                    onError={() => setErroCarregarFoto(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User size={28} className="text-slate-400" />
                )}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                  <Camera size={16} className="text-white" />
                </div>
              </button>

              {menuFotoAberto && (
                <div className="absolute left-0 mt-1.5 w-52 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-30 text-xs">
                  {temFotoValida && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuFotoAberto(false);
                          setFotoAmpliadaAberta(true);
                        }}
                        className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-medium"
                      >
                        <Eye size={18} className="text-marca-600" />
                        Ver imagem ampliada
                      </button>
                      <div className="my-1 border-t border-slate-100" />
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMenuFotoAberto(false);
                      inputCameraRef.current?.click();
                    }}
                    className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                  >
                    <Camera size={18} className="text-marca-600" />
                    Tirar foto com a câmera
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuFotoAberto(false);
                      inputGaleriaRef.current?.click();
                    }}
                    className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                  >
                    <ImageIcon size={18} className="text-marca-600" />
                    Escolher da galeria
                  </button>

                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuFotoAberto(false);
                      inputExameRef.current?.click();
                    }}
                    className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                  >
                    <FileImage size={18} className="text-marca-600" />
                    Fotografar exame
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuFotoAberto(false);
                      setAbaAtiva('exames');
                      setPedirAdquirir(true);
                    }}
                    className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-medium"
                  >
                    <ScanLine size={18} className="text-marca-600" />
                    Adquirir imagem
                  </button>

                  {temFotoValida && (
                    <>
                      <div className="my-1 border-t border-slate-100" />
                      <button
                        type="button"
                        onClick={handleRemoverFoto}
                        className="w-full px-3 py-2 text-left text-red-600 hover:bg-red-50 flex items-center gap-2"
                      >
                        <Trash2 size={18} />
                        Remover foto
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h1 className="text-xl baixa:text-base font-bold text-slate-800 leading-tight">
                  {paciente.nome}
                </h1>
                {enviandoFoto && (
                  <span className="text-[13px] text-marca-600 animate-pulse">
                    Atualizando foto...
                  </span>
                )}
                {/* ALERTAS DO PACIENTE: na mesma linha do nome */}
                {(alertasClinicos.length > 0 || debito > 0.009 || anamnese === null ||
                  (anamnese && anamneseDesatualizada(anamnese))) && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[13px] baixa:text-[12px] font-semibold">
                    {alertasClinicos.map((a) => (
                      <button key={a} type="button" onClick={() => setAbaAtiva('anamnese')}
                        className="inline-flex items-center gap-1 bg-red-50 border border-red-200 text-red-700 px-2 py-0.5 rounded">
                        <AlertTriangle size={15} /> {a}
                      </button>
                    ))}
                    {anamnese === null && (
                      <button type="button" onClick={() => setAbaAtiva('anamnese')}
                        className="bg-amber-50 border border-amber-300 text-amber-800 px-2 py-0.5 rounded">
                        Anamnese pendente
                      </button>
                    )}
                    {anamnese && anamneseDesatualizada(anamnese) && (
                      <button type="button" onClick={() => setAbaAtiva('anamnese')}
                        className="bg-amber-50 border border-amber-300 text-amber-800 px-2 py-0.5 rounded">
                        Anamnese desatualizada
                      </button>
                    )}
                    {debito > 0.009 && (
                      <button type="button" onClick={() => setAbaAtiva('financeiro')}
                        title="Procedimentos realizados ainda não pagos"
                        className="bg-orange-50 border border-orange-300 text-orange-800 px-2 py-0.5 rounded">
                        Débito em aberto: {moeda(debito)}
                      </button>
                    )}
                  </div>
                )}
              </div>
              <p className="text-[15px] baixa:text-[13px] baixa:leading-tight text-slate-500 mt-0.5 baixa:mt-0">
                {paciente.cpf ? `CPF ${formatarCPF(paciente.cpf)}` : 'Sem CPF'}
                {idadeTexto ? ` | ${idadeTexto}` : ''}
                {paciente.telefone ? ` | ${formatarTelefone(paciente.telefone)}` : ''}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setDenteFocado(null);
                setAbaAtiva('odontograma');
              }}
              title="Novo procedimento"
              className="ml-3 w-11 h-11 baixa:w-8 baixa:h-8 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center shadow-xs transition"
            >
              <Plus className="w-7 h-7 baixa:w-5 baixa:h-5" strokeWidth={2.6} />
            </button>
          </div>

          <div className="flex items-center gap-3">
            {paciente.alergias && (
              <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 text-red-700 px-2.5 py-1 rounded text-xs font-medium">
                <AlertTriangle size={18} className="shrink-0" />
                <span>Alerta: {paciente.alergias}</span>
              </div>
            )}

            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAbaAtiva('financeiro')}
                title="Financeiro do paciente"
                className="w-11 h-11 baixa:w-8 baixa:h-8 rounded-lg bg-orange-500 hover:bg-orange-600 text-white flex items-center justify-center transition"
              >
                <DollarSign className="w-7 h-7 baixa:w-5 baixa:h-5" />
              </button>
              <button
                type="button"
                onClick={() => setAbaAtiva('documentos')}
                title="Receitas e Atestados"
                className="p-1.5 rounded hover:bg-slate-100 text-slate-500"
              >
                <Printer className="w-7 h-7 baixa:w-5 baixa:h-5" />
              </button>
            </div>
          </div>
        </div>

        {paciente.arquivado_em && (
          <div className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Paciente arquivado em {new Date(paciente.arquivado_em).toLocaleDateString('pt-BR')}
            {paciente.motivo_arquivamento ? ` (${paciente.motivo_arquivamento})` : ''}. O prontuário
            continua guardado; para reativar, abra Dados Cadastrais.
          </div>
        )}

        {/* ABAS HORIZONTAIS */}
        <div className="flex items-center gap-7 overflow-x-auto text-base baixa:text-sm">
          {ABAS.map((aba) => (
            <button
              key={aba.id}
              type="button"
              onClick={() => setAbaAtiva(aba.id)}
              className={`pb-2 baixa:pb-1 font-semibold border-b-2 transition whitespace-nowrap ${
                abaAtiva === aba.id
                  ? 'border-marca-600 text-marca-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {aba.rotulo}
            </button>
          ))}
        </div>
      </div>
      {/* ÁREA DE CONTEÚDO */}
      <div
        className={`flex-1 min-h-0 overflow-y-auto ${
          abaAtiva === 'odontograma' ? 'lg:overflow-hidden' : ''
        }`}
      >
        {abaAtiva === 'odontograma' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 lg:h-full">
            {/* COLUNA ESQUERDA: ODONTOGRAMA FIXO + ÁREA INFERIOR ROLÁVEL */}
            <div className="lg:col-span-7 border-b lg:border-b-0 lg:border-r border-slate-200 p-3 baixa:py-1 lg:h-full lg:overflow-hidden flex flex-col bg-white">
              <OdontogramaSVG
                pacienteId={paciente.id}
                dataNascimento={paciente.data_nascimento}
                denticaoOverrides={paciente.denticao_overrides}
                registros={registrosOdonto}
                onAtualizar={carregarDados}
                denteFocado={denteFocado}
                onSelecionarDenteFocado={setDenteFocado}
                onAbrirDetalhes={setRegistroDetalhes}
                onEditar={setRegistroEditando}
              />
            </div>

            <HistoricoProcedimentos
              registros={registrosOdonto}
              denteFocado={denteFocado}
              onSelecionarDente={setDenteFocado}
              onAlternarStatus={handleAlternarStatusProcedimento}
              onDefinirStatus={handleDefinirStatusProcedimento}
              onExcluir={handleExcluirProcedimento}
              onEditar={setRegistroEditando}
              onDetalhes={setRegistroDetalhes}
              onAbrirFinanceiro={() => setAbaAtiva('financeiro')}
            />
          </div>
        )}
        {abaAtiva === 'anamnese' && (
          <div className="p-4 max-w-4xl mx-auto">
            <AbaAnamnese
              pacienteId={paciente.id}
              pacienteNome={paciente.nome}
              anamnese={anamnese ?? null}
              onSalvo={carregarDados}
            />
          </div>
        )}

        {abaAtiva === 'orcamentos' && (
          <div className="p-4 max-w-5xl mx-auto">
            <AbaOrcamentos paciente={paciente} registros={registrosOdonto} />
          </div>
        )}

        {abaAtiva === 'autorizacoes' && (
          <div className="p-4 max-w-5xl mx-auto">
            <AbaAutorizacoes paciente={paciente} />
          </div>
        )}

        {abaAtiva === 'financeiro' && (
          <div className="p-4 max-w-6xl mx-auto">
            <FinanceiroPaciente
              pacienteId={paciente.id}
              registrosOdontograma={registrosOdonto}
              onPagamentosAlterados={carregarDados}
            />
          </div>
        )}

        {abaAtiva === 'exames' && (
          <div className="p-4 max-w-6xl mx-auto">
            <VisualizadorIdoc
              pacienteId={paciente.id}
              pacienteNome={paciente.nome}
              exames={examesIdoc}
              onAtualizar={carregarDados}
              fotoRecebida={fotoExame}
              onFotoRecebidaUsada={() => setFotoExame(null)}
              abrirAdquirir={pedirAdquirir}
              onAdquirirAberto={() => setPedirAdquirir(false)}
            />
          </div>
        )}

        {abaAtiva === 'documentos' && (
          <div className="p-4 max-w-5xl mx-auto">
            <GeradorDocumentos paciente={paciente} />
          </div>
        )}

        {abaAtiva === 'dados' && (
          <div className="p-4 max-w-5xl mx-auto">
            <AbaDadosCadastrais
              paciente={paciente}
              formDados={formDados}
              setFormDados={setFormDados}
              editando={editandoDados}
              salvando={salvandoDados}
              onEditar={setEditandoDados}
              onSalvar={handleSalvarDadosCadastrais}
              onFotoAtualizada={(novaUrl) =>
                setPaciente((prev) => (prev ? { ...prev, foto_url: novaUrl } : null))
              }
              onArquivamentoAlterado={carregarDados}
            />
          </div>
        )}

        {abaAtiva === 'historico' && (
          <div className="p-4 max-w-5xl mx-auto">
            <AbaHistorico pacienteId={paciente.id} />
          </div>
        )}
      </div>
      {registroEditando && (
        <ModalEditarProcedimento
          registro={registroEditando}
          onFechar={() => setRegistroEditando(null)}
          onSalvo={() => {
            setRegistroEditando(null);
            carregarDados();
          }}
        />
      )}
      {registroDetalhes && tipoDetalheAberto && (
        <ModalDetalhesProcedimento
          key={registroDetalhes.id}
          tipo={tipoDetalheAberto}
          registro={registroDetalhes}
          onFechar={() => setRegistroDetalhes(null)}
          onSalvo={() => {
            setRegistroDetalhes(null);
            carregarDados();
          }}
        />
      )}
      {fotoAmpliadaAberta && temFotoValida && paciente.foto_url && (
        <ModalFotoAmpliada
          nome={paciente.nome}
          fotoUrl={paciente.foto_url}
          onFechar={() => setFotoAmpliadaAberta(false)}
          onRemover={handleRemoverFoto}
          onCamera={() => {
            setFotoAmpliadaAberta(false);
            inputCameraRef.current?.click();
          }}
          onGaleria={() => {
            setFotoAmpliadaAberta(false);
            inputGaleriaRef.current?.click();
          }}
        />
      )}
    </div>
  );
}

export default function ProntuarioPacientePage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Carregando prontuário...</div>}>
      <ConteudoProntuario />
    </Suspense>
  );
}
