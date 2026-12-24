'use client';

import { turmaAtiva } from '@/lib/status-turma';
import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { 
  UserRole, 
  EscolaConfig, 
  Turma, 
  Estudante, 
  Professor, 
  FaltaProfessor, 
  EventoEscolar,
  DocumentoEstudante,
  ActivityLog,
  ActivityLogActionType,
  ActivityLogDetails,
  EstudanteAfetadoLog,
  SystemUser,
  AllowedModule,
  SolicitacaoRelatorio,
  RelatorioProfessor,
  RelatorioConsolidado,
  NotificacaoAdmin,
  ObservacaoAluno,
  ObservacaoAuditoria,
  DocumentoEstudanteDrive,
  AtestadoProfessor,
  ReposicaoAula,
  StatusReposicaoAula,
  TipoObservacaoAluno,
  TipoDocumentoDrive,
  CalendarioCategoria
} from '@/lib/types';
import { 
  initialEscolaConfig, 
  initialProfessores, 
  initialFaltasProfessores, 
  initialTurmas,
  initialCategoriasEvento,
  initialActivityLogs,
  initialUsers,
  initialSolicitacoesRelatorio,
  initialRelatoriosProfessores,
  initialRelatoriosConsolidados,
  initialNotificacoesAdmin,
  initialObservacoesAluno,
  initialDocumentosEstudanteDrive,
  initialAtestadosProfessor,
  initialReposicoesAulas
} from '@/lib/mock-data';
import { obterProfessoresDocentesDaTurma, isProfessorAdministrativo, isProfessorApoio, isDocenteAptoRegencia } from '@/lib/pareceres-ia';
import { extrairPrimeiroESegundoNome, parseDataNascimento } from '@/lib/calendario-service';

interface AppContextType {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  role: UserRole;
  setRole: (role: UserRole) => void;
  escolaConfig: EscolaConfig;
  updateEscolaConfig: (newConfig: Partial<EscolaConfig>) => void;

  // Sidebar Retrátil
  sidebarCollapsed: boolean;
  toggleSidebarCollapsed: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;

  // Autenticação & Sessão
  isAuthenticated: boolean;
  isInitialized: boolean;
  carregandoDadosBanco: boolean;
  recarregarDadosBanco: () => Promise<void>;
  logout: () => Promise<void>;
  authenticatedUser: SystemUser | null;
  setAuthenticatedUser: (user: SystemUser | null) => void;
  isAdminSession: boolean;

  // Simulação Segura de Usuário Conectado
  simulatedProfessor: Professor | null;
  isSimulating: boolean;
  startSimulation: (professor: Professor) => void;
  stopSimulation: () => void;

  // Gestão de Usuários & RBAC
  users: SystemUser[];
  currentUser: SystemUser;
  setCurrentUser: (user: SystemUser) => void;
  addUser: (userData: { name: string; email?: string; cpf: string; role: UserRole; allowed_modules?: AllowedModule[]; is_active?: boolean }) => void;
  updateUser: (id: string, updates: Partial<SystemUser>) => void;
  resetUserPassword: (id: string) => void;
  changePassword: (userId: string, newPassword: string) => void;
  deleteUser: (id: string) => void;
  
  // Dados principais
  turmas: Turma[];
  estudantes: Estudante[];
  professores: Professor[];
  faltasProfessores: FaltaProfessor[];
  eventos: EventoEscolar[];
  categoriasEvento: CalendarioCategoria[];
  activityLogs: ActivityLog[];

  // 1. Relatórios Pedagógicos Colaborativos com IA
  solicitacoesRelatorio: SolicitacaoRelatorio[];
  relatoriosProfessores: RelatorioProfessor[];
  relatoriosConsolidados: RelatorioConsolidado[];
  notificacoesAdmin: NotificacaoAdmin[];
  addSolicitacaoRelatorio: (alunoId: string, adminId?: string, professoresIdsParam?: string[], obs?: string) => string;
  updateSolicitacaoRelatorio: (id: string, updates: Partial<SolicitacaoRelatorio>) => void;
  concluirSolicitacaoRelatorio: (solicitacaoId: string) => Promise<void>;
  salvarRascunhoProfessor: (relatorioId: string, rascunho: string) => void;
  limparRascunhoProfessor: (relatorioId: string) => void;
  updateRelatorioProfessor: (relatorioId: string, updates: Partial<RelatorioProfessor>) => void;
  deleteRelatorioProfessor: (relatorioId: string) => void;
  polirRelatorioComIA: (
    relatorioId: string, 
    rascunho: string, 
    dadosExtras?: { estudante?: Estudante; turma?: Turma; tentativa?: number; apiKey?: string }
  ) => Promise<string>;
  enviarRelatorioProfessor: (relatorioId: string, textoFinal: string) => Promise<void>;
  marcarNotificacaoLida: (notificacaoId: string) => void;
  marcarNotificacaoComoLida: (notificacaoId: string) => void;
  marcarTodasNotificacoesLidas: () => void;
  consolidarRelatorioComIA: (solicitacaoId: string, observacoesSecretaria?: string) => Promise<string>;
  salvarRelatorioConsolidado: (solicitacaoId: string, conteudoFinal: string, observacoesSecretaria?: string) => void;
  excluirSolicitacaoRelatorio: (solicitacaoId: string) => void;

  // 6. Observações Contínuas do Estudante (Ficha do Aluno) & Auditoria
  observacoesAluno: ObservacaoAluno[];
  observacoesAuditoria: ObservacaoAuditoria[];
  addObservacaoAluno: (alunoIdOrPayload: any, tipo?: any, texto?: any, cargo?: any, textoReal?: any, categoriaReal?: any) => Promise<ObservacaoAluno>;
  updateObservacaoAluno: (obsId: string, novoTexto: string) => Promise<void>;
  deleteObservacaoAluno: (obsId: string) => Promise<void>;

  // 7. Repositório Google Drive (Ficha do Estudante)
  documentosEstudanteDrive: DocumentoEstudanteDrive[];
  addDocumentoEstudanteDrive: (doc: DocumentoEstudanteDrive) => void;
  deleteDocumentoEstudanteDrive: (id: string, fileId?: string, nomeArquivo?: string, estudanteId?: string) => Promise<void>;

  // 8. Gestão de Atestados dos Professores
  atestadosProfessor: AtestadoProfessor[];
  addAtestadoProfessor: (atestado: Omit<AtestadoProfessor, 'id' | 'data_upload' | 'permite_exclusao'>) => void;
  deleteAtestadoProfessor: (id: string) => Promise<void> | void;
  aprovarAtestadoProfessor: (id: string, aprovar?: boolean) => void;

  // 8.1 Lógica de Débito & Reposição de Aulas (Regra dos 30 Dias)
  reposicoesAulas: ReposicaoAula[];
  registrarReposicaoAula: (reposicaoId: string, dados: { data_execucao: string; horario: string; conteudo: string }) => void;
  homologarReposicaoAula: (reposicaoId: string, homologarOuStatus?: boolean | string) => void;
  deleteReposicaoAula: (id: string) => void;
  addFaltaComReposicao: (dados: { professorId: string; professorNome: string; dataFalta: string; aulasFaltadas: number; justificativa: string; turmaId?: string }) => void;

  // Ações Estudantes
  addEstudante: (estudante: Omit<Estudante, 'id' | 'created_at' | 'documentos'>) => void | Promise<void>;
  updateEstudante: (id: string, updates: Partial<Estudante>) => void | Promise<void>;
  deleteEstudante: (id: string) => void | Promise<void>;
  addDocumentoToEstudante: (estudanteId: string, doc: Omit<DocumentoEstudante, 'id' | 'created_at' | 'estudante_id'>) => void;
  refreshEstudantes: (force?: boolean) => Promise<void>;

  // Ações Turmas & Controle de Status / Migração
  addTurma: (turma: Omit<Turma, 'id' | 'created_at' | 'grade_horaria'>) => void;
  updateTurma: (id: string, updates: Partial<Turma>) => void;
  toggleStatusTurma: (turmaId: string, novaAtiva: boolean) => Promise<void>;
  migrarEstudantes: (estudantesIds: string[], turmaOrigemId: string, turmaDestinoId: string) => Promise<void>;
  refreshTurmas: (force?: boolean) => Promise<void | { success: boolean; count?: number; error?: string }>;
  carregandoTurmas: boolean;

  // Ações Auditoria
  addActivityLog: (log: Omit<ActivityLog, 'id' | 'created_at'>) => Promise<ActivityLog>;
  refreshActivityLogs: () => Promise<void>;

  // Ações Professores & Faltas
  addProfessor: (prof: Omit<Professor, 'id' | 'created_at'>) => void;
  updateProfessor: (id: string, updates: Partial<Professor>) => void;
  deleteProfessor: (id: string) => Promise<void>;
  refreshProfessores: (force?: boolean) => Promise<void>;
  toggleProfessorApoio: (id: string) => void;
  toggleProfessorAdministrativo: (id: string) => void;
  addFaltaProfessor: (falta: Omit<FaltaProfessor, 'id' | 'created_at'>) => Promise<FaltaProfessor> | void;
  updateFaltaProfessor: (id: string, updates: Partial<FaltaProfessor>) => void;
  deleteFaltaProfessor: (id: string, fileId?: string, nomeArquivo?: string) => Promise<void>;
  deleteAtestadoFalta: (faltaId: string, fileId?: string, nomeArquivo?: string) => Promise<void>;
  toggleHomologarFalta?: (id: string) => void;
  pagarTodasAulasAusencia: (faltaId: string, usuarioId?: string, usuarioNome?: string) => Promise<void>;
  pagarParcialAusencia: (faltaId: string, dados: { aulasPagasQtd: number; dataReposicao?: string; observacao?: string; usuarioId?: string; usuarioNome?: string }) => Promise<void>;
  abonarAulasAusencia: (faltaId: string, usuarioId?: string, usuarioNome?: string) => Promise<void>;

  // Ações Eventos & Categorias
  addEvento: (evento: Omit<EventoEscolar, 'id' | 'created_at'>) => void | Promise<any>;
  updateEvento: (id: string, evento: Partial<EventoEscolar>) => void | Promise<any>;
  deleteEvento: (id: string, aPartirDeAno?: number) => void | Promise<any>;
  refreshEventos: (force?: boolean) => Promise<void>;
  addCategoriaEvento: (cat: Omit<CalendarioCategoria, 'id'>) => Promise<{ success: boolean; error?: string }>;
  updateCategoriaEvento: (id: string, cat: Partial<CalendarioCategoria>) => Promise<{ success: boolean; error?: string }>;
  deleteCategoriaEvento: (id: string) => Promise<{ success: boolean; error?: string }>;
  sincronizarFuncionariosCalendario: () => Promise<{
    success: boolean;
    totalProfessores?: number;
    cadastrados?: number;
    alterados?: number;
    inalterados?: number;
    semDataNascimento?: number;
    detalhes?: any[];
    error?: string;
  }>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<'light' | 'dark'>('light');
  const [role, setRoleState] = useState<UserRole>('admin');
  const [escolaConfig, setEscolaConfigState] = useState<EscolaConfig>(initialEscolaConfig);
  
  const [turmas, setTurmas] = useState<Turma[]>(initialTurmas);
  const [carregandoTurmas, setCarregandoTurmas] = useState<boolean>(false);
  const [carregandoDadosBanco, setCarregandoDadosBanco] = useState<boolean>(true);
  const [estudantes, setEstudantes] = useState<Estudante[]>([]);
  const [professores, setProfessores] = useState<Professor[]>(initialProfessores);
  const [faltasProfessores, setFaltasProfessores] = useState<FaltaProfessor[]>(initialFaltasProfessores);
  const [eventos, setEventos] = useState<EventoEscolar[]>([]);
  const [categoriasEvento, setCategoriasEvento] = useState<CalendarioCategoria[]>(initialCategoriasEvento);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(initialActivityLogs);

  // 1. Relatórios Pedagógicos Colaborativos com IA
  const [solicitacoesRelatorio, setSolicitacoesRelatorio] = useState<SolicitacaoRelatorio[]>(initialSolicitacoesRelatorio);
  const [relatoriosProfessores, setRelatoriosProfessores] = useState<RelatorioProfessor[]>(initialRelatoriosProfessores);
  const [relatoriosConsolidados, setRelatoriosConsolidados] = useState<RelatorioConsolidado[]>(initialRelatoriosConsolidados);
  const [notificacoesAdmin, setNotificacoesAdmin] = useState<NotificacaoAdmin[]>(initialNotificacoesAdmin);

  // 6. Observações Contínuas do Estudante & Auditoria
  const [observacoesAluno, setObservacoesAluno] = useState<ObservacaoAluno[]>(initialObservacoesAluno);
  const [observacoesAuditoria, setObservacoesAuditoria] = useState<ObservacaoAuditoria[]>([]);

  // 7. Documentos Google Drive
  const [documentosEstudanteDrive, setDocumentosEstudanteDrive] = useState<DocumentoEstudanteDrive[]>(initialDocumentosEstudanteDrive);

  // 8. Gestão de Atestados dos Professores
  const [atestadosProfessor, setAtestadosProfessor] = useState<AtestadoProfessor[]>(initialAtestadosProfessor);

  // 8.1 Débito & Reposição de Aulas (Regra dos 30 Dias)
  const [reposicoesAulas, setReposicoesAulas] = useState<ReposicaoAula[]>(initialReposicoesAulas);
  const [sidebarCollapsed, setSidebarCollapsedState] = useState<boolean>(false);
  const [users, setUsers] = useState<SystemUser[]>(initialUsers);
  const [currentUser, setCurrentUserState] = useState<SystemUser>(initialUsers[0]);
  const [authenticatedUser, setAuthenticatedUserState] = useState<SystemUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [simulatedProfessor, setSimulatedProfessor] = useState<Professor | null>(null);
  const isSimulating = Boolean(simulatedProfessor);

  // Refs para preservar referência estável em callbacks de carregamento/atualização
  const professoresRef = useRef<Professor[]>(professores);
  useEffect(() => {
    professoresRef.current = professores;
  }, [professores]);

  const usersRef = useRef<SystemUser[]>(users);
  useEffect(() => {
    usersRef.current = users;
  }, [users]);

  const turmasRef = useRef<Turma[]>(turmas);
  useEffect(() => {
    turmasRef.current = turmas;
  }, [turmas]);

  const estudantesRef = useRef<Estudante[]>(estudantes);
  useEffect(() => {
    estudantesRef.current = estudantes;
  }, [estudantes]);

  const eventosRef = useRef<EventoEscolar[]>(eventos);
  useEffect(() => {
    eventosRef.current = eventos;
  }, [eventos]);

  // Controle de frescor (stale-while-revalidate) para evitar reconsultas redundantes ao trocar de tela no menu lateral
  const lastSyncRef = useRef<{ estudantes: number; turmas: number; professores: number; eventos: number }>({
    estudantes: 0,
    turmas: 0,
    professores: 0,
    eventos: 0,
  });
  const SYNC_COOLDOWN_MS = 15000;

  // O administrador e a direção possuem permissão total de alternância. O professor logado não pode alternar para outro perfil.
  const isAdminSession = authenticatedUser 
    ? (authenticatedUser.role === 'admin' || (authenticatedUser.role as string) === 'direcao') 
    : (role === 'admin' || role === 'direcao');

  // Sincronização de cookies seguros de sessão para Next.js Middleware e Server Components
  const syncAuthCookies = (userRole?: string, funcaoTipo?: string) => {
    if (typeof document === 'undefined') return;
    const maxAge = 7 * 24 * 60 * 60; // 7 dias
    if (userRole) {
      document.cookie = `plugue_user_role=${userRole}; path=/; max-age=${maxAge}; SameSite=Lax`;
    }
    if (funcaoTipo) {
      document.cookie = `plugue_funcao_tipo=${funcaoTipo}; path=/; max-age=${maxAge}; SameSite=Lax`;
    }
  };

  const clearAuthCookies = () => {
    if (typeof document === 'undefined') return;
    document.cookie = 'plugue_user_role=; path=/; max-age=0; SameSite=Lax';
    document.cookie = 'plugue_funcao_tipo=; path=/; max-age=0; SameSite=Lax';
    document.cookie = 'plugue_access_token=; path=/; max-age=0; SameSite=Lax';
  };

  const setAuthenticatedUser = (user: SystemUser | null) => {
    setAuthenticatedUserState(user);
    if (user) {
      try {
        sessionStorage.setItem('plugue_auth_user', JSON.stringify(user));
        sessionStorage.setItem('plugue_session_active', 'true');
        localStorage.setItem('plugue_auth_user', JSON.stringify(user));
        localStorage.setItem('plugue_session_active', 'true');
      } catch {}
      syncAuthCookies(user.role, user.funcao_tipo);
    } else {
      try {
        sessionStorage.removeItem('plugue_auth_user');
        sessionStorage.removeItem('plugue_session_active');
        localStorage.removeItem('plugue_auth_user');
        localStorage.removeItem('plugue_session_active');
      } catch {}
    }
  };

