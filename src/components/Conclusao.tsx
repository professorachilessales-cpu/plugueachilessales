'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GraduationCap, LoaderCircle } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import type { Estudante, Turma } from '@/lib/types';

interface Registro {
  id:string; origem:string|null; nome:string; turno:string; ano:number; data:string;
  responsavel:string; motivo:string|null; estudantes:string[];
}
const dataLocal = (data:string) => new Date(data).toLocaleDateString('pt-BR');
const botao = 'rounded-xl bg-amber-700 px-4 py-2 text-xs font-bold text-white hover:bg-amber-800 disabled:opacity-50';
const link = 'text-xs font-bold text-violet-800 underline dark:text-violet-300';

export function useHistoricoConclusoes() {
  const {role} = useApp();
  const [registros,setRegistros] = useState<Registro[]>([]);
  const [erro,setErro] = useState('');
  useEffect(() => {
    if (role !== 'admin' && role !== 'direcao') return;
    const controller = new AbortController();
    fetch('/api/conclusoes',{cache:'no-store',signal:controller.signal})
      .then(async res => {
        const dados = await res.json();
        if (!res.ok) throw new Error(dados.error);
        setRegistros(dados);
      }).catch(e => { if (!controller.signal.aborted) setErro(e.message); });
    return () => controller.abort();
  },[role]);
  return {registros,erro};
}

export function ConclusaoTurma({turma}:{turma:Turma}) {
  const {estudantes} = useApp();
  const vinculados = estudantes.filter(e => e.turma_id === turma.id);
  const ativos = vinculados.filter(e => e.status_matricula === 'Ativo');
  const [selecao,selecionar] = useState<Estudante[]>();
  return <section className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
    <h3 className="flex items-center gap-2 text-sm font-bold"><GraduationCap size={18}/>Conclusão da turma</h3>
    <p>{ativos.length} estudantes ativos. A conclusão encerra o vínculo com a turma e preserva o histórico escolar. Salve outras alterações da turma antes de continuar.</p>
    <button type="button" className={botao} disabled={!ativos.length || !Boolean(turma.ativa ?? true)}
      onClick={() => selecionar(ativos)}>Tornar todos os estudantes concluintes</button>
    {selecao && <Confirmacao turma={turma} lista={selecao} ignorados={vinculados.length-selecao.length} fechar={() => selecionar(undefined)}/>}
  </section>;
}

export function HistoricoConclusao({est,registros}:{est:Estudante;registros:Registro[]}) {
  const {estudantes} = useApp();
  const [lista,selecionar] = useState<Estudante[]>();
  const historico = registros.filter(r => r.estudantes.includes(est.id));
  const atual = historico.find(r => r.id === est.conclusao_id);
  if (!historico.length) return null;
  const lote = atual ? estudantes.filter(e => e.conclusao_id === atual.id && e.status_matricula === 'CONCLUINTE') : [];
  return <div className="mt-1 max-w-56 space-y-1 whitespace-normal text-xs">
    {atual && <p>{atual.nome} · {atual.ano} · {dataLocal(atual.data)}</p>}
    <details><summary className="cursor-pointer">Histórico de conclusão</summary>
      {historico.map(r => <p key={r.id} className="my-2 break-words">
        {r.origem ? 'Reversão' : 'Conclusão'} em {dataLocal(r.data)} · {r.nome} · {r.turno} · {r.ano} · {r.responsavel} {r.motivo && '— '+r.motivo}
      </p>)}
    </details>
    {atual && <div className="flex flex-col items-start gap-1 print:hidden">
      <button type="button" className={link} onClick={() => selecionar([est])}>Reverter conclusão</button>
      {lote.length > 1 && <button type="button" className={link} onClick={() => selecionar(lote)}>Reverter lote ({lote.length})</button>}
      {lista && <Confirmacao origem={atual} lista={lista} ignorados={atual.estudantes.length-lista.length} fechar={() => selecionar(undefined)}/>}
    </div>}
  </div>;
}

