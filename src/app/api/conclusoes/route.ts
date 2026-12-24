import { NextRequest, NextResponse } from 'next/server';
import { verifyJwt } from '@/lib/security';
import { executarLoteAtomico, executeTursoQuery } from '@/lib/turso';
import { migracao, registrar } from '@/lib/conclusoes';

function gestor(req: NextRequest) {
  const usuario = verifyJwt(req.cookies.get('plugue_access_token')?.value || '');
  return usuario?.type === 'access' && ['admin','direcao'].includes(usuario.role) ? usuario : null;
}

const erro = (error:string, status:number) => NextResponse.json({error}, {status});

export async function GET(req: NextRequest) {
  if (!gestor(req)) return erro('Entre novamente como gestor para consultar o histórico.',403);
  try {
    const existe = await executeTursoQuery("SELECT 1 FROM sqlite_master WHERE name='historico_conclusoes'");
    const rows = existe.rows.length ? (await executeTursoQuery(
      'SELECT id,origem,nome,turno,ano,data,responsavel,motivo,estudantes FROM historico_conclusoes ORDER BY data DESC'
    )).rows : [];
    return NextResponse.json(rows.map(r => ({...r, estudantes:JSON.parse(r.estudantes)})), {
      headers:{'Cache-Control':'private, no-store'}
    });
  } catch {
    return erro('Falha ao consultar o histórico.',503);
  }
}

export async function POST(req: NextRequest) {
  const usuario = gestor(req);
  if (!usuario) return erro('Entre novamente como administrador ou direção.',403);
  const body = await req.json().catch(() => null);
  const {turma, ids, origem, motivo, desativar} = body || {};
  if (typeof turma !== 'string' || !turma || !Array.isArray(ids) || !ids.length ||
      ids.some(i => typeof i !== 'string' || !i) || new Set(ids).size !== ids.length ||
      (origem !== undefined && (typeof origem !== 'string' || !origem ||
        typeof motivo !== 'string' || !motivo.trim() || motivo.length > 500))) {
    return erro('Confira a turma, a seleção e o motivo da reversão.',400);
  }
  try {
    const schema = await executeTursoQuery("SELECT sql FROM sqlite_master WHERE name='estudantes'");
    const campos = await executeTursoQuery("PRAGMA table_info(estudantes)");
    const id = crypto.randomUUID();
    await executarLoteAtomico([
      ...migracao(schema.rows[0].sql, campos.rows.map(c => c.name)),
      ...registrar({id,turma,ids,origem,motivo:origem ? motivo.trim() : undefined,
        desativar:desativar === true, responsavel:usuario.name + ' (' + usuario.userId + ')',
        data:new Date().toISOString()})
    ]);
    return NextResponse.json({id,total:ids.length});
  } catch (e) {
    if (e instanceof Error && e.message.includes('matriculas_desatualizadas')) {
      return erro('A turma ou as matrículas mudaram. Atualize a página e confira a lista.',409);
    }
    console.error('Transação de conclusão',e);
    return erro('Sem confirmação do banco. Atualize a página e consulte o histórico antes de tentar novamente.',503);
  }
}
