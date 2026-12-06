'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChevronDown,
  DatabaseBackup,
  LogOut,
  Menu,
  Pin,
  PinOff,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { ehRotaPublica } from '@/lib/publico';
import { planoAtual, type Plano } from '@/lib/planos';
import { BuscaGlobal } from './BuscaGlobal';
import {
  acoesRapidasParaPlano,
  gruposMenuParaPlano,
  itensMenuParaPlano,
  itemAtivo,
  telaAtual,
  type AcaoRapida,
  type ItemMenu,
} from './navegacao';

// O menu lateral fica só com ícones e abre por cima do conteúdo ao passar o mouse.
// "Fixado" mantém o menu aberto, ocupando espaço, como antes.
const CHAVE_MENU_FIXADO = 'hgs:menu-fixado';

// Preferência guardada no navegador (com cópia em memória se o armazenamento falhar).
let fixadoMemoria = false;
const ouvintesMenu = new Set<() => void>();
function lerMenuFixado(): boolean {
  try {
    return localStorage.getItem(CHAVE_MENU_FIXADO) === '1';
  } catch {
    return fixadoMemoria;
  }
}
function gravarMenuFixado(valor: boolean) {
  fixadoMemoria = valor;
  try {
    localStorage.setItem(CHAVE_MENU_FIXADO, valor ? '1' : '0');
  } catch {
    /* fica só em memória */
  }
  ouvintesMenu.forEach((f) => f());
}
function assinarMenu(f: () => void) {
  ouvintesMenu.add(f);
  return () => {
    ouvintesMenu.delete(f);
  };
}

function itensBarraInferior(plano: Plano | null): ItemMenu[] {
  const itens = itensMenuParaPlano(plano);
  return ['/agenda', '/pacientes', '/crm', '/painel']
    .map((href) => itens.find((i) => i.href === href))
    .filter((i): i is ItemMenu => Boolean(i))
    .map((i) => ({ ...i, rotulo: i.href === '/crm' ? 'CRM' : i.rotulo }));
}

interface Usuario {
  nome: string;
  email: string;
}

