import { useEffect, useState } from 'react';
import { tokenSessao } from '@/lib/gestao';

export interface ClinicaAtual {
  nome: string;
  principal: boolean;
}

/**
 * Nome da clínica do usuário logado (null enquanto carrega). Carrega ao abrir a
 * tela para o WhatsApp abrir direto no clique, sem bloqueio de pop-up.
 */
export function useClinicaAtual(): ClinicaAtual | null {
  const [clinica, setClinica] = useState<ClinicaAtual | null>(null);

  useEffect(() => {
    let ativo = true;
    (async () => {
      const token = await tokenSessao();
      if (!token) return;
      const r = await fetch('/api/clinicas/atual', { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok && ativo) setClinica(await r.json());
    })().catch((e) => console.error('nome da clínica não carregado', e));
    return () => {
      ativo = false;
    };
  }, []);

  return clinica;
}
