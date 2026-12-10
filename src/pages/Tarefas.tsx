import { useState } from 'react';
import { FolhaTarefa } from '@/components/FolhaTarefa';
import { dataPerto, diasAte, type Frequencia } from '@/lib/datas';
import { diaPrevisto, quandoRepete } from '@/lib/hoje';
import { CASA, nomeDe, opcoesPessoa } from '@/lib/pessoas';
import { useRotinaStore, type PessoaId, type Rotina } from '@/stores/rotinaStore';
import { useTaskStore } from '@/stores/taskStore';
import type { Task } from '@/types';
import { Abas, BotaoMais, Chips, Linha, Pagina, Secao, Vazio } from '@/ui';

type Aba = 'tarefas' | 'rotinas';
type Filtro = 'todas' | typeof CASA | PessoaId;
const FREQ: { freq: Frequencia; nome: string }[] = [{ freq: 'diaria', nome: 'Todo dia' }, { freq: 'semanal', nome: 'Toda semana' }, { freq: 'mensal', nome: 'Todo mês' }];
const PRIORIDADE = { high: 'prioridade alta', medium: '', low: 'prioridade baixa' };
const PESO = { high: 0, medium: 1, low: 2 };

export function Tarefas() {
  const { tasks, toggleTask } = useTaskStore();
  const { rotinas, registros, atual, alternar } = useRotinaStore();
  const [aba, setAba] = useState<Aba>('tarefas');
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [folha, setFolha] = useState<{ tarefa?: Task; rotina?: Rotina } | null>(null);
  void registros;

  const passa = (dono: string | null) => filtro === 'todas' || (nomeDe(dono) ? dono : CASA) === filtro;
  const lista = tasks.filter((t) => passa(t.workspaceId));
  const abertas = lista.filter((t) => t.status !== 'done')
    .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || PESO[a.priority] - PESO[b.priority]);
  const feitas = lista.filter((t) => t.status === 'done');
  const metaTarefa = (t: Task) => {
    const atrasada = t.status !== 'done' && t.dueDate && diasAte(t.dueDate) < 0;
    const partes = [nomeDe(t.workspaceId) ?? 'Sem responsável', t.dueDate && `${dataPerto(t.dueDate)}${t.dueTime ? ` às ${t.dueTime}` : ''}`, PRIORIDADE[t.priority], t.description].filter(Boolean).join(', ');
    return atrasada ? <><span className="alerta">Atrasada.</span> {partes}</> : partes;
  };
  const metaRotina = (r: Rotina) => {
    const reg = atual(r), dia = diaPrevisto(r, reg);
    const quando = reg.feita ? (reg.data && r.freq !== 'diaria' ? `feita ${dataPerto(reg.data)}` : 'feita hoje')
      : r.freq === 'mensal' ? (dia ? `este mês: ${dataPerto(dia)}` : 'escolha o dia deste mês') : '';
    return [quandoRepete(r), r.hora, nomeDe(reg.pessoa) ?? 'sem responsável', quando].filter(Boolean).join(', ');
  };
  const linhaTarefa = (t: Task) =>
    <Linha key={t.id} titulo={t.title} meta={metaTarefa(t)} feito={t.status === 'done'} aoMarcar={() => toggleTask(t.id)} aoAbrir={() => setFolha({ tarefa: t })} />;

  return (
    <Pagina titulo="Tarefas" acao={<BotaoMais rotulo={aba === 'tarefas' ? 'Nova tarefa' : 'Nova rotina'} aoTocar={() => setFolha({})} />}>
      <Abas nome="O que ver" opcoes={[{ valor: 'tarefas', nome: 'Uma vez' }, { valor: 'rotinas', nome: 'Rotinas' }]} valor={aba} aoTrocar={setAba} />
      <Chips nome="De quem" opcoes={[{ valor: 'todas', nome: 'Todas' }, ...opcoesPessoa(), { valor: CASA, nome: 'Quem puder' }]} valor={filtro} aoTrocar={setFiltro} />
      {aba === 'tarefas' ? (
        <>
          <Secao titulo="Para fazer" lado={<span className="num">{abertas.length}</span>}>
            {abertas.map(linhaTarefa)}
            {abertas.length === 0 && <Vazio>Nada pendente aqui.</Vazio>}
          </Secao>
          {feitas.length > 0 && <Secao titulo="Concluídas" lado={<span className="num">{feitas.length}</span>}>{feitas.map(linhaTarefa)}</Secao>}
        </>
      ) : FREQ.map(({ freq, nome }) => {
        const destas = rotinas.filter((r) => r.freq === freq && passa(atual(r).pessoa));
        return (
          <Secao key={freq} titulo={nome}>
            {destas.map((r) => <Linha key={r.id} titulo={r.titulo} meta={metaRotina(r)} feito={atual(r).feita} aoMarcar={() => alternar(r)} aoAbrir={() => setFolha({ rotina: r })} />)}
            {destas.length === 0 && <Vazio>Nenhuma rotina aqui.</Vazio>}
          </Secao>
        );
      })}
      {folha && <FolhaTarefa {...folha} repete={aba === 'rotinas' ? 'semanal' : 'nao'} fechar={() => setFolha(null)} />}
    </Pagina>
  );
}
