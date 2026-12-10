import { useState } from 'react';
import { CASA, opcoesPessoa } from '@/lib/pessoas';
import type { Frequencia } from '@/lib/datas';
import { usePessoaStore } from '@/stores/pessoaStore';
import { useRotinaStore, type PessoaId, type Rotina } from '@/stores/rotinaStore';
import { useTaskStore } from '@/stores/taskStore';
import type { Task } from '@/types';
import { Campo, Escolha, Folha } from '@/ui';

type Repete = 'nao' | Frequencia;
const REPETE: { valor: Repete; nome: string }[] = [
  { valor: 'nao', nome: 'Não' }, { valor: 'diaria', nome: 'Todo dia' }, { valor: 'semanal', nome: 'Toda semana' }, { valor: 'mensal', nome: 'Todo mês' },
];
const DIAS = [{ valor: -1, nome: 'Qualquer dia' }, ...['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map((nome, valor) => ({ valor, nome }))];

/** Cria ou edita uma tarefa. A que repete é uma rotina. */
export function FolhaTarefa({ tarefa, rotina, data, repete: inicial = 'nao', fechar }: {
  tarefa?: Task; rotina?: Rotina; data?: string; repete?: Repete; fechar: () => void;
}) {
  const eu = usePessoaStore((s) => s.eu);
  const { addTask, updateTask, deleteTask } = useTaskStore();
  const { atual, criar, editar, excluir, marcar } = useRotinaStore();
  const registro = rotina && atual(rotina);
  const QUEM: { valor: string; nome: string }[] = [...opcoesPessoa(), { valor: CASA, nome: 'Quem puder' }];

  const [titulo, setTitulo] = useState(tarefa?.title ?? rotina?.titulo ?? '');
  const [nota, setNota] = useState(tarefa?.description ?? '');
  const [repete, setRepete] = useState<Repete>(rotina?.freq ?? inicial);
  const [quem, setQuem] = useState<string>(tarefa?.workspaceId ?? (rotina ? rotina.pessoa ?? CASA : eu?.id ?? CASA));
  const [dia, setDia] = useState(tarefa ? tarefa.dueDate ?? '' : data ?? '');
  const [hora, setHora] = useState(tarefa?.dueTime ?? rotina?.hora ?? '');
  const [prioridade, setPrioridade] = useState<Task['priority']>(tarefa?.priority ?? 'medium');
  const [semana, setSemana] = useState(rotina?.freq === 'semanal' ? rotina.dia ?? -1 : -1);
  const [diaMes, setDiaMes] = useState(rotina?.freq === 'mensal' && rotina.dia ? String(rotina.dia) : '');
  // Só para este mês: o dia combinado e quem faz.
  const [combinado, setCombinado] = useState(registro && !registro.feita ? registro.data ?? '' : '');
  const [quemAgora, setQuemAgora] = useState<string>(registro?.pessoa ?? CASA);

  const pessoa = (v: string) => (v === CASA ? null : v as PessoaId);
  const salvar = () => {
    if (repete === 'nao') {
      const dados = { title: titulo.trim(), description: nota.trim(), workspaceId: quem, dueDate: dia, dueTime: dia ? hora : '', priority: prioridade };
      return tarefa ? updateTask(tarefa.id, dados) : addTask({ ...dados, status: 'pending' });
    }
    const doMes = Number(diaMes);
    const dados = {
      titulo: titulo.trim(), freq: repete, pessoa: pessoa(quem), hora: hora || null,
      dia: repete === 'semanal' && semana >= 0 ? semana : repete === 'mensal' && doMes >= 1 && doMes <= 31 ? Math.trunc(doMes) : null,
    };
    if (!rotina) return criar(dados);
    editar(rotina.id, dados);
    if (repete !== rotina.freq || !registro) return;
    // Trocou quem faz sempre: vale já para o período de agora, a não ser que ele tenha sido combinado à parte.
    const agora = repete === 'mensal' && quemAgora !== (registro.pessoa ?? CASA) ? pessoa(quemAgora)
      : registro.pessoa === rotina.pessoa ? dados.pessoa : registro.pessoa;
    const novaData = repete === 'mensal' && !registro.feita ? combinado || null : registro.data;
    if (agora !== registro.pessoa || novaData !== registro.data) marcar({ ...rotina, ...dados }, { pessoa: agora, data: novaData });
  };

  const novo = !tarefa && !rotina;
  return (
    <Folha titulo={novo ? 'Nova tarefa' : rotina ? 'Editar rotina' : 'Editar tarefa'} fechar={fechar} salvar={salvar} pode={!!titulo.trim()}
      excluir={tarefa ? () => deleteTask(tarefa.id) : rotina ? () => excluir(rotina.id) : undefined}>
      <Campo rotulo="O que fazer" valor={titulo} aoTrocar={setTitulo} autoFocus={novo} placeholder="Trocar a areia" />
      {!tarefa && <Escolha rotulo="Repete" opcoes={rotina ? REPETE.slice(1) : REPETE} valor={repete} aoTrocar={setRepete} />}
      <Escolha rotulo={repete === 'nao' ? 'Quem faz' : 'Quem costuma fazer'} opcoes={QUEM} valor={quem} aoTrocar={setQuem} />
      {repete === 'semanal' && <Escolha rotulo="Dia da semana" opcoes={DIAS} valor={semana} aoTrocar={setSemana} />}
      {repete === 'mensal' && <Campo rotulo="Dia do mês (se tiver)" valor={diaMes} aoTrocar={setDiaMes} type="number" inputMode="numeric" min={1} max={31} />}
      {repete === 'nao' ? (
        <div className="dupla">
          <Campo rotulo="Dia" type="date" valor={dia} aoTrocar={setDia} />
          <Campo rotulo="Hora" type="time" valor={hora} aoTrocar={setHora} disabled={!dia} />
        </div>
      ) : <Campo rotulo="Hora (se tiver)" type="time" valor={hora} aoTrocar={setHora} />}
      {rotina?.freq === 'mensal' && repete === 'mensal' && (
        <>
          <Campo rotulo="Este mês, no dia" type="date" valor={combinado} aoTrocar={setCombinado} />
          <Escolha rotulo="Este mês, quem faz" opcoes={QUEM} valor={quemAgora} aoTrocar={setQuemAgora} />
        </>
      )}
      {repete === 'nao' && (
        <>
          <Escolha rotulo="Prioridade" opcoes={[{ valor: 'high', nome: 'Alta' }, { valor: 'medium', nome: 'Média' }, { valor: 'low', nome: 'Baixa' }]}
            valor={prioridade} aoTrocar={setPrioridade} />
          <Campo rotulo="Detalhe" valor={nota} aoTrocar={setNota} linhas={2} />
        </>
      )}
    </Folha>
  );
}
