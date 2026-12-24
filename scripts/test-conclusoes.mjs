import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import test from 'node:test';
import { migracao, registrar } from '../src/lib/conclusoes.ts';

function fixture() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE turmas(id TEXT PRIMARY KEY,nome TEXT,turno TEXT,ano_letivo INTEGER,ativa INTEGER);
    INSERT INTO turmas VALUES('a','Nono A','Manhã',2026,1),('b','Nono B','Tarde',2026,1);
    CREATE TABLE estudantes(id TEXT PRIMARY KEY, turma_id TEXT REFERENCES turmas(id), turma_nome TEXT,
      status_matricula TEXT DEFAULT 'Ativo' CHECK (status_matricula IN ('Ativo','Transferido','Trancado','Evadido')));
    CREATE TABLE documentos(id TEXT REFERENCES estudantes(id) ON DELETE CASCADE, foto TEXT);
    INSERT INTO estudantes VALUES('1','a','Nono A','Ativo'),('2','a','Nono A','Ativo'),
      ('3','a','Nono A','Transferido'),('4','a','Nono A','Evadido'),('5','a','Nono A','Trancado');
    INSERT INTO documentos VALUES('1','foto');`);
  const rows = sql => db.prepare(sql).all().map(r=>Object.values(r));
  const executar = (dados, extra=[]) => {
    const schema = rows("SELECT sql FROM sqlite_master WHERE name='estudantes'")[0][0];
    const cols = rows('PRAGMA table_info(estudantes)').map(r=>r[1]);
    const comandos = [...migracao(schema,cols),...registrar({id:'lote',turma:'a',ids:['1','2'],
      responsavel:'Gestão',data:'2026-12-23',...dados}),...extra];
    db.exec('BEGIN IMMEDIATE');
    try {
      for (const {sql,args} of comandos) db.prepare(sql).run(...(args||[]));
      db.exec('COMMIT');
    } catch(e) {db.exec('ROLLBACK'); throw e;}
  };
  return {db,rows,executar};
}

test('conclui somente ativos, preserva documentos e histórico, reverte por estudante',()=>{
  const {db,rows,executar}=fixture();
  executar({desativar:true});
  assert.deepEqual(rows('SELECT status_matricula,turma_id,turma_nome FROM estudantes ORDER BY id'),
    [['CONCLUINTE',null,null],['CONCLUINTE',null,null],['Transferido','a','Nono A'],['Evadido','a','Nono A'],['Trancado','a','Nono A']]);
  assert.deepEqual(rows('SELECT * FROM documentos'),[['1','foto']]);
  const reversao={id:'r',origem:'lote',motivo:'Correção',ids:['1']};
  assert.throws(()=>executar(reversao),/matriculas_desatualizadas/);
  db.exec("UPDATE turmas SET nome='Outro',ativa=1 WHERE id='a'");
  executar({...reversao,turma:'b'});
  assert.deepEqual(rows("SELECT status_matricula,turma_nome,conclusao_id FROM estudantes WHERE id='1'"),[['Ativo','Nono B',null]]);
  assert.throws(()=>executar({...reversao,id:'r2',ids:['1','2']}),/matriculas_desatualizadas/);
  assert.deepEqual(rows('SELECT nome,motivo FROM historico_conclusoes ORDER BY rowid'),[['Nono A',null],['Nono B','Correção']]);
  assert.deepEqual(rows('PRAGMA foreign_key_check'),[]);
});

test('reverte o lote, permite nova conclusão e rejeita a reversão antiga',()=>{
  const {rows,executar}=fixture();
  executar({});
  executar({id:'r',origem:'lote',motivo:'Correção'});
  assert.equal(rows("SELECT id FROM estudantes WHERE status_matricula='Ativo'").length,2);
  executar({id:'novo'});
  assert.throws(()=>executar({id:'r2',origem:'lote',motivo:'Correção'}),/matriculas_desatualizadas/);
});

test('lista desatualizada e falha no fim da operação desfazem inclusive a migração',()=>{
  const {rows,executar}=fixture();
  assert.throws(()=>executar({ids:['1']}),/matriculas_desatualizadas/);
  assert.throws(()=>executar({ids:['1','3']}),/matriculas_desatualizadas/);
  assert.throws(()=>executar({desativar:true},[{sql:'INSERT INTO inexistente VALUES(1)'}]),/inexistente/);
  assert.equal(rows("SELECT id FROM estudantes WHERE status_matricula='Ativo'").length,2);
  assert.deepEqual(rows("SELECT ativa FROM turmas WHERE id='a'"),[[1]]);
  assert.deepEqual(rows("SELECT name FROM sqlite_master WHERE name='historico_conclusoes'"),[]);
});

test('envia um único lote condicional e recusa confirmação após falha',async t=>{
  const { executarLoteAtomico } = await import('../src/lib/turso.ts');
  let falha = false;
  const chamada = t.mock.method(globalThis,'fetch',async (_url,options)=>{
    const {requests} = JSON.parse(options.body);
    assert.equal(requests[1].type,'close');
    const {steps} = requests[0].batch;
    assert.equal(steps[0].stmt.sql,'BEGIN IMMEDIATE');
    assert.equal(steps.at(-1).stmt.sql,'COMMIT');
    steps.slice(1).forEach((step,i)=>assert.deepEqual(step.condition,{type:'ok',step:i}));
    return Response.json({results:[{response:{result:{
      step_results:steps.map((_,i)=>falha && i>0 ? null : {}),
      step_errors:falha ? [null,{message:'matriculas_desatualizadas'}] : []
    }}}]});
  });
  const comandos = registrar({id:'lote',turma:'a',ids:['1'],responsavel:'Teste',data:'2026-12-23'});
  await executarLoteAtomico(comandos);
  falha = true;
  await assert.rejects(executarLoteAtomico(comandos),/matriculas_desatualizadas/);
  assert.equal(chamada.mock.callCount(),2);
});
