import Link from 'next/link';
import { Lock } from 'lucide-react';
import { NOMES_PLANO } from '@/lib/planos';

/** Tela mostrada no lugar da tela normal quando o plano da clínica não inclui o recurso. */
export function RecursoBloqueado({ titulo }: { titulo: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-full min-h-[60vh] p-8 text-center">
      <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mb-4">
        <Lock size={26} />
      </div>
      <h1 className="text-lg font-bold text-slate-900">{titulo}</h1>
      <p className="text-sm text-slate-600 mt-2 max-w-sm">
        Esse recurso está disponível a partir do plano {NOMES_PLANO.consultorio}.
      </p>
      <Link
        href="/assinatura"
        className="mt-5 inline-flex items-center gap-2 bg-marca-600 hover:bg-marca-700 text-white text-sm font-semibold px-4 py-2.5 rounded-lg transition-colors"
      >
        Ver planos
      </Link>
    </div>
  );
}
