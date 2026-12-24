export interface OperacaoMatricula {
  id: string;
  turma: string;
  ids: string[];
  origem?: string;
  motivo?: string;
  desativar?: boolean;
  responsavel: string;
  data: string;
}

export function migracao(sql: string, colunas: string[]) {
  const comandos: string[] = [];
  const status = "ALTER TABLE estudantes ADD COLUMN status_matricula TEXT DEFAULT 'Ativo' CHECK(status_matricula IN ('Ativo','Transferido','Trancado','Evadido','Inativo','CONCLUINTE'))";
  if (!colunas.includes('status_matricula')) comandos.push(status);
  else if (/CHECK\s*\(\s*status_matricula\s+IN/i.test(sql) && !sql.includes('CONCLUINTE')) {
    // Keep the original column and its constraints, without rebuilding the
    // students table or disturbing references from dependent tables.
    comandos.push('ALTER TABLE estudantes RENAME COLUMN status_matricula TO status_anterior_migracao',
      status, 'UPDATE estudantes SET status_matricula = status_anterior_migracao',
      'CREATE INDEX idx_status_atual ON estudantes(status_matricula)');
  }
  if (!colunas.includes('turma_nome')) comandos.push('ALTER TABLE estudantes ADD COLUMN turma_nome TEXT');
  if (!colunas.includes('conclusao_id')) comandos.push('ALTER TABLE estudantes ADD COLUMN conclusao_id TEXT');
  comandos.push(`CREATE TABLE IF NOT EXISTS historico_conclusoes (
    id TEXT PRIMARY KEY, origem TEXT REFERENCES historico_conclusoes(id),
    turma TEXT NOT NULL, nome TEXT NOT NULL, turno TEXT, ano INTEGER,
    estudantes TEXT NOT NULL, data TEXT NOT NULL, responsavel TEXT NOT NULL,
    motivo TEXT, desativar INTEGER NOT NULL, validos INTEGER NOT NULL,
    CONSTRAINT matriculas_desatualizadas CHECK(validos = json_array_length(estudantes) AND validos > 0)
  )`);
  return comandos.map(sql => ({sql}));
}

export function registrar(op: OperacaoMatricula) {
  const {id, turma, origem, responsavel, data, motivo} = op;
  const ids = JSON.stringify(op.ids);
  const desativar = !origem && op.desativar ? 1 : 0;
  // Compare the whole active roster, including new arrivals since confirmation.
  const ativos = `coalesce(status_matricula,'Ativo')='Ativo' AND
    (turma_id=t.id OR (coalesce(trim(turma_id),'')='' AND trim(turma_nome)=trim(t.nome)
      AND (SELECT count(*) FROM turmas WHERE trim(nome)=trim(t.nome))=1))`;
  const validar = origem
    ? `SELECT count(*) FROM estudantes WHERE status_matricula='CONCLUINTE'
       AND conclusao_id=? AND turma_id IS NULL AND id IN (SELECT value FROM json_each(?))`
    : `SELECT CASE WHEN count(*)=? THEN count(CASE WHEN id IN
       (SELECT value FROM json_each(?)) THEN 1 END) ELSE -1 END FROM estudantes WHERE ${ativos}`;
  const comandos = [{
    sql:`INSERT INTO historico_conclusoes
      (id,origem,turma,nome,turno,ano,estudantes,data,responsavel,motivo,desativar,validos)
      SELECT ?,?,t.id,t.nome,t.turno,t.ano_letivo,?,?,?,?,?,
        CASE WHEN coalesce(t.ativa,1)=1 THEN (${validar}) ELSE -1 END
      FROM (SELECT ? AS alvo) LEFT JOIN turmas t ON t.id=alvo`,
    args:[id,origem || null,ids,data,responsavel,motivo || null,desativar,origem || op.ids.length,ids,turma]
  }, {
    sql: origem
      ? `UPDATE estudantes SET status_matricula='Ativo', conclusao_id=NULL, turma_id=?,
          turma_nome=(SELECT nome FROM turmas WHERE id=?) WHERE id IN (SELECT value FROM json_each(?))`
      : `UPDATE estudantes SET status_matricula='CONCLUINTE', conclusao_id=?, turma_id=NULL,
          turma_nome=NULL WHERE id IN (SELECT value FROM json_each(?))`,
    args:origem ? [turma,turma,ids] : [id,ids]
  }];
  if (desativar) comandos.push({sql:'UPDATE turmas SET ativa=0 WHERE id=?',args:[turma]});
  return comandos;
}
