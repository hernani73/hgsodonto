'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  type Convenio,
  type PerguntaAnamnese,
  type Profissional,
  useConvenios,
  useProfissionais,
} from '@/lib/gestao';
import { CONVENIOS_CATALOGO } from '@/lib/convenios-catalogo';
import { ROTULO_CANAL, regrasSugeridas, type CanalAutorizacao } from '@/lib/autorizacoes';
import {
  ArrowDown,
  ArrowUp,
  Building2,
  ClipboardList,
  Pencil,
  Plus,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react';

const ABAS = [
  { id: 'profissionais', rotulo: 'Profissionais', icone: Stethoscope },
  { id: 'convenios', rotulo: 'Convênios', icone: Building2 },
  { id: 'anamnese', rotulo: 'Perguntas da anamnese', icone: ClipboardList },
] as const;

type Aba = (typeof ABAS)[number]['id'];

const inputCls =
  'w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500';
const labelCls = 'block text-xs font-bold text-slate-700 mb-1';

export default function CadastrosPage() {
  const [aba, setAba] = useState<Aba>('profissionais');

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-6xl">
      <div>
        <h1 className="text-xl font-bold text-slate-800">Cadastros</h1>
        <p className="text-xs text-slate-500">
          Profissionais da clínica, convênios atendidos e o questionário de anamnese.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {ABAS.map((a) => {
          const Icone = a.icone;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => setAba(a.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 -mb-px transition ${
                aba === a.id
                  ? 'border-marca-600 text-marca-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Icone size={18} /> {a.rotulo}
            </button>
          );
        })}
      </div>

      {aba === 'profissionais' && <CadastroProfissionais />}
      {aba === 'convenios' && <CadastroConvenios />}
      {aba === 'anamnese' && <CadastroPerguntas />}
    </div>
  );
}

function AvisoMigration({ erro }: { erro: string | null }) {
  if (!erro) return null;
  return (
    <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg p-3">
      Não foi possível ler o cadastro ({erro}). Confira se a migration
      <code className="mx-1 font-mono">20261122_gestao_clinica.sql</code> já foi rodada no Supabase.
    </div>
  );
}

function Modal({
  titulo,
  onFechar,
  children,
}: {
  titulo: string;
  onFechar: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-3.5 border-b">
          <h2 className="font-bold text-slate-800 text-sm">{titulo}</h2>
          <button type="button" onClick={onFechar} className="p-1 text-slate-400 hover:text-slate-700">
            <X size={22} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ Profissionais

type FormProfissional = Omit<Profissional, 'id'> & { id?: string };

const PROFISSIONAL_VAZIO: FormProfissional = {
  nome: '',
  nome_completo: '',
  cro: '',
  especialidade: '',
  telefone: '',
  email: '',
  cor: '#86efac',
  percentual_comissao: 0,
  padrao: false,
  ativo: true,
};

function CadastroProfissionais() {
  const { profissionais, carregando, erro, recarregar } = useProfissionais();
  const [form, setForm] = useState<FormProfissional | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSalvando(true);
    const { id, ...dados } = form;
    const payload = {
      ...dados,
      nome: dados.nome.trim(),
      nome_completo: dados.nome_completo?.trim() || null,
      cro: dados.cro?.trim() || null,
      especialidade: dados.especialidade?.trim() || null,
      telefone: dados.telefone?.trim() || null,
      email: dados.email?.trim() || null,
      percentual_comissao: Number(dados.percentual_comissao) || 0,
    };
    // Só um profissional pode ser o padrão.
    if (payload.padrao) {
      const limpar = supabase.from('profissionais').update({ padrao: false }).eq('padrao', true);
      await (id ? limpar.neq('id', id) : limpar);
    }
    const { error } = id
      ? await supabase.from('profissionais').update(payload).eq('id', id)
      : await supabase.from('profissionais').insert(payload);
    setSalvando(false);
    if (error) {
      alert('Erro ao salvar profissional: ' + error.message);
      return;
    }
    if (id) {
      const antigo = profissionais.find((p) => p.id === id);
      if (antigo && antigo.nome !== payload.nome) {
        alert(
          'O nome de agenda mudou. Os agendamentos antigos continuam com o nome anterior; ' +
            'os novos usarão o nome novo.'
        );
      }
    }
    setForm(null);
    recarregar();
  }

  async function excluir(p: Profissional) {
    if (!confirm(`Excluir "${p.nome}"? Para manter o histórico, prefira marcá-lo como inativo.`)) return;
    const { error } = await supabase.from('profissionais').delete().eq('id', p.id);
    if (error) alert('Erro ao excluir: ' + error.message);
    recarregar();
  }

  return (
    <div className="space-y-3">
      <AvisoMigration erro={erro} />
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setForm({ ...PROFISSIONAL_VAZIO })}
          className="inline-flex items-center gap-1.5 bg-marca-600 hover:bg-marca-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg"
        >
          <Plus size={19} /> Novo profissional
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 text-slate-500 uppercase tracking-wide text-[12px]">
            <tr>
              <th className="text-left px-4 py-2.5">Nome na agenda</th>
              <th className="text-left px-4 py-2.5">CRO / Especialidade</th>
              <th className="text-left px-4 py-2.5">Contato</th>
              <th className="text-right px-4 py-2.5">Comissão</th>
              <th className="text-center px-4 py-2.5">Situação</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {carregando ? (
              <tr><td colSpan={6} className="p-6 text-center text-slate-400">Carregando...</td></tr>
            ) : profissionais.length === 0 ? (
              <tr><td colSpan={6} className="p-6 text-center text-slate-400">Nenhum profissional cadastrado.</td></tr>
            ) : (
              profissionais.map((p) => (
                <tr key={p.id} className={p.ativo ? '' : 'opacity-50'}>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-sm border border-black/20" style={{ backgroundColor: p.cor }} />
                      <span className="font-bold text-slate-800">{p.nome}</span>
                      {p.padrao && (
                        <span className="text-[12px] font-bold bg-marca-100 text-marca-800 px-1.5 py-0.5 rounded">Padrão</span>
                      )}
                    </div>
                    {p.nome_completo && <div className="text-slate-500 mt-0.5">{p.nome_completo}</div>}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">
                    {[p.cro && `CRO ${p.cro}`, p.especialidade].filter(Boolean).join(' • ') || '—'}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">
                    {[p.telefone, p.email].filter(Boolean).join(' • ') || '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold text-slate-700">
                    {Number(p.percentual_comissao).toLocaleString('pt-BR')}%
                  </td>
                  <td className="px-4 py-2.5 text-center">{p.ativo ? 'Ativo' : 'Inativo'}</td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    <button type="button" onClick={() => setForm({ ...p })} className="p-1.5 text-slate-500 hover:text-marca-700" title="Editar">
                      <Pencil size={18} />
                    </button>
                    <button type="button" onClick={() => excluir(p)} className="p-1.5 text-slate-400 hover:text-red-600" title="Excluir">
                      <Trash2 size={18} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="text-[13px] text-slate-500">
        O <strong>profissional padrão</strong> recebe, para fins de comissão, os procedimentos lançados sem
        profissional (inclusive os importados do Easy Dental).
      </p>

      {form && (
        <Modal titulo={form.id ? 'Editar profissional' : 'Novo profissional'} onFechar={() => setForm(null)}>
          <form onSubmit={salvar} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Nome na agenda *</label>
                <input required className={inputCls} value={form.nome} placeholder="Dr. Fulano"
                  onChange={(e) => setForm({ ...form, nome: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Nome completo</label>
                <input className={inputCls} value={form.nome_completo ?? ''}
                  onChange={(e) => setForm({ ...form, nome_completo: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>CRO</label>
                <input className={inputCls} value={form.cro ?? ''} placeholder="SP-12345"
                  onChange={(e) => setForm({ ...form, cro: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Especialidade</label>
                <input className={inputCls} value={form.especialidade ?? ''}
                  onChange={(e) => setForm({ ...form, especialidade: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Telefone</label>
                <input className={inputCls} value={form.telefone ?? ''}
                  onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>E-mail</label>
                <input type="email" className={inputCls} value={form.email ?? ''}
                  onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Comissão (% sobre realizado)</label>
                <input type="number" min={0} max={100} step="0.5" className={inputCls}
                  value={form.percentual_comissao}
                  onChange={(e) => setForm({ ...form, percentual_comissao: Number(e.target.value) })} />
              </div>
              <div>
                <label className={labelCls}>Cor na agenda</label>
                <input type="color" className="w-full h-[38px] border border-slate-300 rounded-lg"
                  value={form.cor} onChange={(e) => setForm({ ...form, cor: e.target.value })} />
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-slate-700 pt-1">
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} />
                Ativo (aparece na agenda)
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={form.padrao} onChange={(e) => setForm({ ...form, padrao: e.target.checked })} />
                Profissional padrão
              </label>
            </div>
            <button type="submit" disabled={salvando}
              className="w-full bg-marca-600 hover:bg-marca-700 text-white py-2.5 rounded-lg text-xs font-bold disabled:opacity-50">
              {salvando ? 'Salvando...' : 'Salvar'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Convênios

type FormConvenio = Omit<Convenio, 'id'> & { id?: string };

const CONVENIO_VAZIO: FormConvenio = {
  nome: '',
  registro_ans: '',
  telefone: '',
  email: '',
  desconto_percentual: 0,
  prazo_recebimento_dias: 30,
  observacoes: '',
  ativo: true,
};

function CadastroConvenios() {
  const { convenios, carregando, erro, recarregar } = useConvenios();
  const [form, setForm] = useState<FormConvenio | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSalvando(true);
    const { id, ...dados } = form;
    const payload = {
      ...dados,
      nome: dados.nome.trim(),
      registro_ans: dados.registro_ans?.trim() || null,
      telefone: dados.telefone?.trim() || null,
      email: dados.email?.trim() || null,
      observacoes: dados.observacoes?.trim() || null,
      desconto_percentual: Number(dados.desconto_percentual) || 0,
      prazo_recebimento_dias: dados.prazo_recebimento_dias ? Number(dados.prazo_recebimento_dias) : null,
      // Só envia as regras de autorização quando existem (a migration 20261208 pode
      // ainda não ter sido rodada): um convênio novo sem canal escolhido não as leva.
      ...(dados.autorizacao_canal !== undefined
        ? {
            autorizacao_canal: dados.autorizacao_canal || null,
            autorizacao_url: dados.autorizacao_url?.trim() || null,
            autorizacao_prazo_dias_uteis: dados.autorizacao_prazo_dias_uteis ?? null,
            autorizacao_prazo_complexo_dias_uteis: dados.autorizacao_prazo_complexo_dias_uteis ?? null,
            autorizacao_urgencia_dispensa: dados.autorizacao_urgencia_dispensa ?? true,
            autorizacao_urgencia_prazo_dias_uteis: dados.autorizacao_urgencia_prazo_dias_uteis ?? null,
            autorizacao_pericia_inicial: dados.autorizacao_pericia_inicial ?? false,
            autorizacao_pericia_final: dados.autorizacao_pericia_final ?? false,
            autorizacao_documentos: dados.autorizacao_documentos?.trim() || null,
            autorizacao_instrucoes: dados.autorizacao_instrucoes?.trim() || null,
          }
        : {}),
    };
    const { error } = id
      ? await supabase.from('convenios').update(payload).eq('id', id)
      : await supabase.from('convenios').insert(payload);
    setSalvando(false);
    if (error) {
      alert('Erro ao salvar convênio: ' + error.message);
      return;
    }
    setForm(null);
    recarregar();
  }

  async function excluir(c: Convenio) {
    if (!confirm(`Excluir o convênio "${c.nome}"? Pacientes vinculados ficam sem convênio.`)) return;
    const { error } = await supabase.from('convenios').delete().eq('id', c.id);
    if (error) alert('Erro ao excluir: ' + error.message);
    recarregar();
  }

  return (
    <div className="space-y-3">
      <AvisoMigration erro={erro} />
      <div className="flex justify-end">
        <button type="button" onClick={() => setForm({ ...CONVENIO_VAZIO })}
          className="inline-flex items-center gap-1.5 bg-marca-600 hover:bg-marca-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg">
          <Plus size={19} /> Novo convênio
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 text-slate-500 uppercase tracking-wide text-[12px]">
            <tr>
              <th className="text-left px-4 py-2.5">Convênio</th>
              <th className="text-left px-4 py-2.5">Contato</th>
              <th className="text-right px-4 py-2.5">Desconto padrão</th>
              <th className="text-right px-4 py-2.5">Prazo de repasse</th>
              <th className="text-center px-4 py-2.5">Situação</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {carregando ? (
              <tr><td colSpan={6} className="p-6 text-center text-slate-400">Carregando...</td></tr>
            ) : convenios.length === 0 ? (
              <tr><td colSpan={6} className="p-6 text-center text-slate-400">Nenhum convênio cadastrado.</td></tr>
            ) : (
              convenios.map((c) => (
                <tr key={c.id} className={c.ativo ? '' : 'opacity-50'}>
                  <td className="px-4 py-2.5">
                    <div className="font-bold text-slate-800">{c.nome}</div>
                    {c.registro_ans && <div className="text-slate-500">ANS {c.registro_ans}</div>}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{[c.telefone, c.email].filter(Boolean).join(' • ') || '—'}</td>
                  <td className="px-4 py-2.5 text-right font-bold">{Number(c.desconto_percentual).toLocaleString('pt-BR')}%</td>
                  <td className="px-4 py-2.5 text-right">{c.prazo_recebimento_dias ? `${c.prazo_recebimento_dias} dias` : '—'}</td>
                  <td className="px-4 py-2.5 text-center">{c.ativo ? 'Ativo' : 'Inativo'}</td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    <button type="button" onClick={() => setForm({ ...c })} className="p-1.5 text-slate-500 hover:text-marca-700" title="Editar">
                      <Pencil size={18} />
                    </button>
                    <button type="button" onClick={() => excluir(c)} className="p-1.5 text-slate-400 hover:text-red-600" title="Excluir">
                      <Trash2 size={18} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="text-[13px] text-slate-500">
        O desconto padrão é aplicado automaticamente sobre a tabela de preços nos orçamentos de convênio.
      </p>

      {form && (
        <Modal titulo={form.id ? 'Editar convênio' : 'Novo convênio'} onFechar={() => setForm(null)}>
          <form onSubmit={salvar} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className={labelCls}>Nome *</label>
                <input required list="convenios-catalogo" className={inputCls} value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })} />
                <datalist id="convenios-catalogo">
                  {CONVENIOS_CATALOGO.map((nome) => <option key={nome} value={nome} />)}
                </datalist>
                <p className="text-[13px] text-slate-500 mt-1">
                  Digite ou escolha um dos convênios mais comuns; os demais dados ficam por sua conta.
                </p>
              </div>
              <div>
                <label className={labelCls}>Registro ANS</label>
                <input className={inputCls} value={form.registro_ans ?? ''}
                  onChange={(e) => setForm({ ...form, registro_ans: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Telefone</label>
                <input className={inputCls} value={form.telefone ?? ''}
                  onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
              </div>
              <div className="col-span-2">
                <label className={labelCls}>E-mail</label>
                <input type="email" className={inputCls} value={form.email ?? ''}
                  onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Desconto padrão (%)</label>
                <input type="number" min={0} max={100} step="0.5" className={inputCls} value={form.desconto_percentual}
                  onChange={(e) => setForm({ ...form, desconto_percentual: Number(e.target.value) })} />
              </div>
              <div>
                <label className={labelCls}>Prazo de repasse (dias)</label>
                <input type="number" min={0} className={inputCls} value={form.prazo_recebimento_dias ?? ''}
                  onChange={(e) => setForm({ ...form, prazo_recebimento_dias: e.target.value ? Number(e.target.value) : null })} />
              </div>
              <div className="col-span-2">
                <label className={labelCls}>Observações</label>
                <textarea rows={2} className={inputCls} value={form.observacoes ?? ''}
                  onChange={(e) => setForm({ ...form, observacoes: e.target.value })} />
              </div>
            </div>
            <div className="col-span-2 mt-1 rounded-lg border border-slate-200 p-3 space-y-3 bg-slate-50">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-bold text-slate-800">Autorização de procedimentos</div>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, ...regrasSugeridas(form.nome) })}
                  className="text-[13px] font-semibold text-marca-700 hover:underline"
                >
                  Usar padrão ANS
                </button>
              </div>
              <p className="text-[13px] text-slate-500">
                Cada operadora tem portal e regras próprios. Preencha conforme o manual do credenciado do seu contrato;
                o prontuário usa estes dados para calcular o prazo de resposta de cada solicitação.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className={labelCls}>Como solicitar</label>
                  <select
                    className={inputCls}
                    value={form.autorizacao_canal ?? ''}
                    onChange={(e) =>
                      setForm({ ...form, autorizacao_canal: (e.target.value || null) as CanalAutorizacao | null })
                    }
                  >
                    <option value="">Não informado</option>
                    {(Object.keys(ROTULO_CANAL) as CanalAutorizacao[]).map((k) => (
                      <option key={k} value={k}>{ROTULO_CANAL[k]}</option>
                    ))}
                  </select>
                </div>
                {form.autorizacao_canal && form.autorizacao_canal !== 'NAO_EXIGE' && (
                  <>
                    <div className="col-span-2">
                      <label className={labelCls}>Endereço do portal</label>
                      <input type="url" placeholder="https://" className={inputCls} value={form.autorizacao_url ?? ''}
                        onChange={(e) => setForm({ ...form, autorizacao_url: e.target.value })} />
                    </div>
                    <div>
                      <label className={labelCls}>Prazo de resposta (dias úteis)</label>
                      <input type="number" min={0} className={inputCls} value={form.autorizacao_prazo_dias_uteis ?? ''}
                        onChange={(e) => setForm({ ...form, autorizacao_prazo_dias_uteis: e.target.value ? Number(e.target.value) : null })} />
                    </div>
                    <div>
                      <label className={labelCls}>Alta complexidade (dias úteis)</label>
                      <input type="number" min={0} className={inputCls} value={form.autorizacao_prazo_complexo_dias_uteis ?? ''}
                        onChange={(e) => setForm({ ...form, autorizacao_prazo_complexo_dias_uteis: e.target.value ? Number(e.target.value) : null })} />
                    </div>
                    <label className="col-span-2 inline-flex items-center gap-2 text-xs text-slate-700">
                      <input type="checkbox" checked={form.autorizacao_urgencia_dispensa ?? true}
                        onChange={(e) => setForm({ ...form, autorizacao_urgencia_dispensa: e.target.checked })} />
                      Urgência dispensa autorização prévia
                    </label>
                    {(form.autorizacao_urgencia_dispensa ?? true) && (
                      <div className="col-span-2">
                        <label className={labelCls}>Prazo para enviar o pedido depois da urgência (dias úteis)</label>
                        <input type="number" min={0} className={inputCls} value={form.autorizacao_urgencia_prazo_dias_uteis ?? ''}
                          onChange={(e) => setForm({ ...form, autorizacao_urgencia_prazo_dias_uteis: e.target.value ? Number(e.target.value) : null })} />
                      </div>
                    )}
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                      <input type="checkbox" checked={form.autorizacao_pericia_inicial ?? false}
                        onChange={(e) => setForm({ ...form, autorizacao_pericia_inicial: e.target.checked })} />
                      Exige perícia inicial
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                      <input type="checkbox" checked={form.autorizacao_pericia_final ?? false}
                        onChange={(e) => setForm({ ...form, autorizacao_pericia_final: e.target.checked })} />
                      Exige perícia final
                    </label>
                    <div className="col-span-2">
                      <label className={labelCls}>Documentos exigidos</label>
                      <textarea rows={2} className={inputCls} value={form.autorizacao_documentos ?? ''}
                        onChange={(e) => setForm({ ...form, autorizacao_documentos: e.target.value })} />
                    </div>
                    <div className="col-span-2">
                      <label className={labelCls}>Passo a passo / observações da operadora</label>
                      <textarea rows={3} className={inputCls} value={form.autorizacao_instrucoes ?? ''}
                        onChange={(e) => setForm({ ...form, autorizacao_instrucoes: e.target.value })} />
                    </div>
                  </>
                )}
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} />
              Ativo
            </label>
            <button type="submit" disabled={salvando}
              className="w-full bg-marca-600 hover:bg-marca-700 text-white py-2.5 rounded-lg text-xs font-bold disabled:opacity-50">
              {salvando ? 'Salvando...' : 'Salvar'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ---------------------------------------------------- Perguntas da anamnese

function CadastroPerguntas() {
  const [perguntas, setPerguntas] = useState<PerguntaAnamnese[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [nova, setNova] = useState({ texto: '', tipo: 'SIM_NAO' as PerguntaAnamnese['tipo'], gera_alerta: false });

  function buscar() {
    return supabase.from('anamnese_perguntas').select('*').order('ordem', { ascending: true });
  }

  async function recarregar() {
    const { data, error } = await buscar();
    setPerguntas((data as PerguntaAnamnese[]) ?? []);
    setErro(error?.message ?? null);
  }

  useEffect(() => {
    let ativo = true;
    buscar().then(({ data, error }) => {
      if (!ativo) return;
      setPerguntas((data as PerguntaAnamnese[]) ?? []);
      setErro(error?.message ?? null);
      setCarregando(false);
    });
    return () => {
      ativo = false;
    };
  }, []);

  async function atualizar(id: string, alteracoes: Partial<PerguntaAnamnese>) {
    setPerguntas((lista) => lista.map((p) => (p.id === id ? { ...p, ...alteracoes } : p)));
    const { error } = await supabase.from('anamnese_perguntas').update(alteracoes).eq('id', id);
    if (error) {
      alert('Erro ao salvar pergunta: ' + error.message);
      recarregar();
    }
  }

  async function mover(indice: number, delta: number) {
    const alvo = indice + delta;
    if (alvo < 0 || alvo >= perguntas.length) return;
    const a = perguntas[indice];
    const b = perguntas[alvo];
    await Promise.all([
      supabase.from('anamnese_perguntas').update({ ordem: b.ordem }).eq('id', a.id),
      supabase.from('anamnese_perguntas').update({ ordem: a.ordem }).eq('id', b.id),
    ]);
    recarregar();
  }

  async function adicionar(e: React.FormEvent) {
    e.preventDefault();
    if (!nova.texto.trim()) return;
    const ordem = (perguntas.at(-1)?.ordem ?? 0) + 10;
    const { error } = await supabase
      .from('anamnese_perguntas')
      .insert({ ...nova, texto: nova.texto.trim(), ordem });
    if (error) {
      alert('Erro ao adicionar pergunta: ' + error.message);
      return;
    }
    setNova({ texto: '', tipo: 'SIM_NAO', gera_alerta: false });
    recarregar();
  }

  async function excluir(p: PerguntaAnamnese) {
    if (!confirm(`Excluir a pergunta "${p.texto}"? Anamneses já preenchidas mantêm a resposta.`)) return;
    await supabase.from('anamnese_perguntas').delete().eq('id', p.id);
    recarregar();
  }

  return (
    <div className="space-y-3">
      <AvisoMigration erro={erro} />
      <form onSubmit={adicionar} className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-[1fr_auto_auto_auto] gap-3 items-end">
        <div>
          <label className={labelCls}>Nova pergunta</label>
          <input className={inputCls} value={nova.texto} placeholder="Ex.: Já fez cirurgia? Qual?"
            onChange={(e) => setNova({ ...nova, texto: e.target.value })} />
        </div>
        <div>
          <label className={labelCls}>Tipo</label>
          <select className={inputCls} value={nova.tipo}
            onChange={(e) => setNova({ ...nova, tipo: e.target.value as PerguntaAnamnese['tipo'] })}>
            <option value="SIM_NAO">Sim / Não</option>
            <option value="TEXTO">Texto livre</option>
          </select>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-slate-700 pb-2.5">
          <input type="checkbox" checked={nova.gera_alerta} onChange={(e) => setNova({ ...nova, gera_alerta: e.target.checked })} />
          Gera alerta
        </label>
        <button type="submit" className="inline-flex items-center justify-center gap-1.5 bg-marca-600 hover:bg-marca-700 text-white text-xs font-bold px-3.5 py-2.5 rounded-lg">
          <Plus size={19} /> Adicionar
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {carregando ? (
          <div className="p-6 text-center text-xs text-slate-400">Carregando...</div>
        ) : perguntas.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">Nenhuma pergunta cadastrada.</div>
        ) : (
          perguntas.map((p, i) => (
            <div key={p.id} className={`p-3 flex flex-wrap items-center gap-3 ${p.ativo ? '' : 'opacity-50'}`}>
              <div className="flex flex-col">
                <button type="button" onClick={() => mover(i, -1)} className="text-slate-400 hover:text-slate-700" title="Subir"><ArrowUp size={16} /></button>
                <button type="button" onClick={() => mover(i, 1)} className="text-slate-400 hover:text-slate-700" title="Descer"><ArrowDown size={16} /></button>
              </div>
              <input
                className="flex-1 min-w-[200px] border border-transparent hover:border-slate-200 focus:border-slate-300 rounded px-2 py-1 text-sm"
                defaultValue={p.texto}
                onBlur={(e) => {
                  const texto = e.target.value.trim();
                  if (texto && texto !== p.texto) atualizar(p.id, { texto });
                }}
              />
              <select className="border border-slate-300 rounded px-2 py-1 text-xs" value={p.tipo}
                onChange={(e) => atualizar(p.id, { tipo: e.target.value as PerguntaAnamnese['tipo'] })}>
                <option value="SIM_NAO">Sim / Não</option>
                <option value="TEXTO">Texto livre</option>
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                <input type="checkbox" checked={p.gera_alerta} onChange={(e) => atualizar(p.id, { gera_alerta: e.target.checked })} />
                Alerta
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                <input type="checkbox" checked={p.ativo} onChange={(e) => atualizar(p.id, { ativo: e.target.checked })} />
                Ativa
              </label>
              <button type="button" onClick={() => excluir(p)} className="p-1.5 text-slate-400 hover:text-red-600" title="Excluir">
                <Trash2 size={18} />
              </button>
            </div>
          ))
        )}
      </div>
      <p className="text-[13px] text-slate-500">
        Perguntas marcadas com <strong>Alerta</strong> aparecem em destaque no prontuário quando a resposta é
        &quot;Sim&quot; (ou quando o texto é preenchido).
      </p>
    </div>
  );
}