function Confirmacao({turma,origem,lista,ignorados,fechar}:{
  turma?:Turma;origem?:Registro;lista:Estudante[];ignorados:number;fechar:()=>void
}) {
  const {turmas} = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  const [destino,setDestino] = useState(turma?.id || '');
  const [motivo,setMotivo] = useState('');
  const [desativar,setDesativar] = useState(false);
  const [confirmado,setConfirmado] = useState(false);
  const [gravando,setGravando] = useState(false);
  const [erro,setErro] = useState('');
  const [total,setTotal] = useState<number>();
  const sair = () => total ? window.location.reload() : fechar();
  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  },[]);
  useEffect(() => {
    if (!gravando) return;
    const proteger = (ev:BeforeUnloadEvent) => { ev.preventDefault(); ev.returnValue = true; };
    window.addEventListener('beforeunload',proteger);
    return () => window.removeEventListener('beforeunload',proteger);
  },[gravando]);

  async function salvar() {
    if (gravando) return;
    setGravando(true);
    try {
      const res = await fetch('/api/conclusoes',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({turma:destino, origem:origem?.id, ids:lista.map(e => e.id), motivo, desativar})});
      const dados = await res.json();
      if (!res.ok || !dados.id) setErro(dados.error || 'Operação sem confirmação.');
      else setTotal(dados.total);
    } catch {
      setErro('Sem confirmação do banco. Atualize a página e confira o histórico antes de tentar novamente.');
    } finally { setGravando(false); }
  }

  return createPortal(<dialog ref={dialog} aria-label="Movimentação de matrículas"
    onCancel={e => {e.preventDefault(); if (!gravando) sair();}}
    className="m-auto max-h-[90dvh] w-[min(94vw,30rem)] space-y-4 overflow-auto rounded-2xl bg-white p-6 text-sm text-slate-800 shadow-2xl backdrop:bg-slate-950/80 dark:bg-slate-900 dark:text-slate-100">
    {gravando ? <div role="status" aria-live="polite" className="space-y-3 py-8 text-center">
      <LoaderCircle className="mx-auto animate-spin text-amber-600" size={40}/>
      <h2 className="text-lg font-bold">Registrando matrículas no banco de dados…</h2>
      <p>Aguarde a confirmação. Mantenha esta página aberta.</p>
    </div> : <>
      <h2 className="text-lg font-bold">{total ? 'Registro confirmado' : origem ? 'Reverter conclusão' : 'Confirmar conclusão da turma'}</h2>
      <p>{(turma || origem)?.nome} · {(turma || origem)?.turno} · {turma?.ano_letivo ?? origem?.ano} · {dataLocal(new Date().toISOString())}</p>
      {total ? <>
        <p>{total} matrículas {origem ? 'reativadas em '+turmas.find(t=>t.id===destino)?.nome : 'concluídas'}. Histórico preservado.</p>
        <p>{ignorados} fora da operação · 0 erros {desativar && '· Turma desativada'}</p>
        <div className="flex justify-between">
          {!origem && <a className={link} href="/estudantes?status=CONCLUINTE">Visualizar concluintes</a>}
          <button type="button" onClick={sair}>Fechar</button>
        </div>
      </> : erro ? <><p role="alert">{erro}</p><button type="button" className={botao} onClick={() => window.location.reload()}>Atualizar página</button></> : <>
        <details><summary className="cursor-pointer font-semibold">{lista.length} selecionados · {ignorados} fora da operação</summary>
          <ul className="mt-2 max-h-32 overflow-auto">{lista.map(e => <li key={e.id}>{e.nome_completo}</li>)}</ul>
        </details>
        {origem ? <>
          <p>Os estudantes voltarão ao status Ativo. A conclusão anterior continuará no histórico.</p>
          <select aria-label="Turma de destino" className="w-full rounded border p-2 dark:bg-slate-800" value={destino}
            onChange={e=>{setDestino(e.target.value);setConfirmado(false);}}>
            <option value="">Selecione uma turma ativa</option>
            {turmas.filter(t=>Boolean(t.ativa ?? true)).map(t=><option key={t.id} value={t.id}>{t.nome} · {t.turno} · {t.ano_letivo}</option>)}
          </select>
          <textarea aria-label="Motivo da reversão" className="w-full rounded border p-2 dark:bg-slate-800" placeholder="Motivo da reversão (obrigatório)" value={motivo} maxLength={500} onChange={e=>setMotivo(e.target.value)}/>
        </> : <>
          <p>Os estudantes receberão o status CONCLUINTE e sairão das turmas e chamadas. Cadastros, documentos e históricos ficarão disponíveis para consulta.</p>
          <label className="flex gap-2"><input type="checkbox" checked={desativar} onChange={e=>{setDesativar(e.target.checked);setConfirmado(false);}}/>Também desativar a turma</label>
        </>}
        <label className="flex gap-2"><input type="checkbox" checked={confirmado} onChange={e=>setConfirmado(e.target.checked)}/>
          {origem ? 'Confirmo a reativação das matrículas selecionadas.' : 'Confirmo que os estudantes estão aptos à conclusão.'}</label>
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={fechar}>Cancelar</button>
          <button type="button" className={botao} disabled={!confirmado || !destino || (!!origem && !motivo.trim())} onClick={salvar}>
            Confirmar {origem ? 'reversão' : 'conclusão'} ({lista.length})
          </button>
        </div>
      </>}
    </>}
  </dialog>,document.body);
}
