'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { ehEquipe } from '@/lib/equipe';
import { DEMO_EMAIL, DEMO_SENHA, MODO_DEMO } from '@/lib/demo';
import { Lock, Mail, LogIn, ShieldCheck } from 'lucide-react';

const MSG_NEGADO =
  'Este acesso é exclusivo da equipe da clínica. Se você é paciente, use a área do paciente no site.';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState(MODO_DEMO ? DEMO_EMAIL : '');
  const [senha, setSenha] = useState(MODO_DEMO ? DEMO_SENHA : '');
  const [loading, setLoading] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: 'erro' | 'sucesso'; texto: string } | null>(null);

  // Vindo do protetor de acesso: a pessoa logou, mas não é da equipe.
  const acessoNegado = useSearchParams().get('acesso') === 'negado';
  const aviso = mensagem ?? (acessoNegado ? { tipo: 'erro' as const, texto: MSG_NEGADO } : null);

  // Novas contas da equipe são criadas pelo administrador no Supabase
  // (Authentication → Users) e recebem o papel em public.user_roles.
  async function handleAutenticacao(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMensagem(null);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: senha,
    });

    if (error || !data.user) {
      setLoading(false);
      setMensagem({ tipo: 'erro', texto: 'E-mail ou senha incorretos.' });
      return;
    }

    if (!(await ehEquipe(supabase, data.user.id))) {
      await supabase.auth.signOut();
      setLoading(false);
      setMensagem({ tipo: 'erro', texto: MSG_NEGADO });
      return;
    }

    setLoading(false);
    router.push('/agenda');
    router.refresh();
  }

  return (
    <div className="min-h-screen w-full bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Cabeçalho da Marca */}
        <div className="bg-slate-950 p-8 text-center border-b border-slate-800">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-marca-500/10 text-marca-400 mb-3">
            <ShieldCheck size={28} />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">HGSOdonto</h1>
          <p className="text-xs text-slate-400 mt-1">
            Acesso restrito a profissionais e equipe autorizada
          </p>
        </div>

        {/* Formulário */}
        <form onSubmit={handleAutenticacao} className="p-8 space-y-5">
          {MODO_DEMO && (
            <div className="p-3 rounded-lg text-xs border bg-amber-50 text-amber-800 border-amber-200">
              <strong>Demonstração com dados fictícios.</strong> O acesso já vem preenchido: é só clicar em
              &quot;Entrar no Sistema&quot;. Nenhum e-mail ou mensagem é enviado a pessoas reais.
            </div>
          )}

          {aviso && (
            <div
              className={`p-3 rounded-lg text-xs font-medium border ${
                aviso.tipo === 'erro'
                  ? 'bg-red-50 text-red-700 border-red-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
            >
              {aviso.texto}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1.5">
              E-mail Profissional
            </label>
            <div className="relative">
              <Mail size={22} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="doutor@clinica.com.br"
                className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-marca-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1.5">
              Senha de Acesso
            </label>
            <div className="relative">
              <Lock size={22} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="password"
                required
                minLength={6}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-marca-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-marca-600 hover:bg-marca-700 text-white py-2.5 rounded-lg text-sm font-semibold shadow-sm transition disabled:opacity-50"
          >
            <LogIn size={22} />
            {loading ? 'Verificando...' : 'Entrar no Sistema'}
          </button>

        </form>
      </div>
    </div>
  );
}
