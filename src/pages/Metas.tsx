import { useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { dataCurta, diasAte } from '@/lib/datas';
import { CASA, nomeDe, opcoesPessoa } from '@/lib/pessoas';
import { GOAL_CATEGORIES, useGoalStore, type Goal, type GoalCategory } from '@/stores/goalStore';
import { Barra, BotaoMais, Campo, Chips, Escolha, Folha, Linha, Pagina, Vazio } from '@/ui';

type Filtro = 'ativas' | 'concluidas' | 'todas';

function prazo(g: Goal) {
  if (!g.targetDate) return null;
  const n = diasAte(g.targetDate), ate = `até ${dataCurta(g.targetDate)}`;
  if (g.progress === 100) return ate;
  if (n < 0) return <span className="alerta">{n === -1 ? '1 dia' : `${-n} dias`} de atraso</span>;
  return n === 0 ? 'o prazo é hoje' : `${ate}, ${n === 1 ? 'falta 1 dia' : `faltam ${n} dias`}`;
}

export function Metas() {
  const goals = useGoalStore((s) => s.goals);
  const [filtro, setFiltro] = useState<Filtro>('ativas');
  const [folha, setFolha] = useState<{ meta?: Goal } | null>(null);
  const vistas = goals.filter((g) => filtro === 'todas' || (g.progress === 100) === (filtro === 'concluidas'));
  return (
    <Pagina titulo="Metas" acao={<BotaoMais rotulo="Nova meta" aoTocar={() => setFolha({})} />}>
      <Chips nome="Quais metas" opcoes={[{ valor: 'ativas', nome: 'Em andamento' }, { valor: 'concluidas', nome: 'Concluídas' }, { valor: 'todas', nome: 'Todas' }]} valor={filtro} aoTrocar={setFiltro} />
      <div className="pilha">{vistas.map((g) => <Cartao key={g.id} g={g} editar={() => setFolha({ meta: g })} />)}</div>
      {vistas.length === 0 && <Vazio>Nenhuma meta aqui.</Vazio>}
      {folha && <FolhaMeta meta={folha.meta} fechar={() => setFolha(null)} />}
    </Pagina>
  );
}

function Cartao({ g, editar }: { g: Goal; editar: () => void }) {
  const { toggleMilestone, addMilestone, removeMilestone, updateGoal } = useGoalStore();
  const [etapa, setEtapa] = useState('');
  const [manual, setManual] = useState<number | null>(null);
  const pct = manual ?? g.progress, feitas = g.milestones.filter((m) => m.completed).length;
  const gravar = () => {
    if (manual === null) return;
    updateGoal(g.id, { progress: manual, completedAt: manual === 100 ? new Date().toISOString() : undefined });
    setManual(null);
  };
  return (
    <details className="cartao">
      <summary>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2>{g.title}</h2>
          <small>{GOAL_CATEGORIES[g.category]}, {nomeDe(g.workspaceId) ?? 'da casa'}{g.milestones.length > 0 && `, ${feitas} de ${g.milestones.length} etapas`}</small>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '10px 0 4px' }}><div style={{ flex: 1 }}><Barra pct={pct} nome={g.title} /></div><span className="num">{pct}%</span></div>
          <small>{prazo(g)}</small>
        </div>
        <ChevronDown size={20} aria-hidden />
      </summary>
      {g.description && <p>{g.description}</p>}
      <div>
        {g.milestones.map((m) => (
          <Linha key={m.id} titulo={m.title} feito={m.completed} aoMarcar={() => toggleMilestone(g.id, m.id)}
            lado={<button type="button" className="icone" aria-label={`Tirar a etapa ${m.title}`} onClick={() => removeMilestone(g.id, m.id)}><X size={18} aria-hidden /></button>} />
        ))}
      </div>
      <form className="adicionar" onSubmit={(e) => { e.preventDefault(); if (etapa.trim()) { addMilestone(g.id, etapa.trim()); setEtapa(''); } }}>
        <input value={etapa} onChange={(e) => setEtapa(e.target.value)} placeholder="Nova etapa" aria-label={`Nova etapa de ${g.title}`} enterKeyHint="done" />
        <button type="submit" className="botao principal" disabled={!etapa.trim()}>Adicionar</button>
      </form>
      {g.milestones.length === 0 && (
        <label className="campo"><span>Sem etapas, marque o progresso aqui</span>
          <input className="deslizar" type="range" min={0} max={100} step={5} value={pct} onChange={(e) => setManual(Number(e.target.value))} onPointerUp={gravar} onKeyUp={gravar} onBlur={gravar} />
        </label>
      )}
      <button type="button" className="botao contorno" onClick={editar}>Editar meta</button>
    </details>
  );
}

function FolhaMeta({ meta, fechar }: { meta?: Goal; fechar: () => void }) {
  const { addGoal, updateGoal, removeGoal } = useGoalStore();
  const [title, setTitle] = useState(meta?.title ?? '');
  const [description, setDescription] = useState(meta?.description ?? '');
  const [category, setCategory] = useState<GoalCategory>(meta?.category ?? 'familia');
  const [targetDate, setTargetDate] = useState(meta?.targetDate ?? '');
  const [workspaceId, setWorkspaceId] = useState<string>(meta?.workspaceId ?? CASA);
  const dados = { title: title.trim(), description: description.trim(), category, targetDate, workspaceId };
  return (
    <Folha titulo={meta ? 'Editar meta' : 'Nova meta'} fechar={fechar} pode={!!dados.title} salvar={() => (meta ? updateGoal(meta.id, dados) : addGoal(dados))} excluir={meta && (() => removeGoal(meta.id))}>
      <Campo rotulo="Meta" valor={title} aoTrocar={setTitle} autoFocus={!meta} placeholder="Viagem de julho" />
      <Escolha rotulo="De quem" opcoes={[{ valor: CASA, nome: 'Da casa' }, ...opcoesPessoa()]} valor={workspaceId} aoTrocar={setWorkspaceId} />
      <Escolha rotulo="Categoria" opcoes={(Object.keys(GOAL_CATEGORIES) as GoalCategory[]).map((c) => ({ valor: c, nome: GOAL_CATEGORIES[c] }))} valor={category} aoTrocar={setCategory} />
      <Campo rotulo="Prazo (se tiver)" type="date" valor={targetDate} aoTrocar={setTargetDate} />
      <Campo rotulo="Detalhe" valor={description} aoTrocar={setDescription} linhas={2} />
    </Folha>
  );
}
