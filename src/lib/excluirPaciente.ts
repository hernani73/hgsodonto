import { supabase } from '@/lib/supabase';

// Exclui o paciente pela rota do servidor, que também apaga fotos e exames do
// Storage e impede que o webhook do site recrie o paciente.
// Lança um Error com mensagem pronta para mostrar ao usuário.
export async function excluirPacienteNoServidor(pacienteId: string): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Sessão expirada. Entre novamente.');

  const res = await fetch(`/api/pacientes/${pacienteId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const corpo = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(corpo.error ?? 'Não foi possível excluir o paciente.');
}