function iniciais(nome: string): string {
  const partes = nome.replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean);
  return ((partes[0]?.[0] ?? '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase() || '?';
}

function Marca({ recolhido }: { recolhido?: boolean }) {
  return (
    <Link href="/agenda" className="flex items-center gap-2.5 min-w-0" title="SorriGo">
      <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-marca-400 to-marca-700 flex items-center justify-center shrink-0 shadow-sm">
        <svg viewBox="0 0 24 24" className="w-6 h-6 text-white" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M7.5 3.5c-2.2 0-4 1.8-4 4.3 0 2 .8 3.4 1.4 5 .7 1.9.8 7.7 2.9 7.7 1.7 0 1.6-4.5 2.3-5.8.4-.8 1.4-.8 1.8 0 .7 1.3.6 5.8 2.3 5.8 2.1 0 2.2-5.8 2.9-7.7.6-1.6 1.4-3 1.4-5 0-2.5-1.8-4.3-4-4.3-1.6 0-2.4.9-4.5.9S9.1 3.5 7.5 3.5Z" />
        </svg>
      </span>
      {!recolhido && (
        <span className="leading-tight min-w-0">
          <span className="block text-[15px] font-bold tracking-tight text-white">
            Sorri<span className="text-marca-300 font-semibold">Go</span>
          </span>
          <span className="block text-[12px] text-slate-400 truncate">Gestão odontológica</span>
        </span>
      )}
    </Link>
  );
}

function MenuLateral({
  pathname,
  recolhido,
  plano,
  onNavegar,
}: {
  pathname: string | null;
  recolhido: boolean;
  plano: Plano | null;
  onNavegar?: () => void;
}) {
  return (
    <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-3 space-y-4 baixa:py-1 baixa:space-y-1.5">
      {gruposMenuParaPlano(plano).map((grupo) => (
        <div key={grupo.titulo}>
          {recolhido ? (
            <div className="mx-2 mb-2 border-t border-menu-borda" />
          ) : (
            <p className="px-2.5 mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-slate-500">
              {grupo.titulo}
            </p>
          )}
          <ul className="space-y-0.5">
            {grupo.itens.map((item) => {
              const Icone = item.icone;
              const ativo = itemAtivo(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavegar}
                    title={recolhido ? item.rotulo : item.descricao}
                    aria-current={ativo ? 'page' : undefined}
                    className={`group relative flex items-center gap-3 rounded-lg text-[15px] transition-colors ${
                      recolhido ? 'justify-center h-14 baixa:h-9' : 'px-3 py-2.5 baixa:py-1.5'
                    } ${
                      ativo
                        ? 'bg-marca-600 text-white font-semibold shadow-sm shadow-marca-950/40'
                        : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <Icone className={`w-7 h-7 baixa:w-5 baixa:h-5 shrink-0 ${ativo ? '' : 'text-slate-400 group-hover:text-white'}`} />
                    {!recolhido && <span className="truncate">{item.rotulo}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function BotaoNovo({ plano }: { plano: Plano | null }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const acoes: AcaoRapida[] = acoesRapidasParaPlano(plano);

  useEffect(() => {
    if (!aberto) return;
    function fora(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false);
    }
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [aberto]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        className="inline-flex items-center gap-1.5 bg-marca-600 hover:bg-marca-700 text-white text-xs font-semibold pl-2.5 pr-2 py-2 baixa:py-1.5 rounded-lg shadow-sm transition-colors"
      >
        <Plus size={19} />
        <span className="hidden sm:inline">Novo</span>
        <ChevronDown size={16} className="opacity-80" />
      </button>
      {aberto && (
        <div className="absolute right-0 mt-1.5 w-56 bg-white rounded-xl shadow-xl ring-1 ring-slate-900/10 p-1.5 z-50">
          {acoes.map((a) => {
            const Icone = a.icone;
            return (
              <Link
                key={a.href}
                href={a.href}
                onClick={() => setAberto(false)}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-slate-700 hover:bg-marca-50 hover:text-marca-800"
              >
                <span className="w-7 h-7 rounded-lg bg-marca-50 text-marca-600 flex items-center justify-center">
                  <Icone size={18} />
                </span>
                <span className="font-medium">{a.rotulo}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function MenuUsuario({ usuario, onSair }: { usuario: Usuario | null; onSair: () => void }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!aberto) return;
    function fora(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false);
    }
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [aberto]);

  const nome = usuario?.nome || usuario?.email || '';

  // Atalho do backup: só aparece se o servidor confirmar que é o desenvolvedor.
  // A pergunta é feita quando o menu abre; a tela e a API conferem de novo.
  const [desenvolvedor, setDesenvolvedor] = useState(false);
  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    async function conferir() {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      const resposta = await fetch('/api/desenvolvedor/backup', {
        headers: { Authorization: `Bearer ${data.session.access_token}` },
      });
      if (ativo) setDesenvolvedor(resposta.ok);
    }
    conferir().catch(() => {});
    return () => {
      ativo = false;
    };
  }, [aberto]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        title={nome}
        className="flex items-center gap-2 rounded-full sm:rounded-lg sm:pl-1 sm:pr-2 sm:py-1 baixa:py-0 hover:bg-slate-100 transition-colors"
      >
        <span className="w-10 h-10 baixa:w-8 baixa:h-8 rounded-full bg-marca-100 text-marca-700 text-sm font-bold flex items-center justify-center">
          {iniciais(nome)}
        </span>
        <span className="hidden lg:block text-left leading-tight baixa:leading-none max-w-40">
          <span className="block text-xs font-semibold text-slate-700 truncate">{usuario?.nome || 'Minha conta'}</span>
          <span className="block text-[12px] text-slate-400 truncate">{usuario?.email}</span>
        </span>
        <ChevronDown size={16} className="hidden lg:block text-slate-400" />
      </button>
      {aberto && (
        <div className="absolute right-0 mt-1.5 w-60 bg-white rounded-xl shadow-xl ring-1 ring-slate-900/10 p-1.5 z-50">
          <div className="px-2.5 py-2 border-b border-slate-100 mb-1">
            <p className="text-xs font-semibold text-slate-700 truncate">{usuario?.nome || 'Minha conta'}</p>
            <p className="text-[13px] text-slate-400 truncate">{usuario?.email}</p>
          </div>
          {desenvolvedor && (
            <Link
              href="/desenvolvedor/backup"
              onClick={() => setAberto(false)}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-slate-700 hover:bg-marca-50 hover:text-marca-800"
            >
              <DatabaseBackup size={14} /> Backup das clínicas
            </Link>
          )}
          <button
            type="button"
            onClick={onSair}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-red-600 hover:bg-red-50"
          >
            <LogOut size={18} /> Sair do sistema
          </button>
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const fixado = useSyncExternalStore(assinarMenu, lerMenuFixado, () => false);
  const [sobreMenu, setSobreMenu] = useState(false);
  const temporizadorMenu = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [gavetaAberta, setGavetaAberta] = useState(false);
  const [buscaAberta, setBuscaAberta] = useState(false);
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [plano, setPlano] = useState<Plano | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user;
      if (!u) return;
      const meta = u.user_metadata ?? {};
      setUsuario({
        nome: String(meta.nome || meta.full_name || meta.name || ''),
        email: u.email ?? '',
      });
    });
    planoAtual().then(setPlano);
  }, []);

  useEffect(
    () => () => {
      if (temporizadorMenu.current) clearTimeout(temporizadorMenu.current);
    },
    []
  );

  useEffect(() => {
    function atalho(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setBuscaAberta((b) => !b);
      } else if (e.key === 'Escape') {
        setGavetaAberta(false);
      }
    }
    window.addEventListener('keydown', atalho);
    return () => window.removeEventListener('keydown', atalho);
  }, []);

  if (pathname === '/login' || pathname === '/desenvolvedor/backup' || ehRotaPublica(pathname)) {
    return <>{children}</>;
  }

  // Pequeno atraso para o menu não abrir quando o mouse só passa por cima a caminho de outro lugar.
  function abrirMenuFlutuante() {
    if (temporizadorMenu.current) clearTimeout(temporizadorMenu.current);
    temporizadorMenu.current = setTimeout(() => setSobreMenu(true), 120);
  }
  function fecharMenuFlutuante() {
    if (temporizadorMenu.current) clearTimeout(temporizadorMenu.current);
    temporizadorMenu.current = setTimeout(() => setSobreMenu(false), 150);
  }
  function alternarFixado() {
    gravarMenuFixado(!fixado);
    setSobreMenu(false);
  }

  const expandido = fixado || sobreMenu;
  const flutuando = sobreMenu && !fixado;

  async function sair() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  const { item: tela, grupo } = telaAtual(pathname);
  const IconeTela = tela?.icone;

  return (
    <div className="flex h-screen overflow-hidden bg-background text-slate-700">
      {/* Menu lateral (computador): só ícones; abre por cima ao passar o mouse, ou fica fixado aberto */}
      <div
        className={`hidden md:block relative shrink-0 transition-[width] duration-200 ${
          fixado ? 'w-64' : 'w-20'
        }`}
      >
        <aside
          onMouseEnter={abrirMenuFlutuante}
          onMouseLeave={fecharMenuFlutuante}
          onFocus={abrirMenuFlutuante}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) fecharMenuFlutuante();
          }}
          className={`absolute inset-y-0 left-0 z-40 flex flex-col bg-menu text-white transition-[width,box-shadow] duration-200 ${
            expandido ? 'w-64' : 'w-20'
          } ${flutuando ? 'shadow-2xl shadow-slate-900/40' : ''}`}
        >
          <div className={`h-16 baixa:h-11 flex items-center border-b border-menu-borda ${expandido ? 'px-4' : 'justify-center'}`}>
            <Marca recolhido={!expandido} />
          </div>
          <MenuLateral pathname={pathname} recolhido={!expandido} plano={plano} onNavegar={() => setSobreMenu(false)} />
          <button
            type="button"
            onClick={alternarFixado}
            title={fixado ? 'Soltar menu (volta a mostrar só os ícones)' : 'Fixar menu aberto'}
            className={`h-11 baixa:h-9 flex items-center gap-2 border-t border-menu-borda text-slate-400 hover:text-white hover:bg-white/[0.04] text-xs whitespace-nowrap ${
              expandido ? 'px-5' : 'justify-center'
            }`}
          >
            {fixado ? <PinOff size={20} /> : <Pin size={20} />}
            {expandido && (fixado ? 'Soltar menu' : 'Fixar menu aberto')}
          </button>
        </aside>
      </div>

      {/* Menu em gaveta (celular) */}
      {gavetaAberta && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setGavetaAberta(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-menu text-white flex flex-col shadow-2xl">
            <div className="h-16 flex items-center justify-between px-4 border-b border-menu-borda">
              <Marca />
              <button type="button" onClick={() => setGavetaAberta(false)} className="p-1.5 text-slate-400 hover:text-white">
                <X size={22} />
              </button>
            </div>
            <MenuLateral pathname={pathname} recolhido={false} plano={plano} onNavegar={() => setGavetaAberta(false)} />
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Barra superior */}
        <header className="h-16 baixa:h-11 bg-white/90 backdrop-blur border-b border-slate-200 flex items-center gap-3 px-3 md:px-5 shrink-0 z-30">
          <button
            type="button"
            onClick={() => setGavetaAberta(true)}
            className="md:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:bg-slate-100"
            title="Abrir menu"
          >
            <Menu size={22} />
          </button>

          <div className="min-w-0 flex items-center gap-2.5">
            {IconeTela && (
              <span className="hidden sm:flex w-11 h-11 baixa:w-8 baixa:h-8 baixa:[&_svg]:w-5 baixa:[&_svg]:h-5 rounded-xl bg-marca-50 text-marca-600 items-center justify-center shrink-0">
                <IconeTela size={26} />
              </span>
            )}
            <div className="min-w-0 leading-tight">
              {grupo && <p className="hidden sm:block baixa:hidden text-[12px] font-medium uppercase tracking-wider text-slate-400">{grupo}</p>}
              <p className="text-sm font-semibold text-slate-800 truncate">{tela?.rotulo ?? 'SorriGo'}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setBuscaAberta(true)}
            className="ml-auto md:ml-6 flex items-center gap-2 h-11 baixa:h-8 px-3.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-white hover:border-marca-300 text-slate-400 text-xs transition-colors md:flex-1 md:max-w-md"
            title="Buscar (Ctrl+K)"
          >
            <Search size={19} />
            <span className="hidden md:inline flex-1 text-left truncate">Buscar paciente, tela ou ação...</span>
            <kbd className="hidden md:inline text-[12px] font-sans px-1.5 py-0.5 rounded border border-slate-200 bg-white text-slate-500">
              Ctrl K
            </kbd>
          </button>

          <div className="flex items-center gap-2 md:ml-auto">
            <BotaoNovo plano={plano} />
            <MenuUsuario usuario={usuario} onSair={sair} />
          </div>
        </header>

        <main className="flex-1 overflow-auto bg-white pb-16 md:pb-0">{children}</main>
      </div>

      {/* Barra inferior (celular) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 flex justify-around px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
        {itensBarraInferior(plano).map((it) => {
          const Icone = it.icone;
          const ativo = itemAtivo(pathname, it.href);
          return (
            <Link
              key={it.href}
              href={it.href}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg min-w-14 ${
                ativo ? 'text-marca-600 font-semibold' : 'text-slate-500'
              }`}
            >
              <Icone size={24} strokeWidth={ativo ? 2.4 : 1.9} />
              <span className="text-[12px]">{it.rotulo}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setGavetaAberta(true)}
          className="flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg min-w-14 text-slate-500"
        >
          <Menu size={24} strokeWidth={1.9} />
          <span className="text-[12px]">Mais</span>
        </button>
      </nav>

      {buscaAberta && <BuscaGlobal onFechar={() => setBuscaAberta(false)} />}
    </div>
  );
}
