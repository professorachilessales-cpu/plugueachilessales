'use client';

import React, { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import {
  LayoutDashboard,
  Users,
  Image as ImageIcon,
  BookOpen,
  UserCheck,
  Calendar,
  Settings,
  X,
  History,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  LogOut,
  Server,
  Copy,
  Check,
} from 'lucide-react';
import { AllowedModule } from '@/lib/types';

interface SidebarProps {
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ isOpenMobile, onCloseMobile }: SidebarProps) {
  const pathname = usePathname() || '';
  const { role, sidebarCollapsed, toggleSidebarCollapsed, currentUser, authenticatedUser, logout, professores } = useApp();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [serverIp, setServerIp] = useState<string | null>(null);
  const [serverPort, setServerPort] = useState<string | null>(null);
  const [copiedIp, setCopiedIp] = useState(false);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    let active = true;
    fetch('/api/server-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.ip) {
          setServerIp(data.ip);
          if (data.port) setServerPort(String(data.port));
        } else if (typeof window !== 'undefined') {
          setServerIp(window.location.hostname || 'localhost');
        }
      })
      .catch(() => {
        if (active && typeof window !== 'undefined') {
          setServerIp(window.location.hostname || 'localhost');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopyServerIp = () => {
    if (!serverIp || typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(serverIp).then(() => {
      setCopiedIp(true);
      setTimeout(() => setCopiedIp(false), 2000);
    }).catch(() => {});
  };

  // Usuário efetivamente logado no sistema (prioriza o usuário autenticado da sessão)
  const usuarioLogado = authenticatedUser || currentUser;

  // Vincula o registro oficial do professor do banco de dados para exibir o Nome Completo
  const professorVinculado = useMemo(() => {
    if (role !== 'professor' && usuarioLogado?.role !== 'professor') return null;
    return professores.find((p) => {
      const cpfLimpoUser = usuarioLogado?.cpf?.replace(/\D/g, '');
      const cpfLimpoProf = p.cpf?.replace(/\D/g, '');
      if (cpfLimpoUser && cpfLimpoProf && cpfLimpoUser === cpfLimpoProf) return true;
      if (usuarioLogado?.id && (p.id === usuarioLogado.id || (p as any).user_id === usuarioLogado.id)) return true;
      if (usuarioLogado?.email && p.email && usuarioLogado.email.toLowerCase() === p.email.toLowerCase()) return true;
      if (usuarioLogado?.name && p.nome_completo && usuarioLogado.name.toLowerCase() === p.nome_completo.toLowerCase()) return true;
      return false;
    });
  }, [role, usuarioLogado, professores]);

  const nomeExibicaoUsuario = 
    professorVinculado?.nome_completo || 
    usuarioLogado?.name || 
    (role === 'professor' ? 'Professor' : 'Administrador');

  interface NavItem {
    title: string;
    href: string;
    icon: any;
    roles: string[];
    module?: AllowedModule;
    highlight?: boolean;
    badge?: string;
  }

  const allNavItems: NavItem[] = [
    {
      title: 'Dashboard',
      href: '/dashboard',
      icon: LayoutDashboard,
      roles: ['admin', 'direcao', 'professor'],
    },
    {
      title: 'Estudantes & Relatórios',
      href: '/estudantes',
      icon: Users,
      roles: ['admin', 'direcao'],
    },
    {
      title: 'Fotograma da Turma',
      href: '/fotograma',
      icon: ImageIcon,
      roles: ['admin', 'direcao', 'professor'],
      module: 'FOTOGRAMA' as AllowedModule,
      highlight: true,
    },
    {
      title: 'Turmas & Horários',
      href: '/turmas',
      icon: BookOpen,
      roles: ['admin', 'direcao'],
    },
    {
      title: 'Ficha Funcional & Faltas',
      href: '/professores',
      icon: UserCheck,
      roles: ['admin', 'direcao'],
    },
    {
      title: 'Calendário & Eventos',
      href: '/calendario',
      icon: Calendar,
      roles: ['admin', 'direcao', 'professor'],
      module: 'CALENDARIO' as AllowedModule,
    },
    {
      title: 'Auditoria',
      href: '/auditoria',
      icon: History,
      roles: ['admin', 'direcao'],
    },
    {
      title: 'Configurações',
      href: '/configuracoes',
      icon: Settings,
      roles: ['admin', 'direcao'],
    },
  ];

  // Regra crítica de RBAC:
  // - Perfil GERAL (Apoio/Não Administrativo): estritamente Fotograma e Calendário
  // - Perfil PROFESSOR (Docente): Dashboard, Fotograma, Calendário
  // - Administrador / Direção: acesso a todos os módulos
  const isGeral = currentUser?.funcao_tipo === 'GERAL';
  const isAdminOrDirecao = role === 'admin' || role === 'direcao';

  const visibleNavItems = allNavItems.filter((item) => {
    // Funcionário Geral/Apoio: somente Fotograma e Calendário
    if (isGeral && !isAdminOrDirecao) {
      return item.href === '/fotograma' || item.href === '/calendario';
    }

    if (!item.roles.includes(role)) return false;

    if (role === 'professor' && 'module' in item && item.module) {
      const allowed = currentUser?.allowed_modules || ['PROFILE', 'FOTOGRAMA', 'CALENDARIO'];
      return allowed.includes(item.module as AllowedModule);
    }
    return true;
  });

  return (
    <>
      {/* Overlay Mobile */}
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar Container: w-64 (~256px) expandida, w-[72px] contraída */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col border-r border-slate-200 bg-[#FAFAFA] shadow-[1px_0_4px_rgba(0,0,0,0.03)] dark:border-school-dark-border dark:bg-school-dark-surface dark:shadow-none transition-all duration-300 ease-in-out lg:translate-x-0 print:hidden ${
          isOpenMobile ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'
        } ${sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-64'}`}
      >
        {/* Cabeçalho da Sidebar */}
        <div
          className={`flex h-16 items-center border-b border-slate-200 dark:border-school-dark-border transition-all ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <Link
            href="/"
            className="flex items-center gap-2.5 overflow-hidden"
            title="PLUGUE - Gestão Educacional"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-plugue.png"
              alt="Brasão do Sistema PLUGUE"
              className="h-9 w-9 min-w-[36px] rounded-xl object-contain bg-white dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700 shadow-sm"
            />
            {!sidebarCollapsed && (
              <div className="flex flex-col whitespace-nowrap overflow-hidden transition-all duration-200">
                <span className="text-base font-black tracking-tight text-school-blue-800 dark:text-white uppercase leading-tight">
                  PLUGUE
                </span>
                <span className="text-[10px] font-bold text-school-gold-600 dark:text-school-gold-400 tracking-wider">
                  GESTÃO EDUCACIONAL
                </span>
              </div>
            )}
          </Link>

          {/* Botão de Fechar no Mobile */}
          <button
            onClick={onCloseMobile}
            aria-label="Fechar Menu"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Botão de Alternância Retrátil (Desktop) */}
          <button
            onClick={toggleSidebarCollapsed}
            aria-label={sidebarCollapsed ? 'Expandir Menu' : 'Recolher Menu'}
            title={sidebarCollapsed ? 'Expandir Menu Lateral (256px)' : 'Recolher Menu Lateral (72px)'}
            className="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-all"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Indicador do Nível de Acesso Ativo (RBAC) & Bloco Informativo de Módulos */}
        {!sidebarCollapsed ? (
          <div className="mx-3 mt-3 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs dark:border-slate-800 dark:bg-slate-900/60 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Perfil Ativo
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                  role === 'admin' || role === 'direcao'
                    ? 'bg-school-blue-100 text-school-blue-800 dark:bg-school-blue-950 dark:text-school-blue-300'
                    : isGeral
                    ? 'bg-purple-100 text-purple-900 dark:bg-purple-950 dark:text-purple-300'
                    : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-school-gold-300'
                }`}
              >
                {role === 'admin' ? (
                  <>
                    <ShieldCheck className="h-3 w-3" />
                    <span>Secretaria / Admin</span>
                  </>
                ) : role === 'direcao' ? (
                  <>
                    <ShieldCheck className="h-3 w-3" />
                    <span>Direção</span>
                  </>
                ) : isGeral ? (
                  <>
                    <Users className="h-3 w-3" />
                    <span>Apoio / Geral</span>
                  </>
                ) : (
                  <>
                    <GraduationCap className="h-3 w-3" />
                    <span>Docente</span>
                  </>
                )}
              </span>
            </div>
            <p className="mt-1 text-xs font-semibold text-slate-800 dark:text-slate-200 truncate" title={nomeExibicaoUsuario}>
              {nomeExibicaoUsuario}
            </p>

            {/* Bloco Informativo de Módulos Habilitados */}
            <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Módulos Habilitados:
              </p>
              <div className="mt-1 flex flex-wrap gap-1">
                {role === 'admin' || role === 'direcao' ? (
                  <span className="inline-block rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    Acesso Completo (Gestão)
                  </span>
                ) : isGeral ? (
                  <>
                    <span className="inline-block rounded-md bg-purple-50 px-1.5 py-0.5 text-[9px] font-semibold text-purple-700 dark:bg-purple-950/60 dark:text-purple-300">
                      Fotograma
                    </span>
                    <span className="inline-block rounded-md bg-purple-50 px-1.5 py-0.5 text-[9px] font-semibold text-purple-700 dark:bg-purple-950/60 dark:text-purple-300">
                      Calendário
                    </span>
                  </>
                ) : (
                  <>
                    <span className="inline-block rounded-md bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-school-gold-300">
                      Dashboard
                    </span>
                    <span className="inline-block rounded-md bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-school-gold-300">
                      Fotograma
                    </span>
                    <span className="inline-block rounded-md bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-school-gold-300">
                      Calendário
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Bloco Informativo do IP do Servidor Local */}
            <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1 min-w-0">
                <Server className="h-3 w-3 shrink-0 text-slate-400 dark:text-slate-500" />
                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 whitespace-nowrap">
                  IP Servidor:
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyServerIp}
                disabled={!serverIp}
                title={
                  serverIp
                    ? `IP do servidor local: ${serverIp}${serverPort ? ` (porta ${serverPort})` : ''} — Clique para copiar`
                    : 'Obtendo IP do servidor...'
                }
                className="inline-flex items-center gap-1 rounded-md bg-slate-100 hover:bg-slate-200 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition-colors truncate max-w-[130px] disabled:opacity-60"
              >
                <span className="truncate">{serverIp || '...'}</span>
                {serverIp && (
                  copiedIp ? (
                    <Check className="h-2.5 w-2.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="h-2.5 w-2.5 shrink-0 text-slate-400 dark:text-slate-500" />
                  )
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="mx-auto mt-3 group relative flex items-center justify-center">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                role === 'admin' || role === 'direcao'
                  ? 'border-school-blue-200 bg-school-blue-50 text-school-blue-700 dark:border-school-blue-900 dark:bg-school-blue-950/60 dark:text-school-blue-300'
                  : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/60 dark:text-school-gold-300'
              }`}
            >
              {role === 'admin' || role === 'direcao' ? (
                <ShieldCheck className="h-4 w-4" />
              ) : (
                <GraduationCap className="h-4 w-4" />
              )}
            </div>

            {/* Tooltip flutuante do perfil */}
            <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 z-50 hidden group-hover:flex items-center pointer-events-none">
              <div className="whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-xl dark:bg-slate-800 dark:border dark:border-slate-700">
                <span className="block font-bold">
                  {role === 'admin' ? 'Perfil: Administrador' : role === 'direcao' ? 'Perfil: Direção' : 'Perfil: Professor'}
                </span>
                <span className="text-[10px] text-slate-300">
                  {nomeExibicaoUsuario}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Lista de Navegação Principal */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto px-2.5 py-4 scrollbar-thin">
          {visibleNavItems.map((item) => {
            const isActive = pathname === item.href || (item.href === '/dashboard' && pathname === '/') || (item.href !== '/' && item.href !== '/dashboard' && pathname.startsWith(item.href));
            const isPending = pendingHref === item.href && !isActive;
            const Icon = item.icon;

            return (
              <div key={item.href} className="group relative">
                <Link
                  href={item.href}
                  prefetch={true}
                  onClick={() => {
                    if (!isActive) setPendingHref(item.href);
                    onCloseMobile();
                  }}
                  className={`flex w-full min-h-[48px] items-center rounded-xl px-3 py-2.5 text-xs font-semibold transition-all duration-150 ${
                    sidebarCollapsed ? 'justify-center' : 'justify-between'
                  } ${
                    isActive || isPending
                      ? 'bg-school-blue-50 text-school-blue-900 font-bold border-l-4 border-school-blue-800 shadow-xs dark:bg-school-dark-surfaceSecondary dark:text-school-gold-400 dark:border-school-gold-400'
                      : 'text-slate-700 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-school-dark-hover dark:hover:text-white'
                  }`}
                >
                  <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'gap-3 min-w-0'}`}>
                    <Icon
                      className={`h-5 w-5 flex-shrink-0 transition-colors duration-150 ${
                        isActive || isPending
                          ? 'text-school-blue-700 dark:text-school-gold-400'
                          : 'text-slate-400 group-hover:text-school-blue-600 dark:text-slate-400 dark:group-hover:text-school-gold-400'
                      }`}
                    />
                    {!sidebarCollapsed && (
                      <span className="truncate">{item.title}</span>
                    )}
                  </div>

                  {!sidebarCollapsed && isPending && (
                    <span className="ml-2 h-3.5 w-3.5 flex-shrink-0 animate-spin rounded-full border-2 border-school-blue-600 border-t-transparent dark:border-school-gold-400 dark:border-t-transparent" />
                  )}

                  {!sidebarCollapsed && item.badge && (
                    <span
                      className={`ml-2 flex-shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        isActive
                          ? 'bg-school-blue-800 text-white dark:bg-school-gold-500 dark:text-slate-950'
                          : item.highlight
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>

                {/* Tooltip Flutuante no Modo Contraído (sidebarCollapsed = true) */}
                {sidebarCollapsed && (
                  <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 z-50 hidden group-hover:flex items-center pointer-events-none">
                    <div className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-xl dark:bg-slate-800 dark:border dark:border-slate-700 animate-in fade-in-0 zoom-in-95 duration-150">
                      <span>{item.title}</span>
                      {item.badge && (
                        <span className="rounded bg-school-blue-600/50 text-school-blue-200 px-1.5 py-0.5 text-[10px] font-bold">
                          {item.badge}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Rodapé da Sidebar */}
        <div className="border-t border-slate-200 p-3 dark:border-school-dark-border space-y-2">
          {sidebarCollapsed && (
            <div className="flex justify-center">
              <button
                onClick={toggleSidebarCollapsed}
                title="Expandir Menu Lateral"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Botão de Sair / Deslogar no Rodapé da Barra Lateral */}
          <button
            onClick={logout}
            title="Encerrar Sessão e Sair do Sistema"
            className={`w-full flex items-center rounded-xl p-2.5 text-xs font-bold transition-all ${
              sidebarCollapsed
                ? 'justify-center text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60'
                : 'gap-2.5 bg-rose-50/70 text-rose-700 hover:bg-rose-100 border border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50 dark:hover:bg-rose-900/60 shadow-sm'
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            {!sidebarCollapsed && <span>Sair do Sistema</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
