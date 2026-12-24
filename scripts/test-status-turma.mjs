import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import test from 'node:test';
import { turmaAtiva, alterarStatusTurma } from '../src/lib/status-turma.ts';

test('o filtro reconhece status booleanos, numéricos e serializados pelo Turso', () => {
  const turmas = [0, '0', false, 'false', 1, '1', true].map(ativa => ({ativa}));
  assert.deepEqual(turmas.filter(turmaAtiva), turmas.slice(4));
});

test('desativação persiste na releitura e só reativa matrículas trancadas da mesma turma', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE turmas(id TEXT PRIMARY KEY, ativa INTEGER);
    CREATE TABLE estudantes(turma_id TEXT, status_matricula TEXT);
    INSERT INTO turmas VALUES('A',1), ('B',1);
    INSERT INTO estudantes VALUES('A','Ativo'),('A','Transferido'),('A','Evadido'),
      (NULL,'CONCLUINTE'),('B','Ativo');`);
  const alterar = ativa => {
    db.exec('BEGIN');
    for (const {sql,args} of alterarStatusTurma('A', ativa)) db.prepare(sql).run(...args);
    db.exec('COMMIT');
  };
  const filtro = () => db.prepare('SELECT * FROM turmas ORDER BY id').all().filter(turmaAtiva).map(t => t.id);
  const status = () => db.prepare('SELECT * FROM estudantes ORDER BY rowid').all().map(e => e.status_matricula);
  alterar(false);
  assert.deepEqual(filtro(), ['B']);
  assert.deepEqual(status(), ['Trancado','Transferido','Evadido','CONCLUINTE','Ativo']);
  alterar(true);
  assert.deepEqual(filtro(), ['A','B']);
  assert.deepEqual(status(), ['Ativo','Transferido','Evadido','CONCLUINTE','Ativo']);
  db.close();
});
