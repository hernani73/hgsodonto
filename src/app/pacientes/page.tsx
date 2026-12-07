'use client';

import { useEffect, useMemo, useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase, buscarTodos } from '@/lib/supabase';
import { Paciente } from '@/types/database';
import { NovoPacienteModal } from '@/components/pacientes/NovoPacienteModal';
import { formatarCPF, limparCPF, formatarTelefone } from '@/lib/cpf';
import {
  UserPlus,
  Search,
  AlertCircle,
  Phone,
  FileText,
  Pencil,
  EyeOff,
  RotateCcw,
  User,
  X,
} from 'lucide-react';
import { ImgPrivada } from '@/components/ArquivoPrivado';
import { arquivarPacienteNoServidor } from '@/lib/arquivarPaciente';

function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function ConteudoPacientes() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [busca, setBusca] = useState(() => searchParams.get('busca') ?? '');
  const [loading, setLoading] = useState(true);
  const [modalAberto, setModalAberto] = useState(() => searchParams.get('novo') === '1');
  const [pacienteEditando, setPacienteEditando] = useState<Paciente | null>(null);
  const [mostrarArquivados, setMostrarArquivados] = useState(false);

  // Atualiza a busca / abre o cadastro quando a URL muda (ex.: busca do topo, atalho "Novo Paciente").
  const [paramsAnteriores, setParamsAnteriores] = useState(searchParams);
  if (searchParams !== paramsAnteriores) {
    setParamsAnteriores(searchParams);
    const buscaUrl = searchParams.get('busca');
    if (buscaUrl !== null) setBusca(buscaUrl);
    if (searchParams.get('novo') === '1') {
      setPacienteEditando(null);
      setModalAberto(true);
    }
  }

  function buscarPacientes() {
    return buscarTodos<Paciente>((de, ate) =>
      supabase
        .from('pacientes')
        .select('*')
        .order('nome', { ascending: true })
        .order('id', { ascending: true })
        .range(de, ate)
    );
  }

  // Recarrega a lista após criar, editar ou arquivar.
  async function carregarPacientes() {
    setLoading(true);
    const { data, error } = await buscarPacientes();
    if (!error && data) setPacientes(data);
    setLoading(false);
  }

  useEffect(() => {
    let ativo = true;
    buscarPacientes().then(({ data, error }) => {
      if (!ativo) return;
      if (!error && data) setPacientes(data);
      setLoading(false);
    });
    return () => {
      ativo = false;
    };
  }, []);

  function abrirNovoCadastro() {
    setPacienteEditando(null);
    setModalAberto(true);
  }

  function abrirEdicao(e: React.MouseEvent, paciente: Paciente) {
    e.stopPropagation();
    setPacienteEditando(paciente);
    setModalAberto(true);
  }

  // Arquivar não apaga nada: o prontuário fica guardado e o paciente pode ser reativado.
  async function alternarArquivamento(e: React.MouseEvent, paciente: Paciente) {
    e.stopPropagation();
    const arquivar = !paciente.arquivado_em;
    const confirmou = window.confirm(
      arquivar
        ? `Arquivar "${paciente.nome}"? O paciente sai da lista e da agenda, mas o prontuário, os exames e as fotos continuam guardados.`
        : `Reativar "${paciente.nome}"?`
    );
    if (!confirmou) return;

    try {
      await arquivarPacienteNoServidor(paciente.id, arquivar);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro inesperado.');
      return;
    }

    carregarPacientes();
  }

  const totalArquivados = useMemo(() => pacientes.filter((p) => p.arquivado_em).length, [pacientes]);

  // Normaliza nomes/números uma vez por carga da lista, não a cada tecla digitada.
  // A lista mostra os ativos ou, marcando a opção, só os arquivados.
  const indiceBusca = useMemo(
    () =>
      pacientes
        .filter((p) => Boolean(p.arquivado_em) === mostrarArquivados)
        .map((p) => ({
          paciente: p,
          nome: normalizarTexto(p.nome),
          cpf: p.cpf ? limparCPF(p.cpf) : '',
          telefone: p.telefone ? limparCPF(p.telefone) : '',
        })),
    [pacientes, mostrarArquivados]
  );

  const pacientesFiltrados = useMemo(() => {
    if (!busca.trim()) return indiceBusca.map((i) => i.paciente);

    const buscaNorm = normalizarTexto(busca);
    const buscaNumeros = limparCPF(busca);

    return indiceBusca
      .filter(
        (i) =>
          i.nome.includes(buscaNorm) ||
          (buscaNumeros.length > 0 &&
            (i.cpf.includes(buscaNumeros) || i.telefone.includes(buscaNumeros)))
      )
      .map((i) => i.paciente);
  }, [busca, indiceBusca]);
  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto text-slate-700">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-lg font-bold text-slate-800">Pacientes</h1>
          <p className="text-xs text-slate-500">
            Gerencie cadastros, prontuários clínicos e documentações iDoc ({pacientesFiltrados.length}{' '}
            {pacientesFiltrados.length === 1 ? 'paciente' : 'pacientes'})
          </p>
        </div>

        <button
          type="button"
          onClick={abrirNovoCadastro}
          className="inline-flex items-center justify-center gap-1.5 bg-marca-600 hover:bg-marca-700 text-white px-3.5 py-2 rounded text-xs font-semibold shadow-xs transition"
        >
          <UserPlus size={20} />
          Novo Paciente
        </button>
      </div>

      {/* BARRA DE BUSCA INSTANTÂNEA */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 mb-4 space-y-2">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={20} />
          <input
            type="text"
            autoFocus
            placeholder="Digite o nome, CPF ou telefone para filtrar automaticamente..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="w-full pl-9 pr-8 py-1.5 text-xs border border-slate-300 rounded focus:outline-none focus:border-marca-600"
          />
          {busca && (
            <button
              type="button"
              onClick={() => setBusca('')}
              title="Limpar busca"
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
            >
              <X size={19} />
            </button>
          )}
        </div>
        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            checked={mostrarArquivados}
            onChange={(e) => setMostrarArquivados(e.target.checked)}
          />
          Mostrar só os arquivados ({totalArquivados})
        </label>
      </div>

      {/* TABELA COMPACTA ESTILO EASYDENTAL */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Carregando fichas clínicas...
          </div>
        ) : pacientesFiltrados.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {mostrarArquivados && !busca.trim() ? (
              'Nenhum paciente arquivado.'
            ) : (
              <>
                Nenhum paciente encontrado para &ldquo;{busca}&rdquo;. Clique em{' '}
                <strong>Novo Paciente</strong> para cadastrar.
              </>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#f4f6f8] border-b border-slate-200 text-[13px] uppercase text-slate-500 font-semibold">
                  <th className="py-2.5 px-4">Paciente</th>
                  <th className="py-2.5 px-4">Contato</th>
                  <th className="py-2.5 px-4">Profissão</th>
                  <th className="py-2.5 px-4">Alertas Clínicos</th>
                  <th className="py-2.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pacientesFiltrados.map((paciente) => (
                  <tr
                    key={paciente.id}
                    onClick={() => router.push(`/pacientes/${paciente.id}`)}
                    className="hover:bg-marca-50/40 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                          {paciente.foto_url ? (
                             
                            <ImgPrivada
                              src={paciente.foto_url}
                              alt={paciente.nome}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <User size={19} className="text-slate-400" />
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-800">{paciente.nome}</div>
                          <div className="text-[13px] text-slate-400">
                            CPF: {paciente.cpf ? formatarCPF(paciente.cpf) : 'Não informado'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <Phone size={16} className="text-marca-600" />
                        {paciente.telefone ? formatarTelefone(paciente.telefone) : '-'}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {paciente.profissao || '-'}
                    </td>
                    <td className="py-2.5 px-4">
                      {paciente.alergias ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[13px] font-medium bg-red-100 text-red-700">
                          <AlertCircle size={15} />
                          {paciente.alergias}
                        </span>
                      ) : (
                        <span className="text-[13px] text-slate-400">Sem restrições</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/pacientes/${paciente.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-marca-600/10 hover:bg-marca-600 text-marca-600 hover:text-white rounded font-semibold transition"
                        >
                          <FileText size={16} />
                          Prontuário
                        </Link>

                        <button
                          type="button"
                          onClick={(e) => abrirEdicao(e, paciente)}
                          title="Editar paciente"
                          className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded transition"
                        >
                          <Pencil size={18} />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => alternarArquivamento(e, paciente)}
                          title={paciente.arquivado_em ? 'Reativar paciente' : 'Arquivar paciente'}
                          className="p-1.5 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded transition"
                        >
                          {paciente.arquivado_em ? <RotateCcw size={18} /> : <EyeOff size={18} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <NovoPacienteModal
        isOpen={modalAberto}
        onClose={() => setModalAberto(false)}
        onSuccess={carregarPacientes}
        pacienteParaEditar={pacienteEditando}
      />
    </div>
  );
}

export default function PacientesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Carregando pacientes...</div>}>
      <ConteudoPacientes />
    </Suspense>
  );
}
