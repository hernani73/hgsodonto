'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { ehEquipe } from '@/lib/equipe';
import { ehRotaPublica } from '@/lib/publico';

function GuardiaoSessao({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [verificando, setVerificando] = useState(true);
  const [autenticado, setAutenticado] = useState(false);

  const isPaginaLogin = pathname === '/login';
  // Páginas do paciente (confirmação de consulta, orçamento) abrem sem login.
  const isPaginaPublica = ehRotaPublica(pathname);

  useEffect(() => {
    if (isPaginaPublica) return;
    let ativo = true;

    // Logado não basta: precisa ter papel de equipe. Quem não tem (ex.: paciente
    // com conta no site) é deslogado e volta para o login com um aviso.
    async function sessaoDaEquipe(userId: string | undefined): Promise<boolean> {
      if (!userId) return false;
      if (await ehEquipe(supabase, userId)) return true;
      await supabase.auth.signOut();
      if (ativo) router.replace('/login?acesso=negado');
      return false;
    }

    async function checarSessao() {
      const { data } = await supabase.auth.getSession();
      if (!ativo) return;

      const temSessao = Boolean(data.session);
      const liberado = temSessao && (await sessaoDaEquipe(data.session?.user.id));
      if (!ativo) return;

      setAutenticado(liberado);
      setVerificando(false);

      if (!temSessao && !isPaginaLogin) {
        router.replace('/login');
      } else if (liberado && isPaginaLogin) {
        router.replace('/agenda');
      }
    }

    checarSessao();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setAutenticado(false);
        if (pathname !== '/login') router.replace('/login');
        return;
      }
      // Não chamar o Supabase direto dentro deste callback (pode travar o cliente).
      setTimeout(async () => {
        const liberado = await sessaoDaEquipe(session.user.id);
        if (ativo) setAutenticado(liberado);
      }, 0);
    });

    return () => {
      ativo = false;
      listener.subscription.unsubscribe();
    };
  }, [pathname, isPaginaLogin, isPaginaPublica, router]);

  if (isPaginaLogin || isPaginaPublica) {
    return <>{children}</>;
  }

  return (
    <div className={verificando || !autenticado ? 'opacity-0 pointer-events-none' : ''}>
      {children}
    </div>
  );
}

export function ProtetorAcesso({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Carregando...</div>}>
      <GuardiaoSessao>{children}</GuardiaoSessao>
    </Suspense>
  );
}