  // Inicialização com LocalStorage
  useEffect(() => {
    try {
      // Sidebar Retrátil
      const savedCollapsed = localStorage.getItem('sidebar_collapsed');
      if (savedCollapsed !== null) {
        setSidebarCollapsedState(savedCollapsed === 'true');
      }

      // Usuários
      const savedUsers = localStorage.getItem('school_os_users');
      let loadedUsers = initialUsers.filter((u: SystemUser) => !['user-prof-1', 'user-prof-2', 'user-prof-3'].includes(u.id));
      if (savedUsers) {
        try {
          const parsed = JSON.parse(savedUsers);
          const validModules: AllowedModule[] = ['PROFILE', 'FOTOGRAMA', 'CALENDARIO'];
          loadedUsers = parsed
            .filter((u: SystemUser) => !['user-prof-1', 'user-prof-2', 'user-prof-3'].includes(u.id))
            .map((u: SystemUser) => {
            const currentMods = u.allowed_modules || [];
            // Remove módulos obsoletos (ATTENDANCE, GRADES, LESSONS)
            let cleanMods = currentMods.filter((m: any) => validModules.includes(m));
            if (!cleanMods.includes('PROFILE')) cleanMods.unshift('PROFILE');
            // Se o professor ficou sem módulos novos (vindo de dados legados), inicializar com os padrões ativos
            if (u.role === 'professor' && !cleanMods.includes('FOTOGRAMA') && !cleanMods.includes('CALENDARIO') && cleanMods.length <= 1) {
              cleanMods = ['PROFILE', 'FOTOGRAMA', 'CALENDARIO'];
            }
            if (u.role === 'admin') {
              cleanMods = ['PROFILE', 'FOTOGRAMA', 'CALENDARIO'];
            }
            const mustChange = localStorage.getItem(`plugue_pwd_changed_${u.id}`) === 'true'
              ? false
              : (Number((u as any).must_change_password) === 1 || u.must_change_password === true || (u as any).must_change_password === '1');
            return {
              ...u,
              must_change_password: mustChange,
              allowed_modules: cleanMods,
            };
          });
          setUsers(loadedUsers);
          localStorage.setItem('school_os_users', JSON.stringify(loadedUsers));
        } catch (e) {
          console.error('Falha ao ler school_os_users:', e);
        }
      }

      // -------------------------------------------------------------
      // Autenticação & Sessão:
      // Verifica se existe sessão ativa em sessionStorage ou localStorage.
      // (Em navegadores mobile, ao abrir a câmera nativa o SO frequentemente
      // suspende ou descarta o sessionStorage; o localStorage garante a persistência)
      // -------------------------------------------------------------
      let isSessionActive = sessionStorage.getItem('plugue_session_active');
      let sessionUserJson = sessionStorage.getItem('plugue_session_user');
      let authUserJson = sessionStorage.getItem('plugue_auth_user');

      // Restauração transparente a partir de localStorage caso sessionStorage tenha sido esvaziado
      if (!authUserJson) {
        authUserJson = localStorage.getItem('plugue_auth_user');
        if (authUserJson) {
          try {
            sessionStorage.setItem('plugue_auth_user', authUserJson);
          } catch {}
        }
      }

      if (!sessionUserJson) {
        sessionUserJson = localStorage.getItem('plugue_session_user') || authUserJson;
        if (sessionUserJson) {
          try {
            sessionStorage.setItem('plugue_session_user', sessionUserJson);
          } catch {}
        }
      }

      if (isSessionActive !== 'true') {
        const localActive = localStorage.getItem('plugue_session_active');
        if (localActive === 'true' || authUserJson) {
          isSessionActive = 'true';
          try {
            sessionStorage.setItem('plugue_session_active', 'true');
          } catch {}
        }
      }

      if (authUserJson) {
        try {
          const parsedAuth = JSON.parse(authUserJson);
          if (parsedAuth) {
            parsedAuth.must_change_password =
              (Number(parsedAuth.must_change_password) === 1 || parsedAuth.must_change_password === true || parsedAuth.must_change_password === '1') &&
              localStorage.getItem(`plugue_pwd_changed_${parsedAuth.id}`) !== 'true';
          }
          setAuthenticatedUserState(parsedAuth);
        } catch {}
      }

      if ((isSessionActive === 'true' || authUserJson) && (sessionUserJson || authUserJson)) {
        try {
          const parsedUser = JSON.parse(sessionUserJson || authUserJson!);
          if (parsedUser) {
            parsedUser.must_change_password =
              (Number(parsedUser.must_change_password) === 1 || parsedUser.must_change_password === true || parsedUser.must_change_password === '1') &&
              localStorage.getItem(`plugue_pwd_changed_${parsedUser.id}`) !== 'true';
          }
          setCurrentUserState(parsedUser);
          setRoleState(parsedUser.role);
          syncAuthCookies(parsedUser.role, parsedUser.funcao_tipo);
          if (!authUserJson) {
            setAuthenticatedUserState(parsedUser);
          }
          const savedSimulatedProfStr = sessionStorage.getItem('plugue_simulated_prof');
          if (savedSimulatedProfStr) {
            try {
              setSimulatedProfessor(JSON.parse(savedSimulatedProfStr));
            } catch {}
          }
          setIsAuthenticated(true);
        } catch {
          setIsAuthenticated(false);
        }
      } else {
        // Nenhuma sessão ativa no momento da inicialização -> exige login
        setIsAuthenticated(false);
      }

      // Tema
      const savedTheme = localStorage.getItem('school_os_theme') as 'light' | 'dark' | null;
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const initialTheme = savedTheme || (prefersDark ? 'dark' : 'light');
      setThemeState(initialTheme);
      if (initialTheme === 'dark') {
        document.documentElement.classList.add('dark');
        document.documentElement.setAttribute('data-theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        document.documentElement.setAttribute('data-theme', 'light');
      }

      // Perfil
      const savedRole = localStorage.getItem('school_os_role') as UserRole | null;
      if (savedRole && (savedRole === 'admin' || savedRole === 'direcao' || savedRole === 'professor')) {
        setRoleState(savedRole);
        syncAuthCookies(savedRole);
      }

      // Config Escola
      const savedConfig = localStorage.getItem('school_os_config');
      if (savedConfig) {
        setEscolaConfigState(JSON.parse(savedConfig));
      }

      // Limpeza definitiva de cache local de estudantes (banco de dados Turso é a única fonte da verdade)
      try {
        localStorage.removeItem('school_os_estudantes');
        localStorage.removeItem('plugue_estudantes');
        localStorage.removeItem('estudantes');
        sessionStorage.removeItem('school_os_estudantes');
        sessionStorage.removeItem('plugue_estudantes');
      } catch {}

      // Turmas persistidas como cache imediato (banco Turso atualizará em seguida)
      const savedTurmas = localStorage.getItem('school_os_turmas');
      if (savedTurmas) {
        try {
          const parsedTurmas = JSON.parse(savedTurmas);
          if (Array.isArray(parsedTurmas) && parsedTurmas.length > 0) {
            setTurmas(parsedTurmas.map((t: Turma) => ({ ...t, ativa: turmaAtiva(t) })));
          }
        } catch {}
      }

      // Professores iniciais enquanto busca do banco
      setProfessores(initialProfessores);

      // Faltas persistidas
      const savedFaltas = localStorage.getItem('school_os_faltas');
      if (savedFaltas) {
        setFaltasProfessores(JSON.parse(savedFaltas));
      }

      // Eventos escolares persistidos como cache imediato (banco Turso atualizará em seguida)
      const savedEventos = localStorage.getItem('school_os_eventos');
      if (savedEventos) {
        try {
          const parsedEventos = JSON.parse(savedEventos);
          if (Array.isArray(parsedEventos) && parsedEventos.length > 0) {
            setEventos(parsedEventos);
          }
        } catch {}
      }

      // Categorias de Eventos persistidas
      const savedCategorias = localStorage.getItem('school_os_calendario_categorias');
      if (savedCategorias) {
        try {
          let parsed: CalendarioCategoria[] = JSON.parse(savedCategorias);
          const hasAniv = parsed.some((c) => c.id === 'cat-aniversarios' || c.nome.toLowerCase() === 'aniversários');
          if (!hasAniv) {
            parsed.unshift(initialCategoriasEvento[0]);
          }
          parsed = parsed.map(c => {
            if (c.id === 'cat-aniversarios' || c.nome.toLowerCase() === 'aniversários') {
              return { ...c, visivel_docentes: false, cor_hex: '#4169E1', sistema_protegida: true };
            }
            // Auto-correção: categorias públicas pedagógicas padrão não devem ser restritas à gestão
            const nomeLower = c.nome.toLowerCase();
            if (
              (c.id === 'cat-provas' || c.id === 'cat-reunioes' || nomeLower.includes('prova') || nomeLower.includes('avalia') || nomeLower.includes('reuni')) &&
              c.visivel_docentes === false
            ) {
              return { ...c, visivel_docentes: true };
            }
            return c;
          });
          setCategoriasEvento(parsed);
        } catch {
          setCategoriasEvento(initialCategoriasEvento);
        }
      }

      // Activity Logs persistidos
      const savedLogs = localStorage.getItem('school_os_activity_logs');
      if (savedLogs) {
        setActivityLogs(JSON.parse(savedLogs));
      }

      // Relatórios Pedagógicos persistidos
      const savedSol = localStorage.getItem('school_os_solicitacoes_relatorio');
      if (savedSol) setSolicitacoesRelatorio(JSON.parse(savedSol));

      const savedRelProf = localStorage.getItem('school_os_relatorios_professores');
      if (savedRelProf) setRelatoriosProfessores(JSON.parse(savedRelProf));

      const savedRelCons = localStorage.getItem('school_os_relatorios_consolidados');
      if (savedRelCons) setRelatoriosConsolidados(JSON.parse(savedRelCons));

      const savedNotifs = localStorage.getItem('school_os_notificacoes_admin');
      if (savedNotifs) setNotificacoesAdmin(JSON.parse(savedNotifs));

      // Observações Alunos persistidas
      const savedObs = localStorage.getItem('school_os_observacoes_aluno');
      if (savedObs) setObservacoesAluno(JSON.parse(savedObs));

      const savedObsAudit = localStorage.getItem('school_os_observacoes_auditoria');
      if (savedObsAudit) setObservacoesAuditoria(JSON.parse(savedObsAudit));

      // Documentos Drive persistidos
      const savedDriveDocs = localStorage.getItem('school_os_documentos_drive');
      if (savedDriveDocs) setDocumentosEstudanteDrive(JSON.parse(savedDriveDocs));

      // Atestados Professores persistidos
      const savedAtests = localStorage.getItem('school_os_atestados_professor');
      if (savedAtests) setAtestadosProfessor(JSON.parse(savedAtests));

      // Reposições Aulas persistidas
      const savedRep = localStorage.getItem('school_os_reposicoes_aulas');
      if (savedRep) setReposicoesAulas(JSON.parse(savedRep));
    } catch (e) {
      console.error('Falha ao ler localStorage:', e);
    } finally {
      setIsInitialized(true);
    }

    // Carga paralela imediata e rápida das turmas e eventos diretamente das rotas do banco
    refreshTurmas();
    refreshEventos();

    // Carregar todo o banco de dados diretamente do Turso (estritamente sem cache)
    fetch(`/api/turso/data?_t=${Date.now()}`, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    })
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.data) {
          const {
            escolaConfig: tConfig,
            users: tUsers,
            professores: tProf,
            turmas: tTurmas,
            estudantes: tEst,
            faltasProfessores: tFaltas,
            eventos: tEventos,
            activityLogs: tLogs,
          } = json.data;

          if (tConfig) {
            setEscolaConfigState(tConfig);
            localStorage.setItem('school_os_config', JSON.stringify(tConfig));
          }
          if (tUsers && tUsers.length > 0) {
            const cleanUsers = tUsers
              .filter((u: SystemUser) => !['user-prof-1', 'user-prof-2', 'user-prof-3'].includes(u.id))
              .map((u: SystemUser) => ({
                ...u,
                must_change_password:
                  localStorage.getItem(`plugue_pwd_changed_${u.id}`) === 'true'
                    ? false
                    : (Number((u as any).must_change_password) === 1 || u.must_change_password === true || (u as any).must_change_password === '1'),
              }));
            setUsers(cleanUsers);
            localStorage.setItem('school_os_users', JSON.stringify(cleanUsers));

            // Preserva a sessão e os dados do usuário que efetuou login
            let activeUser: SystemUser | null = null;
            try {
              const sessionUserStr =
                sessionStorage.getItem('plugue_auth_user') ||
                sessionStorage.getItem('plugue_session_user') ||
                localStorage.getItem('plugue_auth_user') ||
                localStorage.getItem('plugue_session_user');
              if (sessionUserStr) {
                activeUser = JSON.parse(sessionUserStr);
              }
            } catch {}

            const activeCpf = activeUser?.cpf?.replace(/\D/g, '');
            const activeId = activeUser?.id || localStorage.getItem('school_os_current_user_id');

            const found = cleanUsers.find((u: SystemUser) => {
              if (activeId && u.id === activeId) return true;
              if (activeCpf && u.cpf?.replace(/\D/g, '') === activeCpf) return true;
              return false;
            }) || activeUser;

            if (found) {
              const sanitizedFound = {
                ...found,
                must_change_password:
                  localStorage.getItem(`plugue_pwd_changed_${found.id}`) === 'true'
                    ? false
                    : (Number(found.must_change_password) === 1 || found.must_change_password === true || found.must_change_password === '1'),
              };
              setCurrentUserState(sanitizedFound);
              setRoleState(sanitizedFound.role);
              if (activeUser) {
                setAuthenticatedUserState(sanitizedFound);
                try {
                  sessionStorage.setItem('plugue_auth_user', JSON.stringify(sanitizedFound));
                  sessionStorage.setItem('plugue_session_user', JSON.stringify(sanitizedFound));
                  sessionStorage.setItem('plugue_session_active', 'true');
                  localStorage.setItem('plugue_auth_user', JSON.stringify(sanitizedFound));
                  localStorage.setItem('plugue_session_user', JSON.stringify(sanitizedFound));
                  localStorage.setItem('plugue_session_active', 'true');
                } catch {}
              }
            } else if (!activeUser) {
              setCurrentUserState(cleanUsers[0]);
              setRoleState(cleanUsers[0].role);
            }
          }
          let cleanProf: Professor[] = [];
          if (tProf && tProf.length > 0) {
            cleanProf = tProf
              .filter((p: Professor) => !p.id.startsWith('prof-'))
              .map((p: Professor) => {
                if (isProfessorAdministrativo(p, tUsers)) {
                  return { ...p, eh_administrativo: true, turmas_atribuidas_ids: [] };
                }
                return p;
              });
            setProfessores(cleanProf);
          }
          if (Array.isArray(tTurmas)) {
            const cleanTurmas = tTurmas.map((t: Turma) => {
              const rawProfs = t.professores_ids || (t.professor_regente_id ? [t.professor_regente_id] : []);
              const pIds = rawProfs.filter((pid: string) => {
                const prof = cleanProf.find((p) => p.id === pid);
                return prof && !isProfessorAdministrativo(prof, tUsers) && !isProfessorApoio(prof);
              });
              let regId = t.professor_regente_id;
              let regNome = t.professor_regente_nome;
              const regProf = cleanProf.find((p) => p.id === regId);
              if (regProf && (isProfessorAdministrativo(regProf, tUsers) || isProfessorApoio(regProf))) {
                regId = pIds[0] || undefined;
                regNome = regId ? cleanProf.find((p) => p.id === regId)?.nome_completo : undefined;
              }
              const cleanApoio = (t.equipe_apoio_ids || []).filter((pid: string) => {
                const prof = cleanProf.find((p) => p.id === pid);
                return prof && !isProfessorAdministrativo(prof, tUsers);
              });
              return {
                ...t,
                professores_ids: pIds,
                professor_regente_id: regId,
                professor_regente_nome: regNome,
                equipe_apoio_ids: cleanApoio,
              };
            });
            setTurmas(cleanTurmas);
            try {
              localStorage.setItem('school_os_turmas', JSON.stringify(cleanTurmas));
            } catch {}
          }
          if (Array.isArray(tEst)) {
            const cleanEst = tEst.map((e: Estudante) => {
              const turmaCorrespondente = (!e.turma_id || String(e.turma_id).trim() === '') && e.turma_nome
                ? (Array.isArray(tTurmas) ? tTurmas.find((t: Turma) => t.nome?.trim().toLowerCase() === e.turma_nome?.trim().toLowerCase()) : null)
                : null;
              return {
                ...e,
                turma_id: e.turma_id || turmaCorrespondente?.id || undefined,
                possui_laudo: e.possui_laudo === true || (e as any).possui_laudo === 1 || (e as any).possui_laudo === '1' || String((e as any).possui_laudo).toLowerCase() === 'sim' || String((e as any).possui_laudo).toLowerCase() === 'true',
                aee: e.aee === true || (e as any).aee === 1 || (e as any).aee === '1' || String((e as any).aee).toLowerCase() === 'sim' || String((e as any).aee).toLowerCase() === 'true',
              };
            });
            setEstudantes(cleanEst);
          }
          if (tFaltas && tFaltas.length > 0) {
            setFaltasProfessores(tFaltas);
            localStorage.setItem('school_os_faltas', JSON.stringify(tFaltas));
          }
          if (Array.isArray(tEventos)) {
            setEventos(tEventos);
            try {
              localStorage.setItem('school_os_eventos', JSON.stringify(tEventos));
            } catch {}
          }
          if (json.data.calendarioCategorias && json.data.calendarioCategorias.length > 0) {
            let parsedCats: CalendarioCategoria[] = json.data.calendarioCategorias;
            const hasAniv = parsedCats.some((c) => c.id === 'cat-aniversarios' || c.nome.toLowerCase() === 'aniversários');
            if (!hasAniv) {
              parsedCats.unshift(initialCategoriasEvento[0]);
            }
            parsedCats = parsedCats.map(c => {
              if (c.id === 'cat-aniversarios' || c.nome.toLowerCase() === 'aniversários') {
                return { ...c, visivel_docentes: false, cor_hex: '#4169E1', sistema_protegida: true };
              }
              // Auto-correção: categorias públicas pedagógicas padrão não devem ser restritas à gestão
              const nomeLower = c.nome.toLowerCase();
              if (
                (c.id === 'cat-provas' || c.id === 'cat-reunioes' || nomeLower.includes('prova') || nomeLower.includes('avalia') || nomeLower.includes('reuni')) &&
                c.visivel_docentes === false
              ) {
                return { ...c, visivel_docentes: true };
              }
              return c;
            });
            setCategoriasEvento(parsedCats);
            localStorage.setItem('school_os_calendario_categorias', JSON.stringify(parsedCats));
          }
          if (tLogs && tLogs.length > 0) {
            setActivityLogs(tLogs);
            localStorage.setItem('school_os_activity_logs', JSON.stringify(tLogs));
          }
          if (Array.isArray(json.data.solicitacoesRelatorio)) {
            if (json.data.solicitacoesRelatorio.length > 0) {
              setSolicitacoesRelatorio(json.data.solicitacoesRelatorio);
              localStorage.setItem('school_os_solicitacoes_relatorio', JSON.stringify(json.data.solicitacoesRelatorio));
            } else {
              // Se o Turso ainda não possui solicitações, verifica e migra solicitações locais reais para o banco
              const localSol = localStorage.getItem('school_os_solicitacoes_relatorio');
              const localProf = localStorage.getItem('school_os_relatorios_professores');
              if (localSol && localProf) {
                try {
                  const parsedSol = JSON.parse(localSol);
                  const parsedProf = JSON.parse(localProf);
                  const reaisSol = parsedSol.filter((s: any) => !['sol-1', 'sol-2', 'sol-3'].includes(s.id));
                  if (reaisSol.length > 0) {
                    setSolicitacoesRelatorio(reaisSol);
                    const reaisProf = parsedProf.filter((p: any) => reaisSol.some((s: any) => s.id === p.solicitacao_id));
                    setRelatoriosProfessores(reaisProf);
                    for (const sol of reaisSol) {
                      const profs = reaisProf.filter((p: any) => p.solicitacao_id === sol.id);
                      fetch('/api/turso/sync', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          action: 'criar_solicitacao_relatorio',
                          payload: { solicitacao: sol, relatorios_professores: profs },
                        }),
                      }).catch(() => {});
                    }
                  } else {
                    setSolicitacoesRelatorio([]);
                  }
                } catch {
                  setSolicitacoesRelatorio([]);
                }
              } else {
                setSolicitacoesRelatorio([]);
              }
            }
          }
          if (Array.isArray(json.data.relatoriosProfessores)) {
            if (json.data.relatoriosProfessores.length > 0) {
              setRelatoriosProfessores(json.data.relatoriosProfessores);
              localStorage.setItem('school_os_relatorios_professores', JSON.stringify(json.data.relatoriosProfessores));
            } else if (!localStorage.getItem('school_os_relatorios_professores')) {
              setRelatoriosProfessores([]);
            }
          }
          if (Array.isArray(json.data.relatoriosConsolidados)) {
            if (json.data.relatoriosConsolidados.length > 0) {
              setRelatoriosConsolidados(json.data.relatoriosConsolidados);
              localStorage.setItem('school_os_relatorios_consolidados', JSON.stringify(json.data.relatoriosConsolidados));
            } else {
              setRelatoriosConsolidados([]);
            }
          }
          if (Array.isArray(json.data.notificacoesAdmin)) {
            if (json.data.notificacoesAdmin.length > 0) {
              setNotificacoesAdmin(json.data.notificacoesAdmin);
              localStorage.setItem('school_os_notificacoes_admin', JSON.stringify(json.data.notificacoesAdmin));
            } else {
              setNotificacoesAdmin([]);
            }
          }
          if (Array.isArray(json.data.observacoesAluno)) {
            const ativas = json.data.observacoesAluno.filter((o: ObservacaoAluno) => {
              if (o.deleted_at && o.deleted_at !== '' && o.deleted_at !== '0' && o.deleted_at !== 0 && o.deleted_at !== 'null') return false;
              if (o.is_deleted === 1 || o.is_deleted === '1' || o.is_deleted === true) return false;
              if (o.ativo === 0 || o.ativo === '0' || o.ativo === false) return false;
              return true;
            });
            setObservacoesAluno(ativas);
            localStorage.setItem('school_os_observacoes_aluno', JSON.stringify(ativas));
          }
          if (Array.isArray(json.data.observacoesAuditoria)) {
            setObservacoesAuditoria(json.data.observacoesAuditoria);
            localStorage.setItem('school_os_observacoes_auditoria', JSON.stringify(json.data.observacoesAuditoria));
          }
          if (json.data.documentosEstudanteDrive && json.data.documentosEstudanteDrive.length > 0) {
            setDocumentosEstudanteDrive(json.data.documentosEstudanteDrive);
            localStorage.setItem('school_os_documentos_drive', JSON.stringify(json.data.documentosEstudanteDrive));
          }
          if (json.data.atestadosProfessor && json.data.atestadosProfessor.length > 0) {
            setAtestadosProfessor(json.data.atestadosProfessor);
            localStorage.setItem('school_os_atestados_professor', JSON.stringify(json.data.atestadosProfessor));
          }
          if (json.data.reposicoesAulas && json.data.reposicoesAulas.length > 0) {
            setReposicoesAulas(json.data.reposicoesAulas);
            localStorage.setItem('school_os_reposicoes_aulas', JSON.stringify(json.data.reposicoesAulas));
          }
        }
      })
      .catch((err) => {
        console.warn('Usando dados em cache local devido à indisponibilidade momentânea do Turso:', err);
      })
      .finally(() => {
        setCarregandoDadosBanco(false);
      });
  }, []);

  // Garante reativamente que o perfil Professor sempre exiba o Nome Completo oficial do banco
  useEffect(() => {
    if (currentUser?.role === 'professor' && professores.length > 0) {
      const cpfLimpoUser = currentUser.cpf?.replace(/\D/g, '');
      const prof = professores.find(
        (p) =>
          (cpfLimpoUser && p.cpf?.replace(/\D/g, '') === cpfLimpoUser) ||
          p.id === currentUser.id ||
          p.id.toLowerCase() === currentUser.id.toLowerCase() ||
          (p.email && currentUser.email && p.email.toLowerCase() === currentUser.email.toLowerCase()) ||
          (currentUser.name && p.nome_completo?.toLowerCase() === currentUser.name.toLowerCase())
      );
      if (prof && prof.nome_completo && currentUser.name !== prof.nome_completo) {
        setCurrentUserState((prev) => ({
          ...prev,
          name: prof.nome_completo,
        }));
      }
    }
  }, [currentUser, professores]);

  // Sincronizador de mutações com o Turso
  const syncWithTurso = async (action: string, payload: any) => {
    try {
      const res = await fetch('/api/turso/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, payload }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `Erro de sincronização com o banco de dados (${res.status})`);
      }
      return await res.json().catch(() => ({ success: true }));
    } catch (err: any) {
      console.warn(`[Turso Sync] Falha ao sincronizar ${action}:`, err);
      throw err;
    }
  };

  // Estudantes, Turmas e Professores são estritamente relacionais (sem cache em localStorage - Turso é a fonte da verdade)

  useEffect(() => {
    if (!isInitialized) return;
    try {
      localStorage.setItem('school_os_faltas', JSON.stringify(faltasProfessores));
    } catch (e) {
      console.error(e);
    }
  }, [faltasProfessores, isInitialized]);


  useEffect(() => {
    if (!isInitialized) return;
    try {
      localStorage.setItem('school_os_calendario_categorias', JSON.stringify(categoriasEvento));
    } catch (e) {
      console.error(e);
    }
  }, [categoriasEvento, isInitialized]);

  useEffect(() => {
    if (!isInitialized) return;
    try {
      localStorage.setItem('school_os_activity_logs', JSON.stringify(activityLogs));
    } catch (e) {
      console.error(e);
    }
  }, [activityLogs, isInitialized]);

  useEffect(() => {
    if (!isInitialized) return;
    try {
      localStorage.setItem('school_os_solicitacoes_relatorio', JSON.stringify(solicitacoesRelatorio));
    } catch (e) {
      console.error(e);
    }
  }, [solicitacoesRelatorio, isInitialized]);

  useEffect(() => {
    if (!isInitialized) return;
    try {
      localStorage.setItem('school_os_relatorios_professores', JSON.stringify(relatoriosProfessores));
    } catch (e) {
      console.error(e);
    }
  }, [relatoriosProfessores, isInitialized]);

  useEffect(() => {
    if (!isInitialized) return;
    try {
      localStorage.setItem('school_os_relatorios_consolidados', JSON.stringify(relatoriosConsolidados));
    } catch (e) {
      console.error(e);
    }
  }, [relatoriosConsolidados, isInitialized]);

  useEffect(() => {
    if (!isInitialized) return;
    try {
      localStorage.setItem('school_os_notificacoes_admin', JSON.stringify(notificacoesAdmin));
    } catch (e) {
      console.error(e);
    }
  }, [notificacoesAdmin, isInitialized]);

  useEffect(() => {
    if (!isInitialized) return;
    try {
      localStorage.setItem('school_os_observacoes_aluno', JSON.stringify(observacoesAluno));
    } catch (e) {
      console.error(e);
    }
  }, [observacoesAluno, isInitialized]);

  useEffect(() => {
    if (!isInitialized) return;
    try {
      localStorage.setItem('school_os_observacoes_auditoria', JSON.stringify(observacoesAuditoria));
    } catch (e) {
      console.error(e);
    }
  }, [observacoesAuditoria, isInitialized]);

  useEffect(() => {
    if (!isInitialized) return;
    try {
      localStorage.setItem('school_os_documentos_drive', JSON.stringify(documentosEstudanteDrive));
    } catch (e) {
      console.error(e);
    }
  }, [documentosEstudanteDrive, isInitialized]);

  useEffect(() => {
    if (!isInitialized) return;
    try {
      localStorage.setItem('school_os_atestados_professor', JSON.stringify(atestadosProfessor));
    } catch (e) {
      console.error(e);
    }
  }, [atestadosProfessor, isInitialized]);

  useEffect(() => {
    if (!isInitialized) return;
    try {
      localStorage.setItem('school_os_reposicoes_aulas', JSON.stringify(reposicoesAulas));
    } catch (e) {
      console.error(e);
    }
  }, [reposicoesAulas, isInitialized]);


  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setThemeState(nextTheme);
    localStorage.setItem('school_os_theme', nextTheme);
    if (nextTheme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.setAttribute('data-theme', 'light');
    }
  };

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsedState((prev) => {
      const next = !prev;
      localStorage.setItem('sidebar_collapsed', String(next));
      return next;
    });
  };

  const setSidebarCollapsed = (collapsed: boolean) => {
    setSidebarCollapsedState(collapsed);
    localStorage.setItem('sidebar_collapsed', String(collapsed));
  };

  const setCurrentUser = (user: SystemUser) => {
    // Bloqueio de simulação: Usuário logado como Professor não pode simular outro perfil/usuário
    if (!isAdminSession && authenticatedUser && user.id !== authenticatedUser.id) {
      console.warn('Operação bloqueada: Usuário logado como Professor não possui permissão para simular outros usuários.');
      return;
    }

    setCurrentUserState(user);
    setRoleState(user.role);
    setIsAuthenticated(true);
    syncAuthCookies(user.role, user.funcao_tipo);
    if (!authenticatedUser) {
      setAuthenticatedUserState(user);
    }
    try {
      if (!authenticatedUser) {
        sessionStorage.setItem('plugue_auth_user', JSON.stringify(user));
        localStorage.setItem('plugue_auth_user', JSON.stringify(user));
      }
      sessionStorage.setItem('plugue_session_active', 'true');
      sessionStorage.setItem('plugue_session_user', JSON.stringify(user));
      localStorage.setItem('plugue_session_active', 'true');
      localStorage.setItem('plugue_session_user', JSON.stringify(user));
      localStorage.setItem('school_os_current_user_id', user.id);
      localStorage.setItem('school_os_role', user.role);
    } catch (e) {
      console.error('Falha ao salvar sessão:', e);
    }

    // Rota inicial obrigatória: quando professor for ativado, destino padrão sempre Dashboard
    if (user.role === 'professor' && typeof window !== 'undefined') {
      const p = window.location.pathname;
      if (p !== '/' && p !== '/dashboard' && p !== '/fotograma' && p !== '/calendario') {
        window.location.href = '/dashboard';
      }
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      console.error('Falha ao deslogar da API:', err);
    }

    try {
      sessionStorage.removeItem('plugue_session_active');
      sessionStorage.removeItem('plugue_session_user');
      sessionStorage.removeItem('plugue_auth_user');
      sessionStorage.removeItem('plugue_simulated_prof');
      localStorage.removeItem('plugue_session_active');
      localStorage.removeItem('plugue_session_user');
      localStorage.removeItem('plugue_auth_user');
      localStorage.removeItem('school_os_current_user_id');
      localStorage.removeItem('plugue_lembrar_usuario');
    } catch (e) {
      // ignore
    }

    clearAuthCookies();

    setSimulatedProfessor(null);
    setAuthenticatedUserState(null);
    setIsAuthenticated(false);
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  };

  const startSimulation = (professor: Professor) => {
    if (!isAdminSession) {
      console.warn('Operação bloqueada: Apenas administradores podem simular usuários.');
      return;
    }

    if (!authenticatedUser) {
      setAuthenticatedUserState(currentUser);
      try {
        sessionStorage.setItem('plugue_auth_user', JSON.stringify(currentUser));
      } catch {}
    }

    setSimulatedProfessor(professor);
    try {
      sessionStorage.setItem('plugue_simulated_prof', JSON.stringify(professor));
    } catch {}

    const isAdmProf = Boolean(professor.is_admin) || professor.funcao_tipo === 'ADMINISTRATIVO';
    const roleForProf: UserRole = isAdmProf ? 'admin' : 'professor';

    const simUser: SystemUser = {
      id: professor.id,
      name: professor.nome_completo,
      email: professor.email || '',
      cpf: professor.cpf || '',
      role: roleForProf,
      funcao_tipo: professor.funcao_tipo || 'PROFESSOR',
      is_admin: Boolean(professor.is_admin),
      avatar_url: professor.foto_url,
      allowed_modules: professor.funcao_tipo === 'GERAL' ? ['FOTOGRAMA', 'CALENDARIO'] : ['PROFILE', 'FOTOGRAMA', 'CALENDARIO'],
      is_active: professor.status === 'ativo',
      must_change_password: Boolean(professor.precisa_trocar_senha),
    };

    setCurrentUserState(simUser);
    setRoleState(roleForProf);
    syncAuthCookies(roleForProf, professor.funcao_tipo || 'PROFESSOR');
    try {
      sessionStorage.setItem('plugue_session_user', JSON.stringify(simUser));
      sessionStorage.setItem('plugue_session_active', 'true');
    } catch {}

    if (professor.funcao_tipo === 'GERAL' && typeof window !== 'undefined') {
      window.location.href = '/fotograma';
    } else if (typeof window !== 'undefined') {
      window.location.href = '/dashboard';
    }
  };

  const stopSimulation = () => {
    const originalAdmin = authenticatedUser;
    setSimulatedProfessor(null);
    try {
      sessionStorage.removeItem('plugue_simulated_prof');
    } catch {}

    if (originalAdmin) {
      setCurrentUserState(originalAdmin);
      setRoleState(originalAdmin.role);
      syncAuthCookies(originalAdmin.role, originalAdmin.funcao_tipo);
      try {
        sessionStorage.setItem('plugue_session_user', JSON.stringify(originalAdmin));
      } catch {}
    } else {
      const fallbackAdmin = users.find(u => u.role === 'admin') || initialUsers[0];
      setCurrentUserState(fallbackAdmin);
      setRoleState('admin');
      syncAuthCookies('admin', fallbackAdmin.funcao_tipo);
      try {
        sessionStorage.setItem('plugue_session_user', JSON.stringify(fallbackAdmin));
      } catch {}
    }

    if (typeof window !== 'undefined') {
      window.location.href = '/professores';
    }
  };

  const setRole = (newRole: UserRole) => {
    // Bloqueio de troca de perfil: Usuários logados como Professor NÃO podem alternar para nenhum outro perfil
    if (!isAdminSession && newRole !== 'professor') {
      console.warn('Operação bloqueada: Usuário logado como Professor não possui permissão para alternar de perfil.');
      return;
    }

    setRoleState(newRole);
    syncAuthCookies(newRole);
    localStorage.setItem('school_os_role', newRole);
    // Sincroniza currentUser para um usuário com essa role
    const matchingUser = users.find((u) => u.role === newRole && u.is_active);
    if (matchingUser) {
      setCurrentUserState(matchingUser);
      syncAuthCookies(newRole, matchingUser.funcao_tipo);
      localStorage.setItem('school_os_current_user_id', matchingUser.id);
    }

    // Rota inicial obrigatória: ao alternar para professor, redireciona para Dashboard se estiver em rota restrita
    if (newRole === 'professor' && typeof window !== 'undefined') {
      const p = window.location.pathname;
      if (p !== '/' && p !== '/dashboard' && p !== '/fotograma' && p !== '/calendario') {
        window.location.href = '/dashboard';
      }
    }
  };

  const addUser = (userData: { name: string; email?: string; cpf: string; role: UserRole; allowed_modules?: AllowedModule[]; is_active?: boolean }) => {
    const cleanCpf = userData.cpf.replace(/\D/g, '');
    const newUser: SystemUser = {
      id: `user-${Date.now()}`,
      name: userData.name,
      email: userData.email,
      cpf: cleanCpf,
      password_hash: cleanCpf, // Senha inicial padrão = CPF (apenas dígitos)
      role: userData.role,
      must_change_password: true, // Força primeiro acesso com troca de senha
      allowed_modules: userData.role === 'admin' 
        ? ['PROFILE', 'FOTOGRAMA', 'CALENDARIO'] 
        : (userData.allowed_modules?.length ? userData.allowed_modules : ['PROFILE', 'FOTOGRAMA', 'CALENDARIO']),
      is_active: userData.is_active !== undefined ? userData.is_active : true,
      created_at: new Date().toISOString(),
    };

    setUsers((prev) => {
      const updated = [newUser, ...prev];
      localStorage.setItem('school_os_users', JSON.stringify(updated));
      return updated;
    });
    syncWithTurso('save_user', newUser);
  };

  const updateUser = (id: string, updates: Partial<SystemUser>) => {
    let updatedUser: SystemUser | undefined;
    setUsers((prev) => {
      const updated = prev.map((u) => {
        if (u.id === id) {
          const mod = { ...u, ...updates };
          if (updates.cpf) {
            mod.cpf = updates.cpf.replace(/\D/g, '');
          }
          if (currentUser.id === id) {
            setCurrentUserState(mod);
            if (updates.role) {
              setRoleState(updates.role);
            }
          }
          updatedUser = mod;
          return mod;
        }
        return u;
      });
      localStorage.setItem('school_os_users', JSON.stringify(updated));
      return updated;
    });
    if (updatedUser) {
      syncWithTurso('save_user', updatedUser);
    }
  };

  const resetUserPassword = (id: string) => {
    try {
      localStorage.removeItem(`plugue_pwd_changed_${id}`);
    } catch {}
    let updatedUser: SystemUser | undefined;
    setUsers((prev) => {
      const updated = prev.map((u) => {
        if (u.id === id) {
          const cleanCpf = u.cpf.replace(/\D/g, '');
          const mod = {
            ...u,
            password_hash: cleanCpf, // Redefine para o CPF sem pontuação
            must_change_password: true, // Força a redefinição de senha
          };
          if (currentUser.id === id) {
            setCurrentUserState(mod);
          }
          if (authenticatedUser?.id === id) {
            setAuthenticatedUserState(mod);
          }
          updatedUser = mod;
          return mod;
        }
        return u;
      });
      localStorage.setItem('school_os_users', JSON.stringify(updated));
      return updated;
    });
    if (updatedUser) {
      syncWithTurso('save_user', updatedUser);
    }
  };

  const changePassword = (userId: string, newPassword: string) => {
    try {
      localStorage.setItem(`plugue_pwd_changed_${userId}`, 'true');
    } catch {}
    let updatedUser: SystemUser | undefined;
    setUsers((prev) => {
      const updated = prev.map((u) => {
        if (u.id === userId) {
          const mod = {
            ...u,
            password_hash: newPassword,
            must_change_password: false,
          };
          if (currentUser.id === userId) {
            setCurrentUserState(mod);
          }
          if (authenticatedUser?.id === userId) {
            setAuthenticatedUserState(mod);
          }
          updatedUser = mod;
          return mod;
        }
        return u;
      });
      localStorage.setItem('school_os_users', JSON.stringify(updated));
      return updated;
    });

    try {
      const sessAuth = sessionStorage.getItem('plugue_auth_user');
      if (sessAuth) {
        const parsed = JSON.parse(sessAuth);
        if (parsed.id === userId) {
          sessionStorage.setItem('plugue_auth_user', JSON.stringify({ ...parsed, must_change_password: false }));
        }
      }
      const sessUser = sessionStorage.getItem('plugue_session_user');
      if (sessUser) {
        const parsed = JSON.parse(sessUser);
        if (parsed.id === userId) {
          sessionStorage.setItem('plugue_session_user', JSON.stringify({ ...parsed, must_change_password: false }));
        }
      }
    } catch (e) {
      console.error('Falha ao atualizar sessão após troca de senha:', e);
    }

    if (updatedUser) {
      syncWithTurso('save_user', updatedUser);
    }
  };

  const deleteUser = (id: string) => {
    setUsers((prev) => {
      const updated = prev.filter((u) => u.id !== id);
      localStorage.setItem('school_os_users', JSON.stringify(updated));
      return updated;
    });
    syncWithTurso('delete_user', { id });
  };

  const updateEscolaConfig = (newConfig: Partial<EscolaConfig>) => {
    setEscolaConfigState((prev) => {
      const updated = { ...prev, ...newConfig, updated_at: new Date().toISOString() };
      localStorage.setItem('school_os_config', JSON.stringify(updated));
      syncWithTurso('save_config', updated);
      return updated;
    });
  };

  const refreshEstudantes = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && estudantesRef.current.length > 0 && now - lastSyncRef.current.estudantes < SYNC_COOLDOWN_MS) {
      return;
    }
    try {
      const res = await fetch(`/api/turso/data?_t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
          Pragma: 'no-cache',
          Expires: '0',
        },
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data && Array.isArray(json.data.estudantes)) {
          lastSyncRef.current.estudantes = Date.now();
          const tTurmas = json.data.turmas || turmasRef.current;
          const cleanEst = json.data.estudantes.map((e: Estudante) => {
            const turmaCorrespondente = (!e.turma_id || String(e.turma_id).trim() === '') && e.turma_nome
              ? (Array.isArray(tTurmas) ? tTurmas.find((t: Turma) => t.nome?.trim().toLowerCase() === e.turma_nome?.trim().toLowerCase()) : null)
              : null;
            return {
              ...e,
              turma_id: e.turma_id || turmaCorrespondente?.id || undefined,
              possui_laudo: e.possui_laudo === true || (e as any).possui_laudo === 1 || (e as any).possui_laudo === '1' || String((e as any).possui_laudo).toLowerCase() === 'sim' || String((e as any).possui_laudo).toLowerCase() === 'true',
              aee: e.aee === true || (e as any).aee === 1 || (e as any).aee === '1' || String((e as any).aee).toLowerCase() === 'sim' || String((e as any).aee).toLowerCase() === 'true',
            };
          });
          setEstudantes(cleanEst);
        }
      }
    } catch (err) {
      console.error('Erro ao recarregar estudantes do banco Turso:', err);
    }
  }, []);

  const addEstudante = async (novoEstudante: Omit<Estudante, 'id' | 'created_at' | 'documentos'>) => {
    const turma = turmas.find(t => t.id === novoEstudante.turma_id);
    const estudanteCriado: Estudante = {
      ...novoEstudante,
      id: `est-${Date.now()}`,
      turma_nome: turma?.nome || 'Turma não atribuída',
      documentos: [],
      created_at: new Date().toISOString(),
    };
    setEstudantes((prev) => [estudanteCriado, ...prev]);
    await syncWithTurso('save_estudante', estudanteCriado);
    await refreshEstudantes();
  };

  const updateEstudante = async (id: string, updates: Partial<Estudante>) => {
    let updatedEst: Estudante | undefined;
    setEstudantes((prev) =>
      prev.map((est) => {
        if (est.id === id && est.status_matricula !== 'CONCLUINTE' && updates.status_matricula !== 'CONCLUINTE') {
          const updated = { ...est, ...updates };
          if (updates.turma_id) {
            const turma = turmas.find(t => t.id === updates.turma_id);
            updated.turma_nome = turma?.nome || updated.turma_nome;
          }
          updatedEst = updated;
          return updated;
        }
        return est;
      })
    );
    if (updatedEst) {
      await syncWithTurso('save_estudante', updatedEst);
      await refreshEstudantes();
    }
  };

  const deleteEstudante = async (id: string) => {
    if (estudantes.some(e => e.id === id && e.status_matricula === 'CONCLUINTE')) return;
    setEstudantes((prev) => prev.filter((est) => est.id !== id));
    await syncWithTurso('delete_estudante', { id });
    await refreshEstudantes();
  };

  const addDocumentoToEstudante = (
    estudanteId: string, 
    doc: Omit<DocumentoEstudante, 'id' | 'created_at' | 'estudante_id'>
  ) => {
    const novoDoc: DocumentoEstudante = {
      ...doc,
      id: `doc-${Date.now()}`,
      estudante_id: estudanteId,
      created_at: new Date().toISOString(),
    };
    setEstudantes((prev) =>
      prev.map((est) => {
        if (est.id === estudanteId) {
          return {
            ...est,
            documentos: [...est.documentos, novoDoc],
          };
        }
        return est;
      })
    );
    syncWithTurso('save_documento', novoDoc);
  };

  const addTurma = (novaTurma: Omit<Turma, 'id' | 'created_at' | 'grade_horaria'>) => {
    const rawProfs = novaTurma.professores_ids || (novaTurma.professor_regente_id ? [novaTurma.professor_regente_id] : []);
    const profsLimpos = rawProfs.filter((pid) => {
      const p = professores.find((prof) => prof.id === pid);
      return p && !isProfessorAdministrativo(p, users) && !isProfessorApoio(p);
    });
    const regenteId = profsLimpos[0] || undefined;
    const regente = regenteId ? professores.find((p) => p.id === regenteId) : undefined;
    const cleanApoio = (novaTurma.equipe_apoio_ids || []).filter((pid) => {
      const p = professores.find((prof) => prof.id === pid);
      return p && !isProfessorAdministrativo(p, users);
    });

    const turmaCriada: Turma = {
      ...novaTurma,
      id: `turma-${Date.now()}`,
      professor_regente_id: regenteId,
      professor_regente_nome: regente?.nome_completo,
      professores_ids: profsLimpos,
      equipe_apoio_ids: cleanApoio,
      grade_horaria: [],
      ativa: turmaAtiva(novaTurma),
      created_at: new Date().toISOString(),
    };
    setTurmas((prev) => {
      const updated = [...prev, turmaCriada];
      return updated;
    });
    syncWithTurso('save_turma', turmaCriada);
  };

  const updateTurma = (id: string, updates: Partial<Turma>) => {
    let updatedTurma: Turma | undefined;
    setTurmas((prev) => {
      const updated = prev.map((t) => {
        if (t.id === id) {
          const mod = { ...t, ...updates };
          if (updates.professores_ids !== undefined) {
            const profsLimpos = updates.professores_ids.filter((pid) => {
              const p = professores.find((prof) => prof.id === pid);
              return p && !isProfessorAdministrativo(p, users) && !isProfessorApoio(p);
            });
            mod.professores_ids = profsLimpos;
            if (profsLimpos.length > 0) {
              const regente = professores.find((p) => p.id === profsLimpos[0]);
              mod.professor_regente_id = profsLimpos[0];
              mod.professor_regente_nome = regente?.nome_completo;
            } else {
              mod.professor_regente_id = undefined;
              mod.professor_regente_nome = undefined;
            }
          }
          if (updates.equipe_apoio_ids !== undefined) {
            mod.equipe_apoio_ids = updates.equipe_apoio_ids.filter((pid) => {
              const p = professores.find((prof) => prof.id === pid);
              return p && !isProfessorAdministrativo(p, users);
            });
          }
          updatedTurma = mod;
          return mod;
        }
        return t;
      });
      return updated;
    });

    // Se o nome da turma foi alterado, atualiza o turma_nome dos estudantes preservando o vínculo turma_id 100% intacto
    if (updates.nome) {
      setEstudantes((prev) => {
        const updatedEst = prev.map((est) =>
          est.turma_id === id ? { ...est, turma_nome: updates.nome! } : est
        );
        return updatedEst;
      });
    }

    if (updatedTurma) {
      syncWithTurso('save_turma', updatedTurma);
    }
  };

  const refreshTurmas = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && turmasRef.current.length > 0 && now - lastSyncRef.current.turmas < SYNC_COOLDOWN_MS) {
      return { success: true, count: turmasRef.current.length };
    }
    setCarregandoTurmas(true);
    try {
      let tTurmas: Turma[] | null = null;
      let cleanProf = professoresRef.current;
      let tUsers = usersRef.current;

      // 1. Tenta rota dedicada e rápida /api/turmas com bypass estrito de cache
      try {
        const resFast = await fetch(`/api/turmas?_t=${Date.now()}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0',
          },
        });
        if (resFast.ok) {
          const jsonFast = await resFast.json();
          if (jsonFast.success && Array.isArray(jsonFast.data)) {
            tTurmas = jsonFast.data;
          }
        }
      } catch (errFast) {
        console.warn('Tentando fallback para /api/turso/data:', errFast);
      }

      // 2. Fallback para /api/turso/data caso rota dedicada não retorne turmas
      if (!tTurmas) {
        const res = await fetch(`/api/turso/data?_t=${Date.now()}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0',
          },
        });
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data && Array.isArray(json.data.turmas)) {
            tTurmas = json.data.turmas;
            cleanProf = json.data.professores || professoresRef.current;
            tUsers = json.data.users || usersRef.current;
          }
        }
      }

      if (Array.isArray(tTurmas)) {
        const profById = new Map<string, any>();
        for (const p of cleanProf) {
          if (p?.id) profById.set(p.id, p);
        }
        const hasProfsLoaded = profById.size > 0;

        const cleanTurmas = tTurmas.map((t: Turma) => {
          const rawProfs = t.professores_ids || (t.professor_regente_id ? [t.professor_regente_id] : []);
          const pIds = hasProfsLoaded
            ? rawProfs.filter((pid: string) => {
                const prof = profById.get(pid);
                return prof && !isProfessorAdministrativo(prof, tUsers) && !isProfessorApoio(prof);
              })
            : rawProfs;
          let regId = t.professor_regente_id;
          let regNome = t.professor_regente_nome;
          const regProf = regId ? profById.get(regId) : undefined;
          if (regProf && (isProfessorAdministrativo(regProf, tUsers) || isProfessorApoio(regProf))) {
            regId = pIds[0] || undefined;
            regNome = regId ? profById.get(regId)?.nome_completo : undefined;
          }
          const cleanApoio = hasProfsLoaded
            ? (t.equipe_apoio_ids || []).filter((pid: string) => {
                const prof = profById.get(pid);
                return prof && !isProfessorAdministrativo(prof, tUsers);
              })
            : (t.equipe_apoio_ids || []);
          return {
            ...t,
            professores_ids: pIds,
            professor_regente_id: regId,
            professor_regente_nome: regNome,
            equipe_apoio_ids: cleanApoio,
          };
        });
        setTurmas(cleanTurmas);
        lastSyncRef.current.turmas = Date.now();
        try {
          localStorage.setItem('school_os_turmas', JSON.stringify(cleanTurmas));
        } catch {}
        return { success: true, count: cleanTurmas.length };
      }
      return { success: false, error: 'Nenhuma turma retornada do banco.' };
    } catch (err: any) {
      console.error('Erro ao recarregar turmas do banco Turso:', err);
      return { success: false, error: err?.message || 'Falha ao conectar com o banco de dados.' };
    } finally {
      setCarregandoTurmas(false);
    }
  }, []);

  const addProfessor = (novoProf: Omit<Professor, 'id' | 'created_at'>) => {
    const profCriado: Professor = {
      ...novoProf,
      id: `prof-${Date.now()}`,
      ativo: novoProf.ativo !== false,
      created_at: new Date().toISOString(),
    };
    setProfessores((prev) => {
      const updated = [...prev, profCriado];
      return updated;
    });
    syncWithTurso('save_professor', profCriado);
  };

  const updateProfessor = (id: string, updates: Partial<Professor>) => {
    let updatedProf: Professor | undefined;
    setProfessores((prev) => {
      const updated = prev.map((p) => {
        if (p.id === id) {
          const mod = { ...p, ...updates };
          if (isProfessorAdministrativo(mod, users)) {
            mod.eh_administrativo = true;
            mod.turmas_atribuidas_ids = [];
          }
          updatedProf = mod;
          return mod;
        }
        return p;
      });
      return updated;
    });

    if (updatedProf) {
      syncWithTurso('save_professor', updatedProf);

      // Se o professor passou a ser administrativo ou apoio, limpa vínculos com a regência das turmas
      if (isProfessorAdministrativo(updatedProf, users) || isProfessorApoio(updatedProf)) {
        const profId = updatedProf.id;
        const isAdm = isProfessorAdministrativo(updatedProf, users);
        setTurmas((prevTurmas) => {
          let anyTurmaChanged = false;
          const updatedTurmas = prevTurmas.map((t) => {
            const rawProfs = t.professores_ids || [];
            const rawApoio = t.equipe_apoio_ids || [];
            const hasInRegencia = rawProfs.includes(profId) || t.professor_regente_id === profId;
            const hasInApoio = rawApoio.includes(profId);

            if (isAdm && (hasInRegencia || hasInApoio)) {
              anyTurmaChanged = true;
              const newProfs = rawProfs.filter((pid) => pid !== profId);
              const newApoio = rawApoio.filter((pid) => pid !== profId);
              let newRegId = t.professor_regente_id;
              let newRegNome = t.professor_regente_nome;
              if (newRegId === profId) {
                newRegId = newProfs[0] || undefined;
                newRegNome = newRegId ? professores.find((p) => p.id === newRegId)?.nome_completo : undefined;
              }
              const modTurma = {
                ...t,
                professores_ids: newProfs,
                professor_regente_id: newRegId,
                professor_regente_nome: newRegNome,
                equipe_apoio_ids: newApoio,
              };
              syncWithTurso('save_turma', modTurma);
              return modTurma;
            }

            if (!isAdm && isProfessorApoio(updatedProf) && hasInRegencia) {
              anyTurmaChanged = true;
              const newProfs = rawProfs.filter((pid) => pid !== profId);
              let newRegId = t.professor_regente_id;
              let newRegNome = t.professor_regente_nome;
              if (newRegId === profId) {
                newRegId = newProfs[0] || undefined;
                newRegNome = newRegId ? professores.find((p) => p.id === newRegId)?.nome_completo : undefined;
              }
              const modTurma = {
                ...t,
                professores_ids: newProfs,
                professor_regente_id: newRegId,
                professor_regente_nome: newRegNome,
              };
              syncWithTurso('save_turma', modTurma);
              return modTurma;
            }

            return t;
          });
          return updatedTurmas;
        });
      }
    }
  };

  const toggleProfessorApoio = (id: string) => {
    let updatedProf: Professor | undefined;
    setProfessores((prev) => {
      const updated = prev.map((p) => {
        if (p.id === id) {
          const mod = { ...p, eh_apoio: !p.eh_apoio };
          updatedProf = mod;
          return mod;
        }
        return p;
      });
      return updated;
    });

    if (updatedProf) {
      syncWithTurso('save_professor', updatedProf);

      if (updatedProf.eh_apoio) {
        const profId = updatedProf.id;
        setTurmas((prevTurmas) => {
          let anyTurmaChanged = false;
          const updatedTurmas = prevTurmas.map((t) => {
            const rawProfs = t.professores_ids || [];
            if (rawProfs.includes(profId) || t.professor_regente_id === profId) {
              anyTurmaChanged = true;
              const newProfs = rawProfs.filter((pid) => pid !== profId);
              let newRegId = t.professor_regente_id;
              let newRegNome = t.professor_regente_nome;
              if (newRegId === profId) {
                newRegId = newProfs[0] || undefined;
                newRegNome = newRegId ? professores.find((p) => p.id === newRegId)?.nome_completo : undefined;
              }
              const modTurma = {
                ...t,
                professores_ids: newProfs,
                professor_regente_id: newRegId,
                professor_regente_nome: newRegNome,
              };
              syncWithTurso('save_turma', modTurma);
              return modTurma;
            }
            return t;
          });
          return updatedTurmas;
        });
      }
    }
  };

  const toggleProfessorAdministrativo = (id: string) => {
    let updatedProf: Professor | undefined;
    setProfessores((prev) => {
      const updated = prev.map((p) => {
        if (p.id === id) {
          const novoEhAdm = !p.eh_administrativo;
          const mod = {
            ...p,
            eh_administrativo: novoEhAdm,
            turmas_atribuidas_ids: novoEhAdm ? [] : p.turmas_atribuidas_ids,
          };
          updatedProf = mod;
          return mod;
        }
        return p;
      });
      return updated;
    });

    if (updatedProf) {
      syncWithTurso('save_professor', updatedProf);

      if (updatedProf.eh_administrativo) {
        const profId = updatedProf.id;
        setTurmas((prevTurmas) => {
          let anyTurmaChanged = false;
          const updatedTurmas = prevTurmas.map((t) => {
            const rawProfs = t.professores_ids || [];
            const rawApoio = t.equipe_apoio_ids || [];
            if (rawProfs.includes(profId) || t.professor_regente_id === profId || rawApoio.includes(profId)) {
              anyTurmaChanged = true;
              const newProfs = rawProfs.filter((pid) => pid !== profId);
              const newApoio = rawApoio.filter((pid) => pid !== profId);
              let newRegId = t.professor_regente_id;
              let newRegNome = t.professor_regente_nome;
              if (newRegId === profId) {
                newRegId = newProfs[0] || undefined;
                newRegNome = newRegId ? professores.find((p) => p.id === newRegId)?.nome_completo : undefined;
              }
              const modTurma = {
                ...t,
                professores_ids: newProfs,
                professor_regente_id: newRegId,
                professor_regente_nome: newRegNome,
                equipe_apoio_ids: newApoio,
              };
              syncWithTurso('save_turma', modTurma);
              return modTurma;
            }
            return t;
          });
          return updatedTurmas;
        });
      }
    }
  };

  const refreshProfessores = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && professoresRef.current.length > 0 && now - lastSyncRef.current.professores < SYNC_COOLDOWN_MS) {
      return;
    }
    try {
      const res = await fetch(`/api/professores?_t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          lastSyncRef.current.professores = Date.now();
          const {
            professores: freshProfessores,
            faltasProfessores: freshFaltas,
            reposicoesAulas: freshReposicoes,
            atestadosProfessor: freshAtestados,
            turmas: freshTurmas,
          } = json.data;

          if (Array.isArray(freshProfessores)) {
            setProfessores(freshProfessores);
          }
          if (Array.isArray(freshFaltas)) {
            setFaltasProfessores(freshFaltas);
            try {
              localStorage.setItem('school_os_faltas', JSON.stringify(freshFaltas));
            } catch {}
          }
          if (Array.isArray(freshReposicoes)) {
            setReposicoesAulas(freshReposicoes);
          }
          if (Array.isArray(freshAtestados)) {
            setAtestadosProfessor(freshAtestados);
          }
          if (Array.isArray(freshTurmas) && freshTurmas.length > 0) {
            setTurmas(freshTurmas);
          }
        }
      }
    } catch (err) {
      console.error('Erro ao recarregar professores diretamente da API:', err);
      throw err;
    }
  }, []);

  const deleteProfessor = async (id: string) => {
    const prof = professores.find((p) => p.id === id);
    if (!prof) return;

    // 1. Remove do estado de professores
    setProfessores((prev) => prev.filter((p) => p.id !== id));

    // 2. Limpa vínculos nas turmas
    setTurmas((prevTurmas) => {
      let anyTurmaChanged = false;
      const updatedTurmas = prevTurmas.map((t) => {
        const rawProfs = t.professores_ids || [];
        const rawApoio = t.equipe_apoio_ids || [];
        const hasInRegencia = rawProfs.includes(id) || t.professor_regente_id === id;
        const hasInApoio = rawApoio.includes(id);

        if (hasInRegencia || hasInApoio) {
          anyTurmaChanged = true;
          const newProfs = rawProfs.filter((pid) => pid !== id);
          const newApoio = rawApoio.filter((pid) => pid !== id);
          let newRegId = t.professor_regente_id;
          let newRegNome = t.professor_regente_nome;
          if (newRegId === id) {
            newRegId = newProfs[0] || undefined;
            newRegNome = newRegId ? professores.find((p) => p.id === newRegId)?.nome_completo : undefined;
          }
          const modTurma = {
            ...t,
            professores_ids: newProfs,
            professor_regente_id: newRegId,
            professor_regente_nome: newRegNome,
            equipe_apoio_ids: newApoio,
          };
          syncWithTurso('save_turma', modTurma);
          return modTurma;
        }
        return t;
      });
      return anyTurmaChanged ? updatedTurmas : prevTurmas;
    });

    // 3. Remove ausências, atestados e reposições do professor
    setFaltasProfessores((prev) => prev.filter((f) => f.professor_id !== id));
    setAtestadosProfessor((prev) => prev.filter((a) => a.professor_id !== id));
    setReposicoesAulas((prev) => prev.filter((r) => r.professor_id !== id));

    // 4. Remove credencial em users (se não for admin)
    setUsers((prevUsers) => {
      const cleanCpf = prof.cpf?.replace(/\D/g, '');
      const updated = prevUsers.filter((u) => {
        if (u.role === 'admin') return true;
        if (cleanCpf && u.cpf?.replace(/\D/g, '') === cleanCpf) return false;
        return true;
      });
      localStorage.setItem('school_os_users', JSON.stringify(updated));
      return updated;
    });

    // 5. Auditoria de exclusão
    try {
      await addActivityLog({
        user_id: currentUser?.id || 'sistema',
        user_name: currentUser?.name || 'Administrador',
        user_role: currentUser?.role || 'admin',
        action: 'EXCLUSAO_COLABORADOR',
        details: `Exclusão definitiva do colaborador inativado ${prof.nome_completo} (Matrícula: ${prof.matricula}, Tipo: ${prof.tipo_profissional || 'docente'}).`,
      });
    } catch {}

    // 6. Sincroniza com Turso
    await syncWithTurso('delete_professor', { id });
  };

  const addFaltaProfessor = async (novaFalta: Omit<FaltaProfessor, 'id' | 'created_at'>): Promise<FaltaProfessor> => {
    const prof = professores.find(p => p.id === novaFalta.professor_id);
    const dataIni = novaFalta.data_inicio || novaFalta.data_falta || new Date().toISOString().split('T')[0];
    const dataFim = novaFalta.data_fim || dataIni;
    const aulasTotais = Number(novaFalta.aulas_totais_devidas ?? novaFalta.aulas_faltadas ?? 1);
    const aulasCalc = Number(novaFalta.aulas_calculadas_sistema ?? aulasTotais);
    const motivoTexto = (novaFalta.motivo || novaFalta.justificativa || '').toUpperCase();

    const faltaCriada: FaltaProfessor = {
      ...novaFalta,
      id: `falta-${Date.now()}`,
      professor_nome: prof?.nome_completo || novaFalta.professor_nome || 'Professor',
      tipo_registro: novaFalta.tipo_registro || (dataIni !== dataFim ? 'PERIODO' : 'DATA_UNICA'),
      data_inicio: dataIni,
      data_fim: dataFim,
      data_falta: dataIni,
      aulas_calculadas_sistema: aulasCalc,
      aulas_totais_devidas: aulasTotais,
      aulas_faltadas: aulasTotais,
      aulas_pagas: novaFalta.aulas_pagas || 0,
      aulas_abonadas: novaFalta.aulas_abonadas || 0,
      status_reposicao: novaFalta.status_reposicao || 'A pagar',
      historico_pagamentos: novaFalta.historico_pagamentos || [],
      motivo: motivoTexto,
      justificativa: motivoTexto,
      atestado_drive_url: novaFalta.atestado_drive_url || novaFalta.atestado_drive_link,
      atestado_drive_link: novaFalta.atestado_drive_link || novaFalta.atestado_drive_url,
      drive_file_id: novaFalta.drive_file_id || novaFalta.atestado_drive_id,
      atestado_drive_id: novaFalta.atestado_drive_id || novaFalta.drive_file_id,
      observacao: novaFalta.observacao,
      usuario_registro_id: novaFalta.usuario_registro_id || currentUser.id,
      created_at: new Date().toISOString(),
    };
    setFaltasProfessores((prev) => [faltaCriada, ...prev]);
    await syncWithTurso('save_falta', faltaCriada);
    return faltaCriada;
  };

  const updateFaltaProfessor = (id: string, updates: Partial<FaltaProfessor>) => {
    let updatedFalta: FaltaProfessor | undefined;
    setFaltasProfessores((prev) =>
      prev.map((f) => {
        if (f.id === id) {
          const mod = {
            ...f,
            ...updates,
            data_falta: updates.data_inicio || f.data_falta,
            aulas_faltadas: updates.aulas_totais_devidas ?? f.aulas_faltadas,
            justificativa: updates.motivo || f.justificativa,
            atestado_drive_link: updates.atestado_drive_url !== undefined ? updates.atestado_drive_url : f.atestado_drive_link,
            atestado_drive_id: updates.drive_file_id !== undefined ? updates.drive_file_id : f.atestado_drive_id,
          };
          updatedFalta = mod;
          return mod;
        }
        return f;
      })
    );
    if (updatedFalta) {
      syncWithTurso('save_falta', updatedFalta);
    }
  };

  const deleteFaltaProfessor = async (id: string, fileId?: string, nomeArquivo?: string) => {
    const falta = faltasProfessores.find(f => f.id === id);
    const targetFileId = fileId || falta?.drive_file_id || falta?.atestado_drive_id;
    const targetNomeArquivo = nomeArquivo || `atestado_falta_${id}`;

    setFaltasProfessores(prev => prev.filter(f => f.id !== id));
    syncWithTurso('delete_falta', { id });

    if (targetFileId) {
      try {
        await fetch('/api/upload-drive', {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            'x-user-id': currentUser.id,
            'x-user-name': currentUser.name,
            'x-user-role': currentUser.role,
          },
          body: JSON.stringify({
            fileId: targetFileId,
            faltaId: id,
            professorId: falta?.professor_id,
            nomeArquivo: targetNomeArquivo,
          }),
        });
      } catch (e) {
        console.warn('Aviso ao excluir atestado do Drive ao excluir falta:', e);
      }
    }
  };

  const deleteAtestadoFalta = async (faltaId: string, fileId?: string, nomeArquivo?: string) => {
    const falta = faltasProfessores.find(f => f.id === faltaId);
    const targetFileId = fileId || falta?.drive_file_id || falta?.atestado_drive_id;
    const targetNomeArquivo = nomeArquivo || `atestado_${faltaId}`;

    updateFaltaProfessor(faltaId, {
      atestado_drive_url: undefined,
      atestado_drive_link: undefined,
      drive_file_id: undefined,
      atestado_drive_id: undefined,
    });

    if (targetFileId) {
      try {
        await fetch('/api/upload-drive', {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            'x-user-id': currentUser.id,
            'x-user-name': currentUser.name,
            'x-user-role': currentUser.role,
          },
          body: JSON.stringify({
            fileId: targetFileId,
            faltaId,
            professorId: falta?.professor_id,
            nomeArquivo: targetNomeArquivo,
          }),
        });
      } catch (e) {
        console.warn('Aviso ao excluir atestado médico do Google Drive:', e);
      }
    }
  };

  // Descontinuado: Ausências agora são definitivas e ativas de imediato sem necessidade de homologação
  const toggleHomologarFalta = (_id: string) => {
    // No-op mantido apenas para compatibilidade
  };

  const pagarTodasAulasAusencia = async (faltaId: string, usuarioId?: string, usuarioNome?: string) => {
    let updatedFalta: FaltaProfessor | undefined;
    let historicoItem: HistoricoReposicaoPagamento | undefined;

    setFaltasProfessores((prev) =>
      prev.map((f) => {
        if (f.id === faltaId) {
          const totalDevido = Number(f.aulas_totais_devidas ?? f.aulas_faltadas ?? 1);
          const aulasPagasAtual = Number(f.aulas_pagas ?? 0);
          const aulasAbonadasAtual = Number(f.aulas_abonadas ?? 0);
          const saldoRestante = Math.max(0, totalDevido - (aulasPagasAtual + aulasAbonadasAtual));
          if (saldoRestante <= 0) return f;

          const novasAulasPagas = totalDevido - aulasAbonadasAtual;
          const novoStatus: StatusReposicaoAusencia = 'Totalmente Pago';

          historicoItem = {
            id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            ausencia_id: faltaId,
            aulas_abatidas: saldoRestante,
            tipo_baixa: 'PAGAMENTO',
            data_registro: new Date().toISOString(),
            usuario_id: usuarioId || currentUser?.id,
            usuario_nome: usuarioNome || currentUser?.name || 'Administração',
            observacao: 'Quitação integral de saldo de reposição',
          };

          const novoHistorico = [historicoItem, ...(f.historico_pagamentos || [])];

          updatedFalta = {
            ...f,
            aulas_pagas: novasAulasPagas,
            status_reposicao: novoStatus,
            historico_pagamentos: novoHistorico,
          };
          return updatedFalta;
        }
        return f;
      })
    );

    if (updatedFalta && historicoItem) {
      syncWithTurso('save_baixa_reposicao', {
        ausencia_id: faltaId,
        aulas_pagas: updatedFalta.aulas_pagas,
        aulas_abonadas: updatedFalta.aulas_abonadas ?? 0,
        status_reposicao: updatedFalta.status_reposicao,
        historico: historicoItem,
      });
    }
  };

  const pagarParcialAusencia = async (
    faltaId: string,
    dados: { aulasPagasQtd: number; dataReposicao?: string; observacao?: string; usuarioId?: string; usuarioNome?: string }
  ) => {
    let updatedFalta: FaltaProfessor | undefined;
    let historicoItem: HistoricoReposicaoPagamento | undefined;

    setFaltasProfessores((prev) =>
      prev.map((f) => {
        if (f.id === faltaId) {
          const totalDevido = Number(f.aulas_totais_devidas ?? f.aulas_faltadas ?? 1);
          const aulasPagasAtual = Number(f.aulas_pagas ?? 0);
          const aulasAbonadasAtual = Number(f.aulas_abonadas ?? 0);
          const saldoRestante = Math.max(0, totalDevido - (aulasPagasAtual + aulasAbonadasAtual));
          if (saldoRestante <= 0) return f;
          
          const qtd = Math.min(saldoRestante, Math.max(1, Number(dados.aulasPagasQtd) || 1));
          const novasAulasPagas = aulasPagasAtual + qtd;
          const novoSaldo = Math.max(0, totalDevido - (novasAulasPagas + aulasAbonadasAtual));
          const novoStatus: StatusReposicaoAusencia = novoSaldo === 0 ? 'Totalmente Pago' : 'Pago Parcialmente';

          historicoItem = {
            id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            ausencia_id: faltaId,
            aulas_abatidas: qtd,
            tipo_baixa: 'PAGAMENTO',
            data_reposicao: dados.dataReposicao || new Date().toISOString().split('T')[0],
            observacao: dados.observacao?.trim() || undefined,
            data_registro: new Date().toISOString(),
            usuario_id: dados.usuarioId || currentUser?.id,
            usuario_nome: dados.usuarioNome || currentUser?.name || 'Administração',
          };

          const novoHistorico = [historicoItem, ...(f.historico_pagamentos || [])];

          updatedFalta = {
            ...f,
            aulas_pagas: novasAulasPagas,
            status_reposicao: novoStatus,
            historico_pagamentos: novoHistorico,
          };
          return updatedFalta;
        }
        return f;
      })
    );

    if (updatedFalta && historicoItem) {
      syncWithTurso('save_baixa_reposicao', {
        ausencia_id: faltaId,
        aulas_pagas: updatedFalta.aulas_pagas,
        aulas_abonadas: updatedFalta.aulas_abonadas ?? 0,
        status_reposicao: updatedFalta.status_reposicao,
        historico: historicoItem,
      });
    }
  };

  const abonarAulasAusencia = async (faltaId: string, usuarioId?: string, usuarioNome?: string) => {
    let updatedFalta: FaltaProfessor | undefined;
    let historicoItem: HistoricoReposicaoPagamento | undefined;

    setFaltasProfessores((prev) =>
      prev.map((f) => {
        if (f.id === faltaId) {
          const totalDevido = Number(f.aulas_totais_devidas ?? f.aulas_faltadas ?? 1);
          const aulasPagasAtual = Number(f.aulas_pagas ?? 0);
          const aulasAbonadasAtual = Number(f.aulas_abonadas ?? 0);
          const saldoRestante = Math.max(0, totalDevido - (aulasPagasAtual + aulasAbonadasAtual));
          if (saldoRestante <= 0) return f;

          const novasAulasAbonadas = totalDevido - aulasPagasAtual;
          const novoStatus: StatusReposicaoAusencia = 'Abonadas';

          historicoItem = {
            id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            ausencia_id: faltaId,
            aulas_abatidas: saldoRestante,
            tipo_baixa: 'ABONO',
            data_registro: new Date().toISOString(),
            usuario_id: usuarioId || currentUser?.id,
            usuario_nome: usuarioNome || currentUser?.name || 'Gestão Escolar',
            observacao: 'Abono autorizado pela gestão escolar',
          };

          const novoHistorico = [historicoItem, ...(f.historico_pagamentos || [])];

          updatedFalta = {
            ...f,
            aulas_abonadas: novasAulasAbonadas,
            status_reposicao: novoStatus,
            historico_pagamentos: novoHistorico,
          };
          return updatedFalta;
        }
        return f;
      })
    );

    if (updatedFalta && historicoItem) {
      syncWithTurso('save_baixa_reposicao', {
        ausencia_id: faltaId,
        aulas_pagas: updatedFalta.aulas_pagas ?? 0,
        aulas_abonadas: updatedFalta.aulas_abonadas,
        status_reposicao: updatedFalta.status_reposicao,
        historico: historicoItem,
      });
    }
  };

  const refreshEventos = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && eventosRef.current.length > 0 && now - lastSyncRef.current.eventos < SYNC_COOLDOWN_MS) {
      return;
    }
    try {
      const res = await fetch(`/api/calendario/eventos?t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          Pragma: 'no-cache',
        },
      });
      if (res.ok) {
        const json = await res.json();
        const lista = json.success && Array.isArray(json.data) ? json.data : Array.isArray(json) ? json : null;
        if (lista) {
          lastSyncRef.current.eventos = Date.now();
          setEventos(lista);
          try {
            localStorage.setItem('school_os_eventos', JSON.stringify(lista));
          } catch {}
        }
      }
    } catch (err) {
      console.error('Erro ao recarregar eventos do banco de dados:', err);
    }
  }, []);

  const recarregarDadosBanco = async () => {
    setCarregandoDadosBanco(true);
    try {
      await Promise.allSettled([
        refreshTurmas(),
        refreshEventos(),
        fetch(`/api/turso/data?_t=${Date.now()}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
          },
        })
          .then((res) => res.json())
          .then((json) => {
            if (json.success && json.data) {
              if (Array.isArray(json.data.estudantes)) {
                setEstudantes(json.data.estudantes);
              }
              if (Array.isArray(json.data.professores)) {
                setProfessores(json.data.professores);
              }
              if (Array.isArray(json.data.faltasProfessores)) {
                setFaltasProfessores(json.data.faltasProfessores);
              }
              if (json.data.escolaConfig) {
                setEscolaConfigState(json.data.escolaConfig);
              }
            }
          })
          .catch((err) => {
            console.warn('Erro ao atualizar dados do banco:', err);
          }),
      ]);
    } finally {
      setCarregandoDadosBanco(false);
    }
  };

  const addEvento = async (novoEvento: Omit<EventoEscolar, 'id' | 'created_at'>) => {
    const eventoCriado: EventoEscolar = {
      ...novoEvento,
      id: `ev-${Date.now()}`,
      created_at: new Date().toISOString(),
    };
    setEventos((prev) => [...prev.filter((e) => e.id !== eventoCriado.id), eventoCriado]);

    try {
      const res = await fetch('/api/calendario/eventos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventoCriado),
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setEventos((prev) => prev.map((e) => (e.id === eventoCriado.id ? json.data : e)));
        }
      } else {
        syncWithTurso('save_evento', eventoCriado);
      }
    } catch (err) {
      console.error('Erro ao salvar evento:', err);
      syncWithTurso('save_evento', eventoCriado);
    }
  };

  const updateEvento = async (id: string, dadosAtualizados: Partial<EventoEscolar>) => {
    let updatedObj: EventoEscolar | undefined;
    setEventos((prev) => {
      const idx = prev.findIndex((ev) => ev.id === id);
      if (idx === -1) return prev;
      const updated: EventoEscolar = { ...prev[idx], ...dadosAtualizados };
      updatedObj = updated;
      const nextList = [...prev];
      nextList[idx] = updated;
      return nextList;
    });

    if (updatedObj) {
      try {
        const res = await fetch('/api/calendario/eventos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedObj),
          cache: 'no-store',
        });
        if (!res.ok) {
          syncWithTurso('save_evento', updatedObj);
        }
      } catch (err) {
        console.error('Erro ao atualizar evento:', err);
        syncWithTurso('save_evento', updatedObj);
      }
    }
  };

  const deleteEvento = async (id: string, aPartirDeAno?: number) => {
    if (aPartirDeAno) {
      setEventos((prev) =>
        prev
          .map((ev) => {
            if (ev.id !== id) return ev;
            const anoIni = Number((ev.data_inicio || '').split('-')[0]) || aPartirDeAno;
            if (aPartirDeAno <= anoIni) return null;
            return {
              ...ev,
              recorrencia_data_limite: `${aPartirDeAno - 1}-12-31`,
            };
          })
          .filter(Boolean) as EventoEscolar[]
      );
    } else {
      setEventos((prev) => prev.filter((ev) => ev.id !== id));
    }

    try {
      const url = aPartirDeAno
        ? `/api/calendario/eventos?id=${encodeURIComponent(id)}&apartir_de_ano=${aPartirDeAno}`
        : `/api/calendario/eventos?id=${encodeURIComponent(id)}`;
      const res = await fetch(url, {
        method: 'DELETE',
        cache: 'no-store',
      });
      if (!res.ok) {
        syncWithTurso('delete_evento', { id, aPartirDeAno });
      }
    } catch (err) {
      console.error('Erro ao excluir evento:', err);
      syncWithTurso('delete_evento', { id, aPartirDeAno });
    }
  };

  const addCategoriaEvento = async (novaCat: Omit<CalendarioCategoria, 'id'>): Promise<{ success: boolean; error?: string }> => {
    if (!novaCat.nome.trim()) {
      return { success: false, error: 'O nome da categoria é obrigatório.' };
    }
    const existe = categoriasEvento.some(c => c.nome.trim().toLowerCase() === novaCat.nome.trim().toLowerCase());
    if (existe) {
      return { success: false, error: 'Já existe uma categoria cadastrada com este nome.' };
    }
    const catCriada: CalendarioCategoria = {
      ...novaCat,
      id: `cat-${Date.now()}`,
      nome: novaCat.nome.trim(),
      sistema_protegida: false,
      created_at: new Date().toISOString(),
    };
    setCategoriasEvento(prev => [...prev, catCriada]);
    syncWithTurso('save_categoria_evento', catCriada);
    return { success: true };
  };

  const updateCategoriaEvento = async (id: string, atualizacao: Partial<CalendarioCategoria>): Promise<{ success: boolean; error?: string }> => {
    const cat = categoriasEvento.find(c => c.id === id);
    if (!cat) return { success: false, error: 'Categoria não encontrada.' };
    
    if (cat.sistema_protegida && atualizacao.nome && atualizacao.nome.trim().toLowerCase() !== cat.nome.trim().toLowerCase()) {
      return { success: false, error: 'O nome de uma categoria protegida do sistema não pode ser alterado.' };
    }

    const isAniversarios = cat.id === 'cat-aniversarios' || cat.nome.toLowerCase() === 'aniversários';
    if (isAniversarios && atualizacao.visivel_docentes === true) {
      return { success: false, error: 'A categoria Aniversários é de uso restrito da gestão e não pode ser visível aos docentes.' };
    }

    if (atualizacao.nome && atualizacao.nome.trim().toLowerCase() !== cat.nome.trim().toLowerCase()) {
      const existeOutra = categoriasEvento.some(
        c => c.id !== id && c.nome.trim().toLowerCase() === atualizacao.nome!.trim().toLowerCase()
      );
      if (existeOutra) {
        return { success: false, error: 'Já existe uma categoria cadastrada com este nome.' };
      }
    }

    const catAtualizada: CalendarioCategoria = {
      ...cat,
      ...atualizacao,
      nome: atualizacao.nome ? atualizacao.nome.trim() : cat.nome,
      cor_hex: atualizacao.cor_hex ? atualizacao.cor_hex.trim() : cat.cor_hex,
      visivel_docentes: isAniversarios ? false : (atualizacao.visivel_docentes !== undefined ? atualizacao.visivel_docentes : cat.visivel_docentes),
    };

    setCategoriasEvento(prev => prev.map(c => c.id === id ? catAtualizada : c));
    syncWithTurso('save_categoria_evento', catAtualizada);

    // Se a cor da categoria mudou, atualiza eventos associados que usavam a cor antiga padrão
    if (atualizacao.cor_hex && atualizacao.cor_hex.toLowerCase() !== cat.cor_hex.toLowerCase()) {
      const corAntiga = cat.cor_hex.toLowerCase();
      const corNova = atualizacao.cor_hex;
      setEventos(prev =>
        prev.map(ev => {
          const pertence = ev.categoria === cat.id || ev.categoria === cat.nome;
          if (pertence && (!ev.cor || ev.cor.toLowerCase() === corAntiga)) {
            const evAtualizado = { ...ev, cor: corNova };
            syncWithTurso('save_evento', evAtualizado);
            return evAtualizado;
          }
          return ev;
        })
      );
    }

    return { success: true };
  };

  const deleteCategoriaEvento = async (id: string): Promise<{ success: boolean; error?: string }> => {
    const cat = categoriasEvento.find(c => c.id === id);
    if (!cat) return { success: false, error: 'Categoria não encontrada.' };
    if (cat.sistema_protegida || cat.id === 'cat-aniversarios' || cat.nome.toLowerCase() === 'aniversários') {
      return { success: false, error: 'A categoria Aniversários é protegida do sistema e não pode ser excluída.' };
    }
    setCategoriasEvento(prev => prev.filter(c => c.id !== id));
    syncWithTurso('delete_categoria_evento', { id });
    return { success: true };
  };

  const sincronizarFuncionariosCalendario = async () => {
    try {
      const res = await fetch('/api/calendario/sincronizar-funcionarios', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': role,
        },
        cache: 'no-store',
      });

      if (res.ok) {
        const json = await res.json();
        await refreshEventos();
        return json;
      } else {
        const errJson = await res.json().catch(() => ({}));
        console.warn('API retornou erro na sincronização, executando fallback local:', errJson);
      }
    } catch (e) {
      console.warn('Falha na chamada de sincronização via API:', e);
    }

    // Fallback in-memory/local
    try {
      const anoLetivo = escolaConfig.ano_letivo_ativo || new Date().getFullYear();
      let cadastrados = 0;
      let alterados = 0;
      let inalterados = 0;
      let semDataNascimento = 0;

      const novosEventos = [...eventos];

      for (const prof of professores) {
        const parsed = parseDataNascimento(prof.data_nascimento);
        if (!parsed) {
          semDataNascimento++;
          continue;
        }

        const { dia, mes } = parsed;
        const titulo = extrairPrimeiroESegundoNome(prof.nome_completo);
        const diaStr = String(dia).padStart(2, '0');
        const mesStr = String(mes).padStart(2, '0');
        const dataEvento = `${anoLetivo}-${mesStr}-${diaStr}`;
        const desc = `Aniversário de ${prof.nome_completo} [prof_id:${prof.id}]`;

        const idx = novosEventos.findIndex(
          (ev) =>
            ev.id === `aniv-prof-${prof.id}` ||
            (ev.descricao && ev.descricao.includes(`[prof_id:${prof.id}]`)) ||
            (['aniverssarios', 'aniversarios', 'cat-aniversarios', 'aniversário', 'aniversários'].includes(ev.categoria?.toLowerCase()) &&
              ev.titulo?.trim().toLowerCase() === titulo.toLowerCase())
        );

        if (idx === -1) {
          const novoEv: EventoEscolar = {
            id: `aniv-prof-${prof.id}`,
            titulo,
            descricao: desc,
            data_inicio: dataEvento,
            data_fim: dataEvento,
            categoria: 'aniverssarios',
            cor: '#4169E1',
            publico_alvo: 'Toda a Escola',
            all_day: true,
            created_at: new Date().toISOString(),
            recorrencia_tipo: 'ANUAL',
            recorrencia_dia: dia,
            recorrencia_mes: mes,
            recorrencia_ativa: true,
            recorrencia_data_limite: null,
          };
          novosEventos.push(novoEv);
          syncWithTurso('save_evento', novoEv);
          cadastrados++;
        } else {
          const ev = novosEventos[idx];
          const precisaAtualizar =
            ev.titulo !== titulo ||
            ev.recorrencia_dia !== dia ||
            ev.recorrencia_mes !== mes ||
            ev.recorrencia_tipo !== 'ANUAL' ||
            !ev.recorrencia_ativa ||
            ev.data_inicio !== dataEvento ||
            ev.categoria !== 'aniverssarios';

          if (precisaAtualizar) {
            const evAtualizado: EventoEscolar = {
              ...ev,
              titulo,
              descricao: desc,
              data_inicio: dataEvento,
              data_fim: dataEvento,
              categoria: 'aniverssarios',
              cor: '#4169E1',
              recorrencia_tipo: 'ANUAL',
              recorrencia_dia: dia,
              recorrencia_mes: mes,
              recorrencia_ativa: true,
              recorrencia_data_limite: null,
            };
            novosEventos[idx] = evAtualizado;
            syncWithTurso('save_evento', evAtualizado);
            alterados++;
          } else {
            inalterados++;
          }
        }
      }

      setEventos(novosEventos);
      try {
        localStorage.setItem('school_os_eventos', JSON.stringify(novosEventos));
      } catch {}

      return {
        success: true,
        totalProfessores: professores.length,
        cadastrados,
        alterados,
        inalterados,
        semDataNascimento,
      };
    } catch (err: any) {
      console.error('Erro no fallback de sincronização de funcionários:', err);
      return { success: false, error: err.message || 'Erro ao sincronizar funcionários' };
    }
  };

  const addActivityLog = async (logData: Omit<ActivityLog, 'id' | 'created_at'>): Promise<ActivityLog> => {
    const newLog: ActivityLog = {
      ...logData,
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      created_at: new Date().toISOString(),
    };

    // Atualização otimista
    setActivityLogs((prev) => [newLog, ...prev]);

    // Persistência Append-Only no Turso
    try {
      const res = await fetch('/api/auditoria', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newLog),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.log) {
          setActivityLogs((prev) => prev.map((l) => (l.id === newLog.id ? data.log : l)));
          return data.log;
        }
      }
    } catch (err) {
      console.warn('Log mantido localmente. Erro ao sincronizar com Turso:', err);
    }

    return newLog;
  };

  const refreshActivityLogs = async () => {
    try {
      const res = await fetch('/api/auditoria');
      if (res.ok) {
        const data = await res.json();
        if (data.logs && Array.isArray(data.logs)) {
          setActivityLogs(data.logs);
        }
      }
    } catch (err) {
      console.error('Erro ao atualizar logs:', err);
    }
  };

  const toggleStatusTurma = async (turmaId: string, novaAtiva: boolean) => {
    const turma = turmas.find((t) => t.id === turmaId);
    if (!turma) return;

    const statusAnterior = turmaAtiva(turma);
    if (statusAnterior === novaAtiva) return;

    // Estudantes vinculados
    const estudantesTurma = estudantes.filter((e) => e.turma_id === turmaId &&
      e.status_matricula === (novaAtiva ? 'Trancado' : 'Ativo'));
    const novoStatusMatricula = novaAtiva ? 'Ativo' : 'Trancado';

    const estudantesAfetados: EstudanteAfetadoLog[] = estudantesTurma.map((est) => ({
      id: est.id,
      nome: est.nome_completo,
      status_anterior: est.status_matricula,
      status_novo: novoStatusMatricula,
    }));

    const resposta = await fetch('/api/turso/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'alterar_status_turma', payload: { id: turmaId, ativa: novaAtiva } }),
    });
    if (!resposta.ok || !(await resposta.json()).success) {
      throw new Error('O banco não confirmou a mudança de status da turma.');
    }

    // Atualiza status da turma
    setTurmas((prev) =>
      prev.map((t) => (t.id === turmaId ? { ...t, ativa: novaAtiva } : t))
    );

    // Atualiza status dos estudantes vinculados
    setEstudantes((prev) =>
      prev.map((est) => {
        if (estudantesTurma.some(e => e.id === est.id)) {
          return {
            ...est,
            status_matricula: novoStatusMatricula as Estudante['status_matricula'],
          };
        }
        return est;
      })
    );

    // Registra log imutável
    const userName = role === 'admin' ? 'Administrador Geral' : 'Professor';

    const resumo = novaAtiva
      ? `Status alterado para Ativo (${estudantesAfetados.length} alunos reativados)`
      : `Status alterado para Inativo (${estudantesAfetados.length} alunos trancados)`;

    await addActivityLog({
      action_type: 'CLASS_STATUS_CHANGE',
      user_id: `user-${role}`,
      user_name: userName,
      target_class_id: turmaId,
      target_class_name: turma.nome,
      details: {
        resumo,
        status_anterior: statusAnterior,
        status_novo: novaAtiva,
        total_afetados: estudantesAfetados.length,
        estudantes_afetados: estudantesAfetados,
      },
    });
  };

  const migrarEstudantes = async (
    estudantesIds: string[],
    turmaOrigemId: string,
    turmaDestinoId: string
  ) => {
    if (!estudantesIds || estudantesIds.length === 0) return;

    const turmaOrigem = turmas.find((t) => t.id === turmaOrigemId);
    const turmaDestino = turmas.find((t) => t.id === turmaDestinoId);

    if (!turmaDestino) return;

    const estudantesParaMigrar = estudantes.filter((e) =>
      estudantesIds.includes(e.id) && e.status_matricula !== 'CONCLUINTE'
    );

    const estudantesAfetados: EstudanteAfetadoLog[] = estudantesParaMigrar.map((est) => ({
      id: est.id,
      nome: est.nome_completo,
      status_anterior: est.turma_nome || turmaOrigem?.nome || 'Turma anterior',
      status_novo: turmaDestino.nome,
    }));

    // Atualiza turma dos estudantes
    setEstudantes((prev) =>
      prev.map((est) => {
        if (estudantesIds.includes(est.id) && est.status_matricula !== 'CONCLUINTE') {
          return {
            ...est,
            turma_id: turmaDestinoId,
            turma_nome: turmaDestino.nome,
          };
        }
        return est;
      })
    );

    syncWithTurso('migrar_estudantes', {
      estudantesIds: estudantesParaMigrar.map(e => e.id),
      turmaDestinoId,
      turmaDestinoNome: turmaDestino.nome,
    });

    const userName = role === 'admin' ? 'Administrador Geral' : 'Professor';

    const resumo = `${estudantesAfetados.length} aluno(s) migrado(s) para ${turmaDestino.nome}`;

    await addActivityLog({
      action_type: 'STUDENT_MIGRATION',
      user_id: `user-${role}`,
      user_name: userName,
      target_class_id: turmaDestinoId,
      target_class_name: `${turmaOrigem?.nome || 'Origem'} ➡️ ${turmaDestino.nome}`,
      details: {
        resumo,
        turma_origem_id: turmaOrigemId,
        turma_origem_nome: turmaOrigem?.nome || 'Turma Origem',
        turma_destino_id: turmaDestinoId,
        turma_destino_nome: turmaDestino.nome,
        total_afetados: estudantesAfetados.length,
        estudantes_afetados: estudantesAfetados,
      },
    });
  };

  // 1. Relatórios Pedagógicos Colaborativos com IA (Persistidos no Banco de Dados Turso)
  const addSolicitacaoRelatorio = (alunoId: string, _adminId?: string, professoresIdsParam?: string[], _obs?: string): string => {
    const novaSolId = `sol-${Date.now()}`;
    const agora = new Date().toISOString();
    const novaSol: SolicitacaoRelatorio = {
      id: novaSolId,
      aluno_id: alunoId,
      status: 'pendente',
      data_solicitacao: agora.split('T')[0],
      admin_solicitante_id: _adminId || currentUser.id,
      created_at: agora,
    };

    setSolicitacoesRelatorio(prev => [novaSol, ...prev]);

    // Localiza a turma associada ao estudante
    const aluno = estudantes.find(e => e.id === alunoId);
    const turma = turmas.find(t => 
      (aluno?.turma_id && t.id === aluno.turma_id) || 
      (t.nome && aluno?.turma_nome && t.nome.trim().toLowerCase() === aluno.turma_nome.trim().toLowerCase())
    );

    // Obtém exclusivamente os professores docentes da turma do estudante que NÃO sejam Administrativos
    const docentesTurma = obterProfessoresDocentesDaTurma(turma, professores, users);
    let profsValidos: Professor[] = docentesTurma;

    if (professoresIdsParam && professoresIdsParam.length > 0) {
      profsValidos = docentesTurma.filter(p => professoresIdsParam.includes(p.id));
    }

    const profsIds = profsValidos.map(p => p.id);

    const novosRelatoriosProfessores: RelatorioProfessor[] = profsIds.map(profId => ({
      id: `rel-prof-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      solicitacao_id: novaSolId,
      professor_id: profId,
      rascunho_original: '',
      texto_ia: '',
      texto_final: '',
      status: 'pendente',
      created_at: agora,
    }));

    setRelatoriosProfessores(prev => [...novosRelatoriosProfessores, ...prev]);

    // Persistência direta e imediata no banco de dados Turso
    fetch('/api/turso/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'criar_solicitacao_relatorio',
        payload: {
          solicitacao: novaSol,
          relatorios_professores: novosRelatoriosProfessores,
        },
      }),
    }).catch(err => console.error('[Turso Sync] Falha ao persistir solicitação no banco:', err));

    return novaSolId;
  };

  const salvarRascunhoProfessor = (relatorioId: string, rascunho: string) => {
    setRelatoriosProfessores(prev =>
      prev.map(r => (r.id === relatorioId ? { ...r, rascunho_original: rascunho, texto_final: r.texto_final || rascunho } : r))
    );

    // Persistência direta e imediata no banco de dados Turso
    fetch('/api/turso/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'salvar_rascunho_professor',
        payload: {
          relatorio_id: relatorioId,
          rascunho,
        },
      }),
    }).catch(err => console.error('[Turso Sync] Falha ao salvar rascunho no banco:', err));
  };

  const limparRascunhoProfessor = (relatorioId: string) => {
    setRelatoriosProfessores(prev => {
      const updated = prev.map(r => (r.id === relatorioId ? {
        ...r,
        rascunho_original: '',
        texto_ia: '',
        texto_final: r.status === 'enviado' ? r.texto_final : ''
      } : r));
      try {
        localStorage.setItem('school_os_relatorios_professores', JSON.stringify(updated));
      } catch (_) {}
      return updated;
    });

    // Remove qualquer cache no localStorage e sessionStorage
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem(`rascunho_parecer_${relatorioId}`);
        sessionStorage.removeItem(`rascunho_parecer_${relatorioId}`);
        localStorage.removeItem(`draft_relatorio_${relatorioId}`);
        sessionStorage.removeItem(`draft_relatorio_${relatorioId}`);
      }
    } catch (_) {}

    // Sincroniza a limpeza diretamente no banco de dados Turso
    fetch('/api/turso/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'limpar_rascunho_professor',
        payload: {
          relatorio_id: relatorioId,
        },
      }),
    }).catch(err => console.error('[Turso Sync] Falha ao limpar rascunho no banco:', err));
  };

  const polirRelatorioComIA = async (
    relatorioId: string, 
    rascunho: string,
    dadosExtras?: { estudante?: Estudante; turma?: Turma; tentativa?: number; apiKey?: string }
  ): Promise<string> => {
    const rel = relatoriosProfessores.find(r => r.id === relatorioId);
    const sol = solicitacoesRelatorio.find(s => s.id === rel?.solicitacao_id);
    const aluno = dadosExtras?.estudante || estudantes.find(e => e.id === sol?.aluno_id);
    const turma = dadosExtras?.turma || turmas.find(t => t.id === aluno?.turma_id);
    const prof = professores.find(p => p.id === rel?.professor_id);

    const nomeEstudante = aluno?.nome_completo || 'Estudante';
    const generoEstudante = aluno?.genero || (aluno as any)?.sexo || '';
    const userApiKey = dadosExtras?.apiKey || undefined;
    const tentativa = dadosExtras?.tentativa || 1;

    const res = await fetch('/api/ia/polir-relatorio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rascunho,
        alunoNome: nomeEstudante,
        estudanteNome: nomeEstudante,
        alunoGenero: generoEstudante,
        estudanteGenero: generoEstudante,
        genero: generoEstudante,
        turmaNome: turma?.nome || '',
        anoEscolar: turma?.grupo || turma?.nome || aluno?.turma_nome || '',
        disciplina: prof?.disciplinas?.join(', ') || '',
        professorNome: prof?.nome_completo || currentUser.name,
        tentativa,
        apiKey: userApiKey,
      }),
    });

    const data = await res.json().catch(() => {
      throw new Error('Não foi possível receber a resposta da IA. Tente novamente em instantes.');
    });
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Falha ao polir parecer com IA.');
    }

    const textoIa = typeof data.texto_ia === 'string' ? data.texto_ia.trim() : '';
    if (!textoIa) {
      throw new Error('A IA não retornou um parecer. Tente novamente; suas observações foram preservadas.');
    }
    setRelatoriosProfessores(prev =>
      prev.map(r => (r.id === relatorioId ? { ...r, rascunho_original: rascunho, texto_ia: textoIa, texto_final: textoIa } : r))
    );

    // Persistência direta e imediata do texto refinado no banco de dados Turso
    fetch('/api/turso/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'atualizar_relatorio_professor',
        payload: {
          relatorio_id: relatorioId,
          rascunho_original: rascunho,
          texto_ia: textoIa,
          texto_final: textoIa,
        },
      }),
    }).catch(err => console.error('[Turso Sync] Falha ao persistir refinamento por IA no banco:', err));

    return textoIa;
  };

  const enviarRelatorioProfessor = async (relatorioId: string, textoFinal: string) => {
    const rel = relatoriosProfessores.find(r => r.id === relatorioId);
    if (!rel) return;

    const sol = solicitacoesRelatorio.find(s => s.id === rel.solicitacao_id);
    const aluno = estudantes.find(e => e.id === sol?.aluno_id);
    const prof = professores.find(p => p.id === rel.professor_id);

    const agora = new Date().toISOString();

    setRelatoriosProfessores(prev =>
      prev.map(r => (r.id === relatorioId ? { ...r, texto_final: textoFinal, status: 'enviado', data_envio: agora } : r))
    );

    // Dispara alerta para todos os perfis Administradores / Direção
    const novaNotif: NotificacaoAdmin = {
      id: `notif-${Date.now()}`,
      relatorio_professor_id: relatorioId,
      solicitacao_id: rel.solicitacao_id,
      professor_id: rel.professor_id,
      professor_nome: prof?.nome_completo || currentUser.name,
      aluno_nome: aluno?.nome_completo || 'Estudante',
      lido: false,
      data_criacao: agora,
    };

    setNotificacoesAdmin(prev => [novaNotif, ...prev]);

    // Persistência direta e imediata no banco de dados Turso
    try {
      await fetch('/api/turso/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'enviar_relatorio_professor',
          payload: {
            relatorio_id: relatorioId,
            texto_final: textoFinal,
            data_envio: agora,
            notificacao: novaNotif,
          },
        }),
      });
    } catch (err) {
      console.error('[Turso Sync] Falha ao persistir envio de relatório no banco:', err);
    }
  };

  const updateRelatorioProfessor = (relatorioId: string, updates: Partial<RelatorioProfessor>) => {
    setRelatoriosProfessores(prev =>
      prev.map(r => (r.id === relatorioId ? { ...r, ...updates } : r))
    );

    // Persistência no banco de dados Turso
    fetch('/api/turso/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'atualizar_relatorio_professor',
        payload: {
          relatorio_id: relatorioId,
          rascunho_original: updates.rascunho_original,
          texto_ia: updates.texto_ia,
          texto_final: updates.texto_final,
          status: updates.status,
        },
      }),
    }).catch(err => console.error('[Turso Sync] Falha ao atualizar relatório no banco:', err));
  };

  const deleteRelatorioProfessor = (relatorioId: string) => {
    setRelatoriosProfessores(prev => prev.filter(r => r.id !== relatorioId));

    // Persistência no banco de dados Turso
    fetch('/api/turso/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'delete_relatorio_professor',
        payload: { relatorio_id: relatorioId },
      }),
    }).catch(err => console.error('[Turso Sync] Falha ao excluir parecer docente no banco:', err));
  };

  const marcarNotificacaoLida = (notificacaoId: string) => {
    setNotificacoesAdmin(prev =>
      prev.map(n => (n.id === notificacaoId ? { ...n, lido: true } : n))
    );

    fetch('/api/turso/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'marcar_notificacao_lida',
        payload: { notificacao_id: notificacaoId },
      }),
    }).catch(() => {});
  };

  const marcarTodasNotificacoesLidas = () => {
    setNotificacoesAdmin(prev => prev.map(n => ({ ...n, lido: true })));

    fetch('/api/turso/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'marcar_notificacao_lida',
        payload: { todas: true },
      }),
    }).catch(() => {});
  };

  const consolidarRelatorioComIA = async (solicitacaoId: string, observacoesSecretaria?: string): Promise<string> => {
    const sol = solicitacoesRelatorio.find(s => s.id === solicitacaoId);
    if (!sol) throw new Error('Solicitação não encontrada.');

    const aluno = estudantes.find(e => e.id === sol.aluno_id);
    const turma = turmas.find(t => t.id === aluno?.turma_id);

    const relsEnviados = relatoriosProfessores.filter(r => r.solicitacao_id === solicitacaoId && r.status === 'enviado');
    if (relsEnviados.length === 0) {
      throw new Error('Não há pareceres docentes enviados para consolidar.');
    }

    const pareceresPayload = relsEnviados.map(r => {
      const prof = professores.find(p => p.id === r.professor_id);
      return {
        professorNome: prof?.nome_completo || 'Docente',
        disciplinas: prof?.disciplinas || [],
        textoFinal: r.texto_final || r.rascunho_original,
      };
    });

    const res = await fetch('/api/ia/consolidar-relatorios', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        alunoNome: aluno?.nome_completo || 'Estudante',
        nome_estudante: aluno?.nome_completo || 'Estudante',
        genero: aluno?.genero || aluno?.sexo,
        sexo: aluno?.sexo || aluno?.genero,
        turmaNome: turma?.nome || '',
        turma_nome: turma?.nome || '',
        turno: turma?.turno || 'manhã',
        turma_turno: turma?.turno || 'manhã',
        pareceres: pareceresPayload,
        observacoesSecretaria,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Falha ao consolidar pareceres.');
    }

    const conteudoConsolidado = data.conteudo_consolidado;
    const agora = new Date().toISOString();

    const novoConsolidado: RelatorioConsolidado = {
      id: `rel-cons-${Date.now()}`,
      solicitacao_id: solicitacaoId,
      conteudo_final: conteudoConsolidado,
      data_geracao: agora,
      arquivo_docx_url: `/api/relatorios/docx?solicitacao_id=${solicitacaoId}`,
      created_at: agora,
    };

    setRelatoriosConsolidados(prev => {
      const filtrado = prev.filter(c => c.solicitacao_id !== solicitacaoId);
      return [novoConsolidado, ...filtrado];
    });

    setSolicitacoesRelatorio(prev => {
      const updated = prev.map(s => (s.id === solicitacaoId ? { ...s, status: 'concluido' as const } : s));
      try { localStorage.setItem('school_os_solicitacoes_relatorio', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });

    // Professores que não entregaram ficam como 'nao_elaborado'
    setRelatoriosProfessores(prev => {
      const updated = prev.map(r =>
        r.solicitacao_id === solicitacaoId && r.status !== 'enviado'
          ? { ...r, status: 'nao_elaborado' as const }
          : r
      );
      try { localStorage.setItem('school_os_relatorios_professores', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });

    // Persistência no banco de dados Turso
    fetch('/api/turso/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'salvar_relatorio_consolidado',
        payload: {
          consolidado: novoConsolidado,
          solicitacao_id: solicitacaoId,
        },
      }),
    }).catch(err => console.error('[Turso Sync] Falha ao persistir relatório consolidado no banco:', err));

    return conteudoConsolidado;
  };

  const salvarRelatorioConsolidado = (solicitacaoId: string, conteudoFinal: string, _observacoesSecretaria?: string) => {
    const agora = new Date().toISOString();

    setSolicitacoesRelatorio(prev => {
      const updated = prev.map(s => (s.id === solicitacaoId ? { ...s, status: 'concluido' as const } : s));
      try { localStorage.setItem('school_os_solicitacoes_relatorio', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });

    // Professores que não entregaram ficam como 'nao_elaborado'
    setRelatoriosProfessores(prev => {
      const updated = prev.map(r =>
        r.solicitacao_id === solicitacaoId && r.status !== 'enviado'
          ? { ...r, status: 'nao_elaborado' as const }
          : r
      );
      try { localStorage.setItem('school_os_relatorios_professores', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });

    const novoConsolidado: RelatorioConsolidado = {
      id: `rel-cons-${Date.now()}`,
      solicitacao_id: solicitacaoId,
      conteudo_final: conteudoFinal,
      data_geracao: agora,
      arquivo_docx_url: `/api/relatorios/docx?solicitacao_id=${solicitacaoId}`,
      created_at: agora,
    };

    setRelatoriosConsolidados(prev => {
      const existe = prev.find(c => c.solicitacao_id === solicitacaoId);
      let updated: RelatorioConsolidado[];
      if (existe) {
        updated = prev.map(c => (c.solicitacao_id === solicitacaoId ? { ...c, conteudo_final: conteudoFinal } : c));
      } else {
        updated = [novoConsolidado, ...prev];
      }
      try { localStorage.setItem('school_os_relatorios_consolidados', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });

    // Persistência direta no banco de dados Turso
    fetch('/api/turso/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'salvar_relatorio_consolidado',
        payload: {
          consolidado: novoConsolidado,
          solicitacao_id: solicitacaoId,
          conteudo_final: conteudoFinal,
          data_geracao: agora,
        },
      }),
    }).catch(err => console.error('[Turso Sync] Falha ao salvar relatório consolidado no banco:', err));
  };

  const concluirSolicitacaoRelatorio = async (solicitacaoId: string) => {
    setSolicitacoesRelatorio(prev => {
      const updated = prev.map(s => (s.id === solicitacaoId ? { ...s, status: 'concluido' as const } : s));
      try { localStorage.setItem('school_os_solicitacoes_relatorio', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });

    setRelatoriosProfessores(prev => {
      const updated = prev.map(r =>
        r.solicitacao_id === solicitacaoId && r.status !== 'enviado'
          ? { ...r, status: 'nao_elaborado' as const }
          : r
      );
      try { localStorage.setItem('school_os_relatorios_professores', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });

    try {
      await fetch('/api/turso/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'concluir_solicitacao_relatorio',
          payload: { solicitacao_id: solicitacaoId },
        }),
      });
    } catch (err) {
      console.error('[Turso Sync] Falha ao concluir solicitação no banco:', err);
    }
  };

  const updateSolicitacaoRelatorio = (solicitacaoId: string, updates: Partial<SolicitacaoRelatorio>) => {
    setSolicitacoesRelatorio(prev => {
      const updated = prev.map(s => (s.id === solicitacaoId ? { ...s, ...updates } : s));
      try { localStorage.setItem('school_os_solicitacoes_relatorio', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });

    if (updates.status === 'concluido') {
      setRelatoriosProfessores(prev => {
        const updated = prev.map(r =>
          r.solicitacao_id === solicitacaoId && r.status !== 'enviado'
            ? { ...r, status: 'nao_elaborado' as const }
            : r
        );
        try { localStorage.setItem('school_os_relatorios_professores', JSON.stringify(updated)); } catch (e) {}
        return updated;
      });

      fetch('/api/turso/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'concluir_solicitacao_relatorio',
          payload: { solicitacao_id: solicitacaoId },
        }),
      }).catch(err => console.error('[Turso Sync] Falha ao concluir solicitação no banco:', err));
    }
  };

  const excluirSolicitacaoRelatorio = async (solicitacaoId: string) => {
    setSolicitacoesRelatorio(prev => {
      const updated = prev.filter(s => s.id !== solicitacaoId);
      try { localStorage.setItem('school_os_solicitacoes_relatorio', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });
    setRelatoriosProfessores(prev => {
      const updated = prev.filter(r => r.solicitacao_id !== solicitacaoId);
      try { localStorage.setItem('school_os_relatorios_professores', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });
    setRelatoriosConsolidados(prev => {
      const updated = prev.filter(c => c.solicitacao_id !== solicitacaoId);
      try { localStorage.setItem('school_os_relatorios_consolidados', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });
    setNotificacoesAdmin(prev => {
      const updated = prev.filter(n => n.solicitacao_id !== solicitacaoId);
      try { localStorage.setItem('school_os_notificacoes_admin', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });

    try {
      await fetch('/api/turso/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete_solicitacao',
          payload: { solicitacao_id: solicitacaoId },
        }),
      });
    } catch (e) {
      console.warn('Erro ao sincronizar exclusão com o Turso:', e);
    }
  };

  // 6. Observações Contínuas do Estudante & Auditoria
  const addObservacaoAluno = async (
    arg1: any,
    arg2?: any,
    arg3?: any,
    arg4?: any,
    arg5?: any,
    arg6?: any
  ): Promise<ObservacaoAluno> => {
    let estudanteId = '';
    let categoria: TipoObservacaoAluno = 'pedagogico';
    let textoCompleto = '';
    let autorId = currentUser?.id || 'user-admin';
    let autorNome = currentUser?.name || 'Equipe Escolar';
    let autorCargo = role === 'admin' ? 'Administração Escolar' : role === 'direcao' ? 'Direção Escolar' : 'Professor';

    if (typeof arg1 === 'object' && arg1 !== null) {
      estudanteId = arg1.estudante_id || arg1.aluno_id || '';
      categoria = (arg1.categoria || arg1.tipo || 'pedagogico') as TipoObservacaoAluno;
      textoCompleto = arg1.texto_completo || arg1.texto || arg1.conteudo || '';
      if (arg1.usuario_id || arg1.autor_id) autorId = arg1.usuario_id || arg1.autor_id;
      if (arg1.usuario_nome || arg1.autor_nome) autorNome = arg1.usuario_nome || arg1.autor_nome;
      if (arg1.autor_cargo) autorCargo = arg1.autor_cargo;
    } else if (typeof arg5 === 'string') {
      // Chamada: (alunoId, autorId, autorNome, autorRole, texto, categoria)
      estudanteId = String(arg1);
      autorId = String(arg2 || autorId);
      autorNome = String(arg3 || autorNome);
      autorCargo = String(arg4 || autorCargo);
      textoCompleto = String(arg5 || '');
      categoria = (arg6 || 'pedagogico') as TipoObservacaoAluno;
    } else {
      // Chamada padrão: (alunoId, tipo, texto)
      estudanteId = String(arg1);
      categoria = (arg2 || 'pedagogico') as TipoObservacaoAluno;
      textoCompleto = String(arg3 || '');
    }

    const agora = new Date().toISOString();
    const dataReg = new Date().toLocaleDateString('pt-BR') + ' ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const novaObs: ObservacaoAluno = {
      id: `obs-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      estudante_id: estudanteId,
      aluno_id: estudanteId,
      usuario_id: autorId,
      autor_id: autorId,
      autor_nome: autorNome,
      autor_cargo: autorCargo,
      categoria,
      tipo: categoria,
      texto_completo: textoCompleto,
      texto: textoCompleto,
      created_at: agora,
      data_registro: dataReg,
      deleted_at: null,
      is_deleted: 0,
      ativo: 1,
    };

    try {
      const res = await fetch('/api/observacoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: novaObs.id,
          estudante_id: estudanteId,
          usuario_id: autorId,
          usuario_nome: autorNome,
          autor_nome: autorNome,
          autor_cargo: autorCargo,
          categoria,
          texto: textoCompleto,
          texto_completo: textoCompleto,
          created_at: agora,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        console.error("Erro ao salvar observação:", data.error || data.details);
        throw new Error(data.error || 'Falha ao gravar observação no banco de dados.');
      }

      const obsConfirmada = data.observacao || novaObs;
      setObservacoesAluno(prev => [obsConfirmada, ...prev.filter(o => o.id !== obsConfirmada.id)]);

      const auditCriacao: ObservacaoAuditoria = {
        id: `aud-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        observacao_id: obsConfirmada.id,
        estudante_id: estudanteId,
        evento: 'CREATE',
        texto_novo: textoCompleto,
        categoria,
        usuario_id: autorId,
        usuario_nome: autorNome,
        created_at: agora,
      };
      setObservacoesAuditoria(prev => [auditCriacao, ...prev]);

      return obsConfirmada;
    } catch (err: any) {
      console.error("Erro ao salvar observação:", err);
      // Tentativa de persistência via endpoint sync como redundância
      try {
        await fetch('/api/turso/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save_observacao', payload: novaObs }),
        });
        setObservacoesAluno(prev => [novaObs, ...prev.filter(o => o.id !== novaObs.id)]);
        return novaObs;
      } catch (fallbackErr) {
        console.error('Falha no fallback de persistência de observação:', fallbackErr);
        throw new Error(err.message || 'Erro ao persistir observação pedagógica.');
      }
    }
  };

  const updateObservacaoAluno = async (obsId: string, novoTexto: string): Promise<void> => {
    const registroAnterior = observacoesAluno.find(o => o.id === obsId);
    if (!registroAnterior) return;

    // Regra de Edição: Apenas o usuário autor da observação pode editá-la!
    const autorId = registroAnterior.usuario_id || registroAnterior.autor_id;
    if (autorId !== currentUser.id && role !== 'admin') {
      throw new Error('Apenas o usuário autor da observação possui permissão para editá-la.');
    }

    const agora = new Date().toISOString();

    try {
      const res = await fetch('/api/observacoes', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: obsId,
          observacao_id: obsId,
          texto: novoTexto,
          texto_completo: novoTexto,
          usuario_id: currentUser.id,
          usuario_nome: currentUser.name,
          estudante_id: registroAnterior.estudante_id || registroAnterior.aluno_id,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        console.error("Erro ao atualizar observação:", data.error);
        throw new Error(data.error || 'Falha ao atualizar observação.');
      }
    } catch (apiErr) {
      console.warn('Tentando fallback via /api/turso/sync para update:', apiErr);
      await fetch('/api/turso/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_observacao',
          payload: {
            observacao_id: obsId,
            novo_texto: novoTexto,
            usuario_id: currentUser.id,
            usuario_nome: currentUser.name,
            registro_anterior: registroAnterior,
          },
        }),
      });
    }

    setObservacoesAluno(prev =>
      prev.map(o => {
        if (o.id === obsId) {
          return {
            ...o,
            texto_completo: novoTexto,
            texto: novoTexto,
          };
        }
        return o;
      })
    );

    const auditAlteracao: ObservacaoAuditoria = {
      id: `aud-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      observacao_id: obsId,
      estudante_id: registroAnterior.estudante_id || registroAnterior.aluno_id,
      evento: 'UPDATE',
      texto_anterior: registroAnterior.texto_completo || registroAnterior.texto,
      texto_novo: novoTexto,
      categoria: registroAnterior.categoria || registroAnterior.tipo,
      registro_anterior: registroAnterior,
      usuario_id: currentUser.id,
      usuario_nome: currentUser.name,
      created_at: agora,
    };

    setObservacoesAuditoria(prev => [auditAlteracao, ...prev]);
  };

  const deleteObservacaoAluno = async (obsId: string): Promise<void> => {
    const registroCompleto = observacoesAluno.find(o => o.id === obsId);
    if (!registroCompleto) return;

    const agora = new Date().toISOString();
    const estudanteId = registroCompleto.estudante_id || registroCompleto.aluno_id;
    const conteudoTexto = registroCompleto.texto_completo || registroCompleto.texto || '';
    const categoria = registroCompleto.categoria || registroCompleto.tipo || 'geral';

    // 1. Remove da listagem ativa com estado otimista e persiste no localStorage
    setObservacoesAluno(prev => {
      const filtradas = prev.filter(o => o.id !== obsId);
      try {
        localStorage.setItem('school_os_observacoes_aluno', JSON.stringify(filtradas));
      } catch {}
      return filtradas;
    });

    // 2. Preserva na auditoria local imediatamente com todos os campos necessários
    const tempAuditId = `aud-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const auditDelete: ObservacaoAuditoria = {
      id: tempAuditId,
      observacao_id: obsId,
      estudante_id: estudanteId,
      evento: 'DELETE',
      acao: 'EXCLUSAO',
      conteudo_observacao: conteudoTexto,
      texto_anterior: conteudoTexto,
      categoria: categoria,
      registro_anterior: registroCompleto,
      usuario_id: currentUser.id,
      usuario_nome: currentUser.name,
      excluido_por_usuario_id: currentUser.id,
      excluido_por_usuario_nome: currentUser.name,
      data_exclusao: agora,
      created_at: agora,
    };
    setObservacoesAuditoria(prev => {
      const novas = [auditDelete, ...prev];
      try {
        localStorage.setItem('school_os_observacoes_auditoria', JSON.stringify(novas));
      } catch {}
      return novas;
    });

    try {
      const res = await fetch(`/api/observacoes?id=${encodeURIComponent(obsId)}`, {
        method: 'DELETE',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id,
          'x-user-name': currentUser.name,
          'x-user-role': currentUser.role,
        },
        body: JSON.stringify({
          id: obsId,
          observacao_id: obsId,
          estudante_id: estudanteId,
          registro_completo: registroCompleto,
          usuario_id: currentUser.id,
          usuario_nome: currentUser.name,
          excluido_por_usuario_id: currentUser.id,
          excluido_por_usuario_nome: currentUser.name,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        console.warn("Aviso na exclusão direta, acionando fallback de sincronização:", data.error);
        // Tenta fallback via rota de sync
        const syncRes = await fetch('/api/turso/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'delete_observacao',
            payload: {
              observacao_id: obsId,
              estudante_id: estudanteId,
              usuario_id: currentUser.id,
              usuario_nome: currentUser.name,
              registro_completo: registroCompleto,
            },
          }),
        });

        if (!syncRes.ok) {
          console.error('Falha no fallback de sincronização da exclusão');
        }
      } else {
        const data = await res.json().catch(() => ({}));
        if (data.auditRecord) {
          // Atualiza a auditoria com o registro real persistido no Turso
          setObservacoesAuditoria(prev => {
            const atualizadas = [
              data.auditRecord,
              ...prev.filter(a => a.id !== tempAuditId && a.observacao_id !== obsId),
            ];
            try {
              localStorage.setItem('school_os_observacoes_auditoria', JSON.stringify(atualizadas));
            } catch {}
            return atualizadas;
          });
        }
      }

      // Atualiza também os logs globais de atividade se aplicável
      try {
        await refreshActivityLogs();
      } catch {}
    } catch (apiErr: any) {
      console.warn('Erro ao processar exclusão atômica:', apiErr);
      try {
        await fetch('/api/turso/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'delete_observacao',
            payload: {
              observacao_id: obsId,
              estudante_id: estudanteId,
              usuario_id: currentUser.id,
              usuario_nome: currentUser.name,
              registro_completo: registroCompleto,
            },
          }),
        });
      } catch (syncErr) {
        console.error('Erro no fallback de sincronização da exclusão:', syncErr);
      }
    }
  };

  // 7. Repositório Google Drive
  const addDocumentoEstudanteDrive = (doc: DocumentoEstudanteDrive) => {
    const docCompleto: DocumentoEstudanteDrive = {
      ...doc,
      id: doc.id || `doc-drive-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      data_upload: doc.data_upload || new Date().toISOString(),
    };
    setDocumentosEstudanteDrive(prev => [docCompleto, ...prev]);
  };

  const deleteDocumentoEstudanteDrive = async (
    id: string,
    fileId?: string,
    nomeArquivo?: string,
    estudanteId?: string
  ): Promise<void> => {
    // Busca o documento completo no estado se disponível
    const doc = documentosEstudanteDrive.find(d => d.id === id || (fileId && d.drive_file_id === fileId));
    const resolvedFileId = fileId || doc?.drive_file_id || (id.startsWith('doc-') ? undefined : id);
    const resolvedNomeArquivo = nomeArquivo || doc?.nome_arquivo || '';
    const resolvedEstudanteId = estudanteId || doc?.aluno_id || '';

    // 1. Remove da listagem local imediatamente (otimista)
    setDocumentosEstudanteDrive(prev => {
      const filtrados = prev.filter(d =>
        d.id !== id &&
        (!resolvedFileId || d.drive_file_id !== resolvedFileId) &&
        (!resolvedNomeArquivo || d.nome_arquivo?.toLowerCase().trim() !== resolvedNomeArquivo.toLowerCase().trim())
      );
      try {
        localStorage.setItem('school_os_documentos_drive', JSON.stringify(filtrados));
      } catch {}
      return filtrados;
    });

    // Se o arquivo for foto de perfil do estudante, limpa foto_url no cadastro do estudante
    const isFoto =
      resolvedNomeArquivo.toLowerCase().includes('foto_perfil_3x4') ||
      resolvedNomeArquivo.toLowerCase().startsWith('[foto') ||
      resolvedNomeArquivo.toLowerCase().includes('foto_3x4') ||
      (doc?.tipo === 'outro' && resolvedNomeArquivo.toLowerCase().includes('foto'));

    // Atualiza o estudante na memória e localStorage para remover também de estudante.documentos
    if (resolvedEstudanteId) {
      setEstudantes(prev => {
        const atualizados = prev.map(est => {
          if (est.id === resolvedEstudanteId) {
            const docsFiltrados = (est.documentos || []).filter(
              d =>
                d.id !== id &&
                (!resolvedFileId || d.drive_file_id !== resolvedFileId) &&
                (!resolvedNomeArquivo || d.nome_arquivo?.toLowerCase().trim() !== resolvedNomeArquivo.toLowerCase().trim())
            );
            const atualizado: any = { ...est, documentos: docsFiltrados };
            if (isFoto) {
              atualizado.foto_url = undefined;
            }
            return atualizado;
          }
          return est;
        });
        return atualizados;
      });
    }

    // 2. Chama a API de exclusão física no Google Drive com auditoria e limpeza no banco local
    try {
      const res = await fetch('/api/upload-drive', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id,
          'x-user-name': currentUser.name,
          'x-user-role': currentUser.role,
        },
        body: JSON.stringify({
          id,
          docId: id,
          fileId: resolvedFileId,
          drive_file_id: resolvedFileId,
          nomeArquivo: resolvedNomeArquivo,
          estudanteId: resolvedEstudanteId,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `Erro ao excluir arquivo no servidor (${res.status})`);
      }

      try {
        await refreshActivityLogs();
      } catch {}
    } catch (err: any) {
      console.warn('Aviso ao sincronizar exclusão do Google Drive com o servidor:', err);
      throw err;
    }
  };

  // 8. Gestão de Atestados dos Professores
  const addAtestadoProfessor = (atestado: Omit<AtestadoProfessor, 'id' | 'data_upload' | 'permite_exclusao'>) => {
    const novoAtestado: AtestadoProfessor = {
      ...atestado,
      id: `atest-${Date.now()}`,
      data_upload: new Date().toISOString().split('T')[0],
      permite_exclusao: true,
    };

    setAtestadosProfessor(prev => [novoAtestado, ...prev]);

    // Registra automaticamente falta e reposição devida com a regra dos 30 dias
    const dataLimite = new Date(new Date(atestado.data_inicio).getTime() + 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split('T')[0];

    const novaReposicao: ReposicaoAula = {
      id: `rep-${Date.now()}`,
      professor_id: atestado.professor_id,
      data_falta: atestado.data_inicio,
      qtd_aulas_faltantes: atestado.dias_afastamento * 2,
      data_limite_reposicao: dataLimite,
      status: 'Pendente',
      created_at: new Date().toISOString(),
    };

    setReposicoesAulas(prev => [novaReposicao, ...prev]);
  };

  const deleteAtestadoProfessor = async (id: string) => {
    const atest = atestadosProfessor.find(a => a.id === id);
    setAtestadosProfessor(prev => prev.filter(a => a.id !== id));

    try {
      await fetch(
        `/api/upload-drive?fileId=${encodeURIComponent(atest?.drive_file_id || '')}&docId=${encodeURIComponent(id)}&professorId=${encodeURIComponent(atest?.professor_id || '')}&nomeArquivo=${encodeURIComponent(atest?.nome_arquivo || '')}`,
        { method: 'DELETE' }
      );
      try {
        await refreshActivityLogs();
      } catch {}
    } catch (e) {
      console.warn('Aviso ao excluir atestado médico do Google Drive:', e);
    }
  };

  const aprovarAtestadoProfessor = (id: string, aprovar?: boolean) => {
    setAtestadosProfessor(prev =>
      prev.map(a => (a.id === id ? { ...a, status: aprovar !== false ? 'Aprovado' : 'Pendente' } : a))
    );
  };

  // 8.1 Débito & Reposição de Aulas (Regra dos 30 Dias)
  const registrarReposicaoAula = (reposicaoId: string, dados: { data_execucao: string; horario: string; conteudo: string }) => {
    setReposicoesAulas(prev =>
      prev.map(r => {
        if (r.id === reposicaoId) {
          return {
            ...r,
            data_execucao_reposicao: dados.data_execucao,
            horario_reposicao: dados.horario,
            conteudo_lecionado: dados.conteudo,
          };
        }
        return r;
      })
    );
  };

  const homologarReposicaoAula = (reposicaoId: string, homologarOuStatus?: boolean | string) => {
    setReposicoesAulas(prev =>
      prev.map(r => {
        if (r.id === reposicaoId) {
          if (typeof homologarOuStatus === 'boolean') {
            return {
              ...r,
              status: homologarOuStatus ? 'Reposta' : 'Pendente',
              homologado_por_admin: homologarOuStatus,
            };
          }
          if (typeof homologarOuStatus === 'string') {
            return {
              ...r,
              status: homologarOuStatus as StatusReposicaoAula,
              homologado_por_admin: homologarOuStatus === 'Reposta' || homologarOuStatus === 'reposta',
            };
          }
          return { ...r, status: 'Reposta', homologado_por_admin: true };
        }
        return r;
      })
    );
  };

  const deleteReposicaoAula = (id: string) => {
    setReposicoesAulas(prev => prev.filter(r => r.id !== id));
  };

  const addFaltaComReposicao = (dados: {
    professorId: string;
    professorNome: string;
    dataFalta: string;
    aulasFaltadas: number;
    justificativa: string;
    turmaId?: string;
  }) => {
    const novaFalta: FaltaProfessor = {
      id: `falta-${Date.now()}`,
      professor_id: dados.professorId,
      professor_nome: dados.professorNome,
      data_falta: dados.dataFalta,
      aulas_faltadas: dados.aulasFaltadas,
      justificativa: dados.justificativa,
      created_at: new Date().toISOString(),
    };

    setFaltasProfessores(prev => [novaFalta, ...prev]);

    const dataLimite = new Date(new Date(dados.dataFalta).getTime() + 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split('T')[0];

    const novaReposicao: ReposicaoAula = {
      id: `rep-${Date.now()}`,
      professor_id: dados.professorId,
      data_falta: dados.dataFalta,
      qtd_aulas_faltantes: dados.aulasFaltadas,
      data_limite_reposicao: dataLimite,
      turma_id: dados.turmaId,
      status: 'Pendente',
      created_at: new Date().toISOString(),
    };

    setReposicoesAulas(prev => [novaReposicao, ...prev]);
  };

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        role,
        setRole,
        escolaConfig,
        updateEscolaConfig,
        sidebarCollapsed,
        toggleSidebarCollapsed,
        setSidebarCollapsed,
        users,
        currentUser,
        setCurrentUser,
        authenticatedUser,
        setAuthenticatedUser,
        isAdminSession,
        simulatedProfessor,
        isSimulating,
        startSimulation,
        stopSimulation,
        isAuthenticated,
        isInitialized,
        carregandoDadosBanco,
        recarregarDadosBanco,
        logout,
        addUser,
        updateUser,
        resetUserPassword,
        changePassword,
        deleteUser,
        turmas,
        estudantes,
        professores,
        faltasProfessores,
        eventos,
        activityLogs,
        solicitacoesRelatorio,
        relatoriosProfessores,
        relatoriosConsolidados,
        notificacoesAdmin,
        addSolicitacaoRelatorio,
        updateSolicitacaoRelatorio,
        concluirSolicitacaoRelatorio,
        salvarRascunhoProfessor,
        limparRascunhoProfessor,
        updateRelatorioProfessor,
        deleteRelatorioProfessor,
        polirRelatorioComIA,
        enviarRelatorioProfessor,
        marcarNotificacaoLida,
        marcarNotificacaoComoLida: marcarNotificacaoLida,
        marcarTodasNotificacoesLidas,
        consolidarRelatorioComIA,
        salvarRelatorioConsolidado,
        excluirSolicitacaoRelatorio,
        observacoesAluno,
        observacoesAuditoria,
        addObservacaoAluno,
        updateObservacaoAluno,
        deleteObservacaoAluno,
        documentosEstudanteDrive,
        addDocumentoEstudanteDrive,
        deleteDocumentoEstudanteDrive,
        atestadosProfessor,
        addAtestadoProfessor,
        deleteAtestadoProfessor,
        aprovarAtestadoProfessor,
        reposicoesAulas,
        registrarReposicaoAula,
        homologarReposicaoAula,
        deleteReposicaoAula,
        addFaltaComReposicao,
        addEstudante,
        updateEstudante,
        deleteEstudante,
        addDocumentoToEstudante,
        refreshEstudantes,
        addTurma,
        updateTurma,
        toggleStatusTurma,
        migrarEstudantes,
        refreshTurmas,
        carregandoTurmas,
        addActivityLog,
        refreshActivityLogs,
        addProfessor,
        updateProfessor,
        deleteProfessor,
        refreshProfessores,
        toggleProfessorApoio,
        toggleProfessorAdministrativo,
        addFaltaProfessor,
        updateFaltaProfessor,
        deleteFaltaProfessor,
        deleteAtestadoFalta,
        toggleHomologarFalta,
        pagarTodasAulasAusencia,
        pagarParcialAusencia,
        abonarAulasAusencia,
        addEvento,
        updateEvento,
        deleteEvento,
        refreshEventos,
        categoriasEvento,
        addCategoriaEvento,
        updateCategoriaEvento,
        deleteCategoriaEvento,
        sincronizarFuncionariosCalendario,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp deve ser usado dentro de um AppProvider');
  }
  return context;
}
