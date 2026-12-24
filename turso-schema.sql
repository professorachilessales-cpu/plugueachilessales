-- ==========================================================
-- PLUGUE - PLATAFORMA UNIFICADA DE GESTÃO EDUCACIONAL
-- ESQUEMA COMPATÍVEL COM BANCO DE DADOS TURSO (SQLite / LibSQL)
-- Database: libsql://plugueachiles-achilessales.aws-us-west-2.turso.io
-- ==========================================================

-- 1. TABELA DE CONFIGURAÇÕES DA ESCOLA (WHITE-LABEL)
CREATE TABLE IF NOT EXISTS config_escola (
    id TEXT PRIMARY KEY,
    nome_escola TEXT NOT NULL DEFAULT 'Colégio Integrado PLUGUE',
    codigo_inep TEXT DEFAULT '35019827',
    cnpj TEXT DEFAULT '12.345.678/0001-90',
    endereco TEXT DEFAULT 'Av. Central do Saber, 1500 - Bairro Universitário',
    telefone TEXT DEFAULT '(11) 4002-8922',
    email TEXT DEFAULT 'contato@plugue.edu.br',
    logo_url TEXT DEFAULT '',
    logo_drive_id TEXT DEFAULT '',
    cor_primaria TEXT DEFAULT '#1E40AF',
    cor_secundaria TEXT DEFAULT '#EAB308',
    ano_letivo_ativo INTEGER DEFAULT 2026,
    modelos_whatsapp TEXT DEFAULT '{}',
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 2. TABELA DE USUÁRIOS E CREDENCIAIS (RBAC & PRIMEIRO ACESSO)
-- Postgres equivalente:
-- CREATE TYPE user_role AS ENUM ('ADMIN', 'PROFESSOR');
-- CREATE TABLE users (
--     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
--     name VARCHAR(255) NOT NULL,
--     email VARCHAR(255) UNIQUE,
--     cpf VARCHAR(11) UNIQUE NOT NULL,
--     password_hash VARCHAR(255) NOT NULL,
--     role user_role NOT NULL DEFAULT 'PROFESSOR',
--     must_change_password BOOLEAN DEFAULT TRUE,
--     allowed_modules JSONB DEFAULT '["PROFILE"]'::jsonb,
--     is_active BOOLEAN DEFAULT TRUE,
--     created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
-- );

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE,
    cpf TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'professor' CHECK (role IN ('admin', 'professor')),
    must_change_password INTEGER DEFAULT 1,
    allowed_modules TEXT DEFAULT '["PROFILE"]', -- JSON Array string
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 2.1 TABELA DE PERFIS DE USUÁRIO (LEGADO / COMPATIBILIDADE)
CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL CHECK (role IN ('admin', 'professor')),
    avatar_url TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 3. TABELA DE PROFESSORES E FUNCIONÁRIOS (FICHA FUNCIONAL / QUADRO DE PESSOAL)
CREATE TABLE IF NOT EXISTS professores (
    id TEXT PRIMARY KEY,
    profile_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    nome_completo TEXT NOT NULL,
    matricula TEXT NOT NULL UNIQUE,
    tipo_profissional TEXT NOT NULL DEFAULT 'docente' CHECK (tipo_profissional IN ('docente', 'funcionario')),
    funcao_escola TEXT CHECK (funcao_escola IN ('Porteiro', 'Serviços Gerais', 'Administrativo', 'Readaptado', 'Merendeira', 'Ajudantes', 'Outros') OR funcao_escola IS NULL),
    formacao TEXT,
    disciplinas TEXT DEFAULT '[]', -- JSON Array string
    telefone TEXT,
    email TEXT NOT NULL,
    eh_apoio INTEGER DEFAULT 0, -- 0 = falso, 1 = verdadeiro
    eh_administrativo INTEGER DEFAULT 0, -- 0 = falso, 1 = verdadeiro (professor com atribuição administrativa)
    ativo INTEGER DEFAULT 1,
    turmas_atribuidas_ids TEXT DEFAULT '[]', -- JSON Array string
    cpf TEXT,
    rg TEXT,
    rg_data_expedicao TEXT,
    data_nascimento TEXT,
    genero TEXT,
    vinculo_empregaticio TEXT,
    graduacao_instituicao TEXT,
    titulacao TEXT,
    pos_graduacao_instituicao TEXT,
    graduacao_inicio TEXT,
    graduacao_fim TEXT,
    pos_graduacao_inicio TEXT,
    pos_graduacao_fim TEXT,
    filiacao_1 TEXT,
    filiacao_2 TEXT,
    nome_mae TEXT,
    nome_pai TEXT,
    cep TEXT,
    logradouro TEXT,
    numero TEXT,
    complemento TEXT,
    bairro TEXT,
    cidade TEXT,
    uf TEXT,
    endereco_completo TEXT,
    celular_whatsapp TEXT,
    telefone_emergencia TEXT,
    telefone_emergencia2 TEXT,
    contato_emergencia_nome TEXT,
    contato_emergencia_parentesco TEXT,
    observacoes TEXT,
    nome TEXT,
    senha_hash TEXT,
    funcao_tipo TEXT DEFAULT 'PROFESSOR' CHECK(funcao_tipo IN ('PROFESSOR', 'ADMINISTRATIVO', 'GERAL')),
    is_admin INTEGER DEFAULT 0,
    precisa_trocar_senha INTEGER DEFAULT 1,
    ultimo_login TEXT,
    deleted_at TEXT DEFAULT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_professores_cpf_limpo 
    ON professores (REPLACE(REPLACE(REPLACE(cpf, '.', ''), '-', ''), ' ', ''))
    WHERE cpf IS NOT NULL AND cpf != '';

-- 4. TABELA DE TURMAS E GRADE HORÁRIA
CREATE TABLE IF NOT EXISTS turmas (
    id TEXT PRIMARY KEY,
    nome TEXT NOT NULL,
    grupo TEXT DEFAULT '1º anos',
    turno TEXT NOT NULL CHECK (turno IN ('manha', 'manhã', 'tarde', 'noite')),
    capacidade INTEGER NOT NULL DEFAULT 35,
    ano_letivo INTEGER NOT NULL DEFAULT 2026,
    professor_regente_id TEXT REFERENCES professores(id) ON DELETE SET NULL,
    professor_regente_nome TEXT,
    professores_ids TEXT DEFAULT '[]', -- JSON Array string
    equipe_apoio_ids TEXT DEFAULT '[]', -- JSON Array string
    sala TEXT,
    ativa INTEGER DEFAULT 1, -- 1 = Ativa, 0 = Inativa (Trancada)
    grade_horaria TEXT DEFAULT '[]', -- JSON Array string
    deleted_at TEXT DEFAULT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 4.1 TABELA DE ASSOCIAÇÃO RELACIONAL ESTRITA (TURMA-PROFESSORES)
CREATE TABLE IF NOT EXISTS turma_professores (
    id TEXT PRIMARY KEY,
    turma_id TEXT NOT NULL REFERENCES turmas(id) ON DELETE CASCADE,
    professor_id TEXT NOT NULL REFERENCES professores(id) ON DELETE CASCADE,
    disciplina TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(turma_id, professor_id, disciplina)
);

CREATE INDEX IF NOT EXISTS idx_turma_prof_turma ON turma_professores(turma_id);
CREATE INDEX IF NOT EXISTS idx_turma_prof_prof ON turma_professores(professor_id);

-- 5. TABELA DE ESTUDANTES
CREATE TABLE IF NOT EXISTS estudantes (
    id TEXT PRIMARY KEY,
    -- NOTA: ON DELETE RESTRICT previne a perda acidental de vínculos de estudantes
    turma_id TEXT REFERENCES turmas(id) ON DELETE RESTRICT,
    turma_nome TEXT,
    nome_completo TEXT NOT NULL,
    data_nascimento TEXT NOT NULL,
    cpf TEXT,
    rg_numero TEXT,
    rg_data_expedicao TEXT,
    certidao_nascimento TEXT,
    naturalidade_cidade TEXT,
    nacionalidade TEXT DEFAULT 'Brasileira',
    numero_sus TEXT,
    numero_bolsa_familia TEXT,
    percentual_cota TEXT DEFAULT '0%',
    filiacao_materna TEXT,
    filiacao_paterna TEXT,
    telefone_responsavel TEXT,
    telefone_2 TEXT,
    telefone_3 TEXT,
    telefone_4 TEXT,
    email TEXT,
    nome_responsavel TEXT,
    cpf_responsavel TEXT,
    parentesco_responsavel TEXT DEFAULT 'Mãe',
    endereco TEXT,
    endereco_logradouro TEXT,
    endereco_numero TEXT,
    endereco_bairro TEXT,
    possui_laudo INTEGER DEFAULT 0,
    laudo_descricao TEXT,
    aee INTEGER DEFAULT 0,
    apoio_id TEXT,
    apoio_nome TEXT,
    foto_url TEXT,
    status_matricula TEXT DEFAULT 'Ativo' CHECK (status_matricula IN ('Ativo', 'Transferido', 'Trancado', 'Evadido', 'Inativo', 'CONCLUINTE')),
    tipo_movimentacao TEXT DEFAULT 'Entrada Externa' CHECK (tipo_movimentacao IN ('Entrada Interna', 'Entrada Externa', 'Saída Interna', 'Saída Externa')),
    tipo_historico_escolar TEXT DEFAULT 'Definitivo',
    observacoes TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 6. TABELA DE DOCUMENTOS DOS ESTUDANTES (GOOGLE DRIVE INTEGRATION)
CREATE TABLE IF NOT EXISTS documentos_estudantes (
    id TEXT PRIMARY KEY,
    estudante_id TEXT NOT NULL REFERENCES estudantes(id) ON DELETE CASCADE,
    tipo_documento TEXT NOT NULL CHECK (tipo_documento IN ('rg', 'comprovante_residencia', 'laudo_medico', 'certidao_nascimento', 'outro')),
    nome_arquivo TEXT NOT NULL,
    drive_file_id TEXT,
    drive_view_link TEXT,
    tamanho_bytes INTEGER,
    mime_type TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 7. TABELA DE FALTAS DE PROFESSORES / AUSÊNCIAS DOCENTES
CREATE TABLE IF NOT EXISTS faltas_professores (
    id TEXT PRIMARY KEY,
    professor_id TEXT NOT NULL REFERENCES professores(id) ON DELETE CASCADE,
    professor_nome TEXT,
    tipo_registro TEXT NOT NULL DEFAULT 'DATA_UNICA' CHECK (tipo_registro IN ('DATA_UNICA', 'PERIODO')),
    data_inicio TEXT NOT NULL,
    data_fim TEXT NOT NULL,
    data_falta TEXT NOT NULL,
    aulas_calculadas_sistema INTEGER DEFAULT 0,
    aulas_totais_devidas INTEGER NOT NULL DEFAULT 1,
    aulas_faltadas INTEGER NOT NULL DEFAULT 1,
    aulas_pagas INTEGER DEFAULT 0,
    aulas_abonadas INTEGER DEFAULT 0,
    status_reposicao TEXT DEFAULT 'A pagar' CHECK (status_reposicao IN ('A pagar', 'Pago Parcialmente', 'Totalmente Pago', 'Abonadas')),
    motivo TEXT,
    justificativa TEXT,
    atestado_drive_url TEXT,
    atestado_drive_link TEXT,
    drive_file_id TEXT,
    atestado_drive_id TEXT,
    observacao TEXT,
    usuario_registro_id TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Tabela correspondente ausencias_docentes
CREATE TABLE IF NOT EXISTS ausencias_docentes (
    id TEXT PRIMARY KEY,
    professor_id TEXT NOT NULL REFERENCES professores(id) ON DELETE CASCADE,
    tipo_registro TEXT NOT NULL CHECK (tipo_registro IN ('DATA_UNICA', 'PERIODO')),
    data_inicio TEXT NOT NULL,
    data_fim TEXT NOT NULL,
    aulas_calculadas_sistema INTEGER DEFAULT 0,
    aulas_totais_devidas INTEGER NOT NULL,
    aulas_pagas INTEGER DEFAULT 0,
    aulas_abonadas INTEGER DEFAULT 0,
    status_reposicao TEXT DEFAULT 'A pagar' CHECK (status_reposicao IN ('A pagar', 'Pago Parcialmente', 'Totalmente Pago', 'Abonadas')),
    motivo TEXT,
    atestado_drive_url TEXT,
    drive_file_id TEXT,
    observacao TEXT,
    usuario_registro_id TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 7.1 TABELA DE HISTÓRICO DE QUITAÇÕES E ABONOS DE REPOSIÇÕES
CREATE TABLE IF NOT EXISTS historico_reposicoes_pagamentos (
    id TEXT PRIMARY KEY,
    ausencia_id TEXT NOT NULL REFERENCES ausencias_docentes(id) ON DELETE CASCADE,
    aulas_abatidas INTEGER NOT NULL DEFAULT 1,
    tipo_baixa TEXT NOT NULL CHECK (tipo_baixa IN ('PAGAMENTO', 'ABONO')),
    data_reposicao TEXT,
    observacao TEXT,
    data_registro TEXT DEFAULT CURRENT_TIMESTAMP,
    usuario_id TEXT,
    usuario_nome TEXT
);

CREATE INDEX IF NOT EXISTS idx_hist_rep_ausencia ON historico_reposicoes_pagamentos(ausencia_id);


-- 8. TABELA DE CATEGORIAS DO CALENDÁRIO
CREATE TABLE IF NOT EXISTS calendario_categorias (
    id TEXT PRIMARY KEY,
    nome TEXT NOT NULL UNIQUE,
    cor_hex TEXT NOT NULL,
    visivel_docentes INTEGER NOT NULL DEFAULT 1,
    sistema_protegida INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Inserção de categorias padrão se não existirem
INSERT OR IGNORE INTO calendario_categorias (id, nome, cor_hex, visivel_docentes, sistema_protegida)
VALUES
    ('cat-aniversarios', 'Aniversários', '#4169E1', 0, 1),
    ('cat-provas', 'Avaliação / Provas', '#EF4444', 1, 0),
    ('cat-reunioes', 'Reuniões Pedagógicas / Pais', '#EAB308', 1, 0),
    ('cat-feriados', 'Feriados & Recessos', '#8B5CF6', 1, 0),
    ('cat-culturais', 'Culturais & Feiras', '#10B981', 1, 0),
    ('cat-gestao', 'Planejamento Interno / Gestão', '#64748B', 0, 0);

-- 8.1 TABELA DE CALENDÁRIO E EVENTOS ESCOLARES (COM SUPORTE A RECORRÊNCIA ESTRUTURADA)
CREATE TABLE IF NOT EXISTS eventos (
    id TEXT PRIMARY KEY,
    titulo TEXT NOT NULL,
    descricao TEXT,
    data_inicio TEXT NOT NULL,
    data_fim TEXT NOT NULL,
    categoria TEXT NOT NULL,
    cor TEXT DEFAULT '#2563EB',
    publico_alvo TEXT DEFAULT 'Todos',
    recorrencia_tipo TEXT DEFAULT 'NENHUMA' CHECK(recorrencia_tipo IN ('NENHUMA', 'ANUAL', 'MENSAL')),
    recorrencia_dia INTEGER,
    recorrencia_mes INTEGER,
    recorrencia_ativa INTEGER DEFAULT 0,
    recorrencia_data_limite TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS calendario_eventos (
    id TEXT PRIMARY KEY,
    titulo TEXT NOT NULL,
    descricao TEXT,
    data_inicio TEXT NOT NULL,
    data_fim TEXT NOT NULL,
    categoria TEXT NOT NULL,
    cor TEXT DEFAULT '#2563EB',
    publico_alvo TEXT DEFAULT 'Todos',
    recorrencia_tipo TEXT DEFAULT 'NENHUMA' CHECK(recorrencia_tipo IN ('NENHUMA', 'ANUAL', 'MENSAL')),
    recorrencia_dia INTEGER,
    recorrencia_mes INTEGER,
    recorrencia_ativa INTEGER DEFAULT 0,
    recorrencia_data_limite TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 9. TABELA DE AUDITORIA IMUTÁVEL (APPEND-ONLY ACTIVITY LOGS)
CREATE TABLE IF NOT EXISTS activity_logs (
    id TEXT PRIMARY KEY,
    action_type TEXT NOT NULL CHECK (action_type IN ('CLASS_STATUS_CHANGE', 'STUDENT_MIGRATION')),
    user_id TEXT NOT NULL,
    user_name TEXT NOT NULL,
    target_class_id TEXT,
    target_class_name TEXT,
    details TEXT NOT NULL, -- JSON com antes/depois, resumo e lista detalhada de estudantes afetados
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================================
-- RESTRIÇÃO DE IMUTABILIDADE: IMPEDIR UPDATE E DELETE NA AUDITORIA
-- ==========================================================
CREATE TRIGGER IF NOT EXISTS trg_activity_logs_prevent_update
BEFORE UPDATE ON activity_logs
BEGIN
    SELECT RAISE(ABORT, 'Operação proibida: a tabela de auditoria (activity_logs) é imutável e somente permite inserções (Append-Only).');
END;

CREATE TRIGGER IF NOT EXISTS trg_activity_logs_prevent_delete
BEFORE DELETE ON activity_logs
BEGIN
    SELECT RAISE(ABORT, 'Operação proibida: a tabela de auditoria (activity_logs) é imutável e não permite exclusão de registros.');
END;

-- ==========================================================
-- 10. MÓDULO: RELATÓRIOS PEDAGÓGICOS COLABORATIVOS COM IA
-- ==========================================================
CREATE TABLE IF NOT EXISTS solicitacoes_relatorio (
    id TEXT PRIMARY KEY,
    aluno_id TEXT NOT NULL REFERENCES estudantes(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'concluido')),
    data_solicitacao TEXT NOT NULL,
    admin_solicitante_id TEXT REFERENCES users(id),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS relatorios_professores (
    id TEXT PRIMARY KEY,
    solicitacao_id TEXT NOT NULL REFERENCES solicitacoes_relatorio(id) ON DELETE CASCADE,
    professor_id TEXT NOT NULL REFERENCES professores(id) ON DELETE CASCADE,
    rascunho_original TEXT,
    texto_ia TEXT,
    texto_final TEXT,
    status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'enviado', 'nao_elaborado', 'nao_entregue')),
    data_envio TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS relatorios_consolidados (
    id TEXT PRIMARY KEY,
    solicitacao_id TEXT NOT NULL REFERENCES solicitacoes_relatorio(id) ON DELETE CASCADE,
    conteudo_final TEXT NOT NULL,
    data_geracao TEXT NOT NULL,
    arquivo_docx_url TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS consolidacoes_pareceres (
    id TEXT PRIMARY KEY,
    solicitacao_id TEXT NOT NULL REFERENCES solicitacoes_relatorio(id) ON DELETE CASCADE,
    estudante_id TEXT NOT NULL REFERENCES estudantes(id) ON DELETE CASCADE,
    turma_id TEXT,
    texto_consolidado_final TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'CONCLUIDO',
    homologado_por_usuario_id TEXT,
    homologado_por_usuario_nome TEXT,
    data_homologacao TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    snapshot_pareceres_enviados TEXT NOT NULL DEFAULT '[]', -- JSON Array string
    professores_nao_entregaram TEXT NOT NULL DEFAULT '[]', -- JSON Array string
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_consolidacoes_solicitacao ON consolidacoes_pareceres(solicitacao_id);
CREATE INDEX IF NOT EXISTS idx_consolidacoes_estudante ON consolidacoes_pareceres(estudante_id);

CREATE TABLE IF NOT EXISTS notificacoes_admin (
    id TEXT PRIMARY KEY,
    relatorio_professor_id TEXT REFERENCES relatorios_professores(id) ON DELETE CASCADE,
    solicitacao_id TEXT,
    professor_id TEXT,
    professor_nome TEXT,
    aluno_nome TEXT,
    lido INTEGER NOT NULL DEFAULT 0,
    data_criacao TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 11. OBSERVAÇÕES CONTÍNUAS DO ESTUDANTE & HISTÓRICO PEDAGÓGICO
CREATE TABLE IF NOT EXISTS observacoes_pedagogicas (
    id TEXT PRIMARY KEY,
    estudante_id TEXT NOT NULL REFERENCES estudantes(id) ON DELETE CASCADE,
    usuario_id TEXT NOT NULL,
    autor_nome TEXT,
    categoria TEXT DEFAULT 'pedagogico',
    texto TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    ativo INTEGER DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_observacoes_pedagogicas_est ON observacoes_pedagogicas(estudante_id);
CREATE INDEX IF NOT EXISTS idx_observacoes_pedagogicas_created ON observacoes_pedagogicas(created_at DESC);

-- TABELA LEGADA COMPATÍVEL (observacoes_aluno)
CREATE TABLE IF NOT EXISTS observacoes_aluno (
    id TEXT PRIMARY KEY,
    estudante_id TEXT REFERENCES estudantes(id) ON DELETE CASCADE,
    aluno_id TEXT REFERENCES estudantes(id) ON DELETE CASCADE,
    usuario_id TEXT NOT NULL,
    autor_id TEXT,
    autor_nome TEXT,
    autor_cargo TEXT,
    categoria TEXT NOT NULL DEFAULT 'pedagogico' CHECK (categoria IN ('comportamental', 'pedagogico', 'saude', 'geral')),
    tipo TEXT DEFAULT 'pedagogico' CHECK (tipo IN ('comportamental', 'pedagogico', 'saude', 'geral')),
    texto_completo TEXT NOT NULL,
    texto TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    data_registro TEXT,
    ativo INTEGER DEFAULT 1
);

-- TABELA DE AUDITORIA DE OBSERVAÇÕES (HISTÓRICO IMUTÁVEL DE ALTERAÇÕES E EXCLUSÕES)
CREATE TABLE IF NOT EXISTS observacoes_auditoria (
    id TEXT PRIMARY KEY,
    observacao_id TEXT NOT NULL,
    estudante_id TEXT NOT NULL,
    evento TEXT NOT NULL CHECK (evento IN ('CREATE', 'UPDATE', 'DELETE')),
    texto_anterior TEXT,
    texto_novo TEXT,
    categoria TEXT,
    registro_anterior TEXT, -- JSON completo com o snapshot do registro anterior
    usuario_id TEXT NOT NULL,
    usuario_nome TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_observacoes_auditoria_obs ON observacoes_auditoria(observacao_id);
CREATE INDEX IF NOT EXISTS idx_observacoes_auditoria_est ON observacoes_auditoria(estudante_id);
CREATE INDEX IF NOT EXISTS idx_observacoes_auditoria_created ON observacoes_auditoria(created_at DESC);

-- 12. REPOSITÓRIO DE DOCUMENTOS DO ESTUDANTE NO GOOGLE DRIVE
CREATE TABLE IF NOT EXISTS documentos_estudante (
    id TEXT PRIMARY KEY,
    aluno_id TEXT NOT NULL REFERENCES estudantes(id) ON DELETE CASCADE,
    drive_file_id TEXT,
    nome_arquivo TEXT NOT NULL,
    url_visualizacao TEXT,
    tipo_documento TEXT NOT NULL CHECK (tipo_documento IN ('Historico', 'Ficha Cadastral', 'Documentos Pessoais', 'Atestado', 'Outros')),
    uploader_id TEXT,
    data_upload TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 13. GESTÃO DE ATESTADOS DOS PROFESSORES (GOOGLE DRIVE)
CREATE TABLE IF NOT EXISTS atestados_professor (
    id TEXT PRIMARY KEY,
    professor_id TEXT NOT NULL REFERENCES professores(id) ON DELETE CASCADE,
    drive_file_id TEXT,
    nome_arquivo TEXT,
    data_inicio TEXT NOT NULL,
    data_fim TEXT NOT NULL,
    dias_afastamento INTEGER NOT NULL DEFAULT 1,
    motivo_cid TEXT,
    data_upload TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    permite_exclusao INTEGER NOT NULL DEFAULT 1
);

-- 14. LÓGICA DE DÉBITO & REPOSIÇÃO DE AULAS (REGRA DOS 30 DIAS)
CREATE TABLE IF NOT EXISTS reposicoes_aulas (
    id TEXT PRIMARY KEY,
    professor_id TEXT NOT NULL REFERENCES professores(id) ON DELETE CASCADE,
    data_falta TEXT NOT NULL,
    qtd_aulas_faltantes INTEGER NOT NULL DEFAULT 1,
    data_limite_reposicao TEXT NOT NULL, -- Calculado: data_falta + 30 dias
    data_execucao_reposicao TEXT,
    horario_reposicao TEXT,
    conteudo_lecionado TEXT,
    turma_id TEXT REFERENCES turmas(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'Pendente' CHECK (status IN ('Pendente', 'Reposta', 'Vencida')),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 15. SEGURANÇA: RATE LIMITING & TENTATIVAS DE LOGIN
CREATE TABLE IF NOT EXISTS login_attempts (
    id TEXT PRIMARY KEY,
    ip_address TEXT NOT NULL,
    failed_attempts INTEGER NOT NULL DEFAULT 1,
    blocked_until TEXT,
    last_attempt TEXT NOT NULL
);

-- 16. GOOGLE DRIVE OAUTH & ARMAZENAMENTO EM NUVEM
CREATE TABLE IF NOT EXISTS google_drive_config (
    id TEXT PRIMARY KEY DEFAULT 'default',
    connected_email TEXT,
    access_token TEXT,
    refresh_token TEXT,
    expiry_date INTEGER,
    root_folder_id TEXT,
    root_folder_name TEXT DEFAULT 'FICHA DOS ESTUDANTES',
    is_connected INTEGER DEFAULT 0,
    client_id TEXT,
    client_secret TEXT,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================================
-- ÍNDICES PARA PERFORMANCE NO TURSO / SQLITE
-- ==========================================================
CREATE INDEX IF NOT EXISTS idx_estudantes_turma ON estudantes(turma_id);
CREATE INDEX IF NOT EXISTS idx_estudantes_status ON estudantes(status_matricula);
CREATE INDEX IF NOT EXISTS idx_documentos_estudante ON documentos_estudantes(estudante_id);
CREATE INDEX IF NOT EXISTS idx_documentos_estudante_aluno ON documentos_estudante(aluno_id);
CREATE INDEX IF NOT EXISTS idx_faltas_prof_data ON faltas_professores(data_falta);
CREATE INDEX IF NOT EXISTS idx_eventos_inicio ON eventos(data_inicio);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action ON activity_logs(action_type);
CREATE INDEX IF NOT EXISTS idx_activity_logs_user ON activity_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_class ON activity_logs(target_class_id);
CREATE INDEX IF NOT EXISTS idx_solicitacoes_aluno ON solicitacoes_relatorio(aluno_id);
CREATE INDEX IF NOT EXISTS idx_solicitacoes_status ON solicitacoes_relatorio(status);
CREATE INDEX IF NOT EXISTS idx_relatorios_prof_solic ON relatorios_professores(solicitacao_id);
CREATE INDEX IF NOT EXISTS idx_relatorios_prof_id ON relatorios_professores(professor_id);
CREATE INDEX IF NOT EXISTS idx_notificacoes_admin_lido ON notificacoes_admin(lido);
CREATE INDEX IF NOT EXISTS idx_observacoes_aluno ON observacoes_aluno(aluno_id);
CREATE INDEX IF NOT EXISTS idx_atestados_prof ON atestados_professor(professor_id);
CREATE INDEX IF NOT EXISTS idx_reposicoes_prof ON reposicoes_aulas(professor_id);
CREATE INDEX IF NOT EXISTS idx_reposicoes_status ON reposicoes_aulas(status);

-- ==========================================================
-- DADOS INICIAIS DE DEMONSTRAÇÃO (SEED)
-- ==========================================================
INSERT OR IGNORE INTO config_escola (id, nome_escola, codigo_inep, cnpj, endereco, telefone, email)
VALUES ('cfg-001', 'Colégio Integrado PLUGUE', '35019827', '12.345.678/0001-90', 'Av. Central do Saber, 1500 - Bairro Universitário', '(11) 4002-8922', 'secretaria@plugue.edu.br');


