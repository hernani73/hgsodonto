// Caminho no projeto: src/app/api/pacientes/[id]/route.ts
//
// Arquiva ou reativa o paciente. Não existe mais exclusão: o Código de Ética
// Odontológica obriga a guardar o prontuário, e a Lei 13.787/2018 fixa a guarda
// mínima em 20 anos a partir do último registro. Arquivado, o paciente some das
// listas e da agenda, mas prontuário, exames e fotos continuam guardados.
import { NextResponse } from "next/server";
import { usuarioDaEquipe } from "@/lib/equipe";
import { supabaseServidor } from "@/lib/supabase-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MOTIVO_MAX = 500; // o banco também corta em 500

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!UUID.test(id)) {
    return NextResponse.json({ error: "id inválido" }, { status: 400 });
  }

  const corpo = (await req.json().catch(() => null)) as
    | { arquivar?: unknown; motivo?: unknown }
    | null;
  if (!corpo || typeof corpo.arquivar !== "boolean") {
    return NextResponse.json({ error: "informe arquivar: true ou false" }, { status: 400 });
  }
  const arquivar = corpo.arquivar;
  const motivo =
    typeof corpo.motivo === "string" && corpo.motivo.trim()
      ? corpo.motivo.trim().slice(0, MOTIVO_MAX)
      : null;

  const supabase = supabaseServidor();
  if (!supabase) {
    console.error("arquivar-paciente: variáveis do Supabase não configuradas");
    return NextResponse.json({ error: "servidor mal configurado" }, { status: 500 });
  }

  // 1) Quem está pedindo? Precisa ser da equipe do gerenciador.
  const acesso = await usuarioDaEquipe(supabase, req);
  if ("erro" in acesso) {
    return NextResponse.json({ error: acesso.erro }, { status: acesso.status });
  }
  const sessao = acesso;

  // Opcional: restringe o arquivamento a e-mails específicos.
  // Na Vercel, crie ADMIN_EMAILS=email1@x.com,email2@x.com
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (admins.length > 0 && !admins.includes((sessao.user.email ?? "").toLowerCase())) {
    return NextResponse.json({ error: "sem permissão para arquivar" }, { status: 403 });
  }

  // 2) O paciente existe?
  const { data: paciente, error: erroBusca } = await supabase
    .from("pacientes")
    .select("id, clinica_id")
    .eq("id", id)
    .maybeSingle();
  if (erroBusca) {
    console.error("arquivar-paciente: erro na busca", erroBusca);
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

  // 3) Arquiva ou reativa. A função do banco informa ao histórico quem fez.
  const { error: erroUpdate } = await supabase.rpc("arquivar_paciente", {
    p_id: id,
    p_arquivar: arquivar,
    p_motivo: motivo,
    p_usuario_id: sessao.user.id,
    p_usuario_email: sessao.user.email ?? null,
  });
  if (erroUpdate) {
    console.error("arquivar-paciente: erro ao gravar", erroUpdate);
    return NextResponse.json({ error: "erro ao arquivar paciente" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, arquivado: arquivar });
}
