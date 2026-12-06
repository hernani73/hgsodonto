// Caminho no projeto: src/app/api/pacientes/[id]/route.ts
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createHash } from "crypto";
import { usuarioDaEquipe } from "@/lib/equipe";
import { supabaseServidor } from "@/lib/supabase-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKETS = ["fotos_pacientes", "exames"];

// Apaga do Storage tudo que pertence ao paciente, no caminho antigo (mono-clínica:
// <id>_ts.jpg na raiz ou pasta <id>/) e no novo (<clinica_id>/<id>_ts.jpg e
// <clinica_id>/<id>/arquivo). Roda com service_role, então ignora a RLS de storage.
async function apagarArquivos(
  supabase: SupabaseClient,
  bucket: string,
  id: string,
  clinicaId: string | null
) {
  const caminhos: string[] = [];

  // Arquivos soltos: na raiz (legado) e dentro da pasta da clínica (novo).
  const prefixos = clinicaId ? ["", clinicaId] : [""];
  for (const prefixo of prefixos) {
    const { data: soltos } = await supabase.storage
      .from(bucket)
      .list(prefixo, { search: id, limit: 1000 });
    for (const f of soltos ?? []) {
      if (f.id && f.name.includes(id)) caminhos.push(prefixo ? `${prefixo}/${f.name}` : f.name);
    }
  }

  // Pasta do paciente: <id>/ (legado) e <clinica_id>/<id>/ (novo).
  const pastas = clinicaId ? [id, `${clinicaId}/${id}`] : [id];
  for (const pasta of pastas) {
    const { data: itens } = await supabase.storage.from(bucket).list(pasta, { limit: 1000 });
    for (const f of itens ?? []) {
      if (f.id) caminhos.push(`${pasta}/${f.name}`);
    }
  }

  if (caminhos.length === 0) return true;
  const { error } = await supabase.storage.from(bucket).remove(caminhos);
  if (error) {
    console.error(`excluir-paciente: erro ao apagar arquivos de ${bucket}`, error);
    return false;
  }
  return true;
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!UUID.test(id)) {
    return NextResponse.json({ error: "id inválido" }, { status: 400 });
  }

  const supabase = supabaseServidor();
  if (!supabase) {
    console.error("excluir-paciente: variáveis do Supabase não configuradas");
    return NextResponse.json({ error: "servidor mal configurado" }, { status: 500 });
  }

  // 1) Quem está pedindo? Precisa ser da equipe do gerenciador.
  const acesso = await usuarioDaEquipe(supabase, req);
  if ("erro" in acesso) {
    return NextResponse.json({ error: acesso.erro }, { status: acesso.status });
  }
  const sessao = acesso;

  // Opcional: restringe a exclusão a e-mails específicos.
  // Na Vercel, crie ADMIN_EMAILS=email1@x.com,email2@x.com
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (admins.length > 0 && !admins.includes((sessao.user.email ?? "").toLowerCase())) {
    return NextResponse.json({ error: "sem permissão para excluir" }, { status: 403 });
  }

  // 2) O paciente existe?
  const { data: paciente, error: erroBusca } = await supabase
    .from("pacientes")
    .select("id, cpf, origem, clinica_id")
    .eq("id", id)
    .maybeSingle();
  if (erroBusca) {
    console.error("excluir-paciente: erro na busca", erroBusca);
    return NextResponse.json({ error: "erro ao buscar paciente" }, { status: 500 });
  }
  if (!paciente) {
    return NextResponse.json({ error: "paciente não encontrado" }, { status: 404 });
  }

  // Isolamento multi-tenant: o usuário precisa ser da MESMA clínica do paciente
  // (as rotas de servidor usam service_role e passam por cima da RLS).
  const { data: daClinica } = await supabase.rpc("is_membro", {
    _user_id: sessao.user.id,
    _clinica_id: paciente.clinica_id,
  });
  if (!daClinica) {
    return NextResponse.json({ error: "paciente de outra clínica" }, { status: 403 });
  }

  // 3) Se veio do site, registra a exclusão para o webhook não recriar o paciente.
  let cpfHash: string | null = null;
  if (paciente.origem === "site" && paciente.cpf) {
    cpfHash = createHash("sha256").update(String(paciente.cpf).replace(/\D/g, "")).digest("hex");
    const { error } = await supabase.from("pacientes_excluidos").upsert({ cpf_hash: cpfHash });
    if (error) {
      console.error("excluir-paciente: erro ao registrar exclusão", error);
      return NextResponse.json({ error: "erro ao registrar exclusão" }, { status: 500 });
    }
  }

  // 4) Apaga todos os dados no banco (uma transação só).
  const { error: erroDelete } = await supabase.rpc("excluir_paciente", { p_id: id });
  if (erroDelete) {
    console.error("excluir-paciente: erro ao apagar", erroDelete);
    if (cpfHash) await supabase.from("pacientes_excluidos").delete().eq("cpf_hash", cpfHash);
    return NextResponse.json({ error: "erro ao excluir paciente" }, { status: 500 });
  }

  // 5) Apaga os arquivos (fotos, exames). Se falhar, o banco já está limpo.
  let arquivosOk = true;
  const clinicaId = (paciente.clinica_id as string | null) ?? null;
  for (const bucket of BUCKETS) {
    if (!(await apagarArquivos(supabase, bucket, id, clinicaId))) arquivosOk = false;
  }

  return NextResponse.json({ ok: true, arquivosRemovidos: arquivosOk });
}
