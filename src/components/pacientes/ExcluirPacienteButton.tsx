// Caminho no projeto: src/components/pacientes/ExcluirPacienteButton.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { excluirPacienteNoServidor } from "@/lib/excluirPaciente";

type Props = {
  pacienteId: string;
  pacienteNome: string;
};

export default function ExcluirPacienteButton({ pacienteId, pacienteNome }: Props) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [confirmacao, setConfirmacao] = useState("");
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const podeExcluir =
    confirmacao.trim().toLowerCase() === pacienteNome.trim().toLowerCase() && !excluindo;

  function fechar() {
    if (excluindo) return;
    setAberto(false);
    setConfirmacao("");
    setErro(null);
  }

  async function excluir() {
    setExcluindo(true);
    setErro(null);
    try {
      await excluirPacienteNoServidor(pacienteId);

      router.push("/pacientes");
      router.refresh();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro inesperado.");
      setExcluindo(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50"
      >
        Excluir paciente
      </button>

      {aberto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={fechar}
        >
          <div
            className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-semibold text-red-600">Excluir paciente</h2>
            <p className="mt-2 text-sm text-slate-700">
              Você vai apagar <strong>{pacienteNome}</strong> e <strong>todos</strong> os dados
              ligados a ele: odontograma, exames, financeiro, pagamentos, agenda e fotos.{" "}
              <strong>Esta ação não pode ser desfeita.</strong>
            </p>

            <label className="mt-4 block text-sm text-slate-700">
              Para confirmar, digite o nome do paciente:
              <input
                type="text"
                value={confirmacao}
                onChange={(e) => setConfirmacao(e.target.value)}
                placeholder={pacienteNome}
                autoFocus
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            {erro && <p className="mt-3 text-sm text-red-600">{erro}</p>}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={fechar}
                disabled={excluindo}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={excluir}
                disabled={!podeExcluir}
                className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {excluindo ? "Excluindo..." : "Excluir definitivamente"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
