import type { Turma } from './types';

export function turmaAtiva(turma: { ativa?: boolean | number | string | null }) {
  const valor = turma.ativa;
  if (valor == null) return true;
  return ['1', 'true', 'sim'].includes(String(valor).trim().toLowerCase());
}

export function alterarStatusTurma(id: string, ativa: boolean) {
  return [
    { sql: 'UPDATE turmas SET ativa = ? WHERE id = ?', args: [ativa ? 1 : 0, id] },
    {
      sql: `UPDATE estudantes SET status_matricula = ?
            WHERE turma_id = ? AND COALESCE(status_matricula, 'Ativo') = ?
              AND EXISTS (SELECT 1 FROM turmas WHERE id = ?)`,
      args: [ativa ? 'Ativo' : 'Trancado', id, ativa ? 'Trancado' : 'Ativo', id],
    },
  ];
}

export function contarTurmasAtivas(turmas: Pick<Turma, 'ativa' | 'turno'>[]) {
  const resumo = { total: 0, manha: 0, tarde: 0, noite: 0 };
  for (const turma of turmas) {
    if (!turmaAtiva(turma)) continue;
    resumo.total++;
    const turno = turma.turno === 'manhã' ? 'manha' : turma.turno;
    resumo[turno]++;
  }
  return resumo;
}
