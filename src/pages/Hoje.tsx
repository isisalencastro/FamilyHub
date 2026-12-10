import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { FolhaEvento } from '@/components/FolhaEvento';
import { FolhaTarefa } from '@/components/FolhaTarefa';
import { dataFalada, dataLocal, dataPerto, maisDias } from '@/lib/datas';
import { reais } from '@/lib/dinheiro';
import { contasDoMes } from '@/lib/financas';
import { dataDoAtraso, emDestaque, montarDia, type ItemDia } from '@/lib/hoje';
import { nomeDe, todos } from '@/lib/pessoas';
import { useCalendarStore } from '@/stores/calendarStore';
import { useFamilyFinanceStore } from '@/stores/familyFinanceStore';
import { useGoalStore } from '@/stores/goalStore';
import { usePessoaStore } from '@/stores/pessoaStore';
import { usePetStore } from '@/stores/petStore';
import { useRotinaStore } from '@/stores/rotinaStore';
import { useShoppingStore } from '@/stores/shoppingStore';
import { useTaskStore } from '@/stores/taskStore';
import { Barra, BotaoMais, Linha, Pagina, Secao, Vazio } from '@/ui';

/** Relógio da tela: o destaque anda e o dia vira mesmo com o app aberto. */
function useAgora() {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const bater = () => setAgora(new Date());
    const t = setInterval(bater, 30_000);
    document.addEventListener('visibilitychange', bater);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', bater); };
  }, []);
  return agora;
}

const coisas = (n: number) => (n === 0 ? 'Tudo feito por hoje.' : n === 1 ? 'Falta 1 coisa na casa hoje.' : `Faltam ${n} coisas na casa hoje.`);

export function Hoje() {
  const agora = useAgora(), navegar = useNavigate();
  const eu = usePessoaStore((s) => s.eu);
  const { tasks, toggleTask, updateTask } = useTaskStore();
  const { rotinas, registros, atual, alternar, marcar } = useRotinaStore();
  const { events, updateEvent } = useCalendarStore();
  const pets = usePetStore((s) => s.pets);
  const compras = useShoppingStore((s) => s.items).filter((i) => !i.completed).length;
  const financas = useFamilyFinanceStore();
  const metas = useGoalStore((s) => s.goals).filter((g) => g.progress < 100);
  const [aberta, setAberta] = useState<{ tipo: 'nova' } | { tipo: ItemDia['tipo']; id: string } | null>(null);

  void registros; // `atual` lê daqui: a tela precisa redesenhar quando muda
  const itens = montarDia({ tarefas: tasks, rotinas, registroDe: atual, eventos: events, pets }, agora);
  const destaque = emDestaque(itens, agora);
  const faltam = itens.filter((i) => !i.feito).length;
  const semData = tasks.filter((t) => !t.dueDate && t.status !== 'done');
  const hoje = dataLocal(agora), limite = dataLocal(maisDias(agora, 7));
  const proximos = events.filter((e) => e.date > hoje && e.date <= limite);
  const contas = contasDoMes(financas);

  const rotina = (id: string) => rotinas.find((r) => r.id === id)!;
  const marcarItem = (i: ItemDia) => {
    if (i.tipo === 'tarefa') toggleTask(i.id);
    else if (i.tipo === 'rotina') alternar(rotina(i.id));
    else if (i.tipo === 'evento') updateEvent(i.id, { feito: !i.feito });
  };
  const euFaco = (i: ItemDia) => {
    if (!eu) return;
    if (i.tipo === 'tarefa') updateTask(i.id, { workspaceId: eu.id });
    else marcar(rotina(i.id), { pessoa: eu.id });
  };
  const abrir = (i: ItemDia) => (i.tipo === 'vacina' ? navegar(`/pets/${i.id}`) : setAberta(i));

  const linha = (i: ItemDia) => (
    <div className="hora" key={`${i.tipo}-${i.id}-${i.titulo}`}>
      <span className={i.atrasadoDesde ? 'num alerta' : 'num'}>{i.atrasadoDesde ? dataDoAtraso(i.atrasadoDesde) : i.hora ?? 'hoje'}</span>
      <Linha titulo={i.titulo} meta={i.atrasadoDesde ? `Atrasada. ${i.meta}` : i.meta} feito={i.feito} aoAbrir={() => abrir(i)}
        aoMarcar={i.tipo === 'vacina' ? undefined : () => marcarItem(i)}
        lado={i.semDono ? <button type="button" className="botao contorno" onClick={() => euFaco(i)}>Eu faço</button> : undefined} />
    </div>
  );
  const atalho = (para: string, titulo: string, meta: string) => (
    <div className="hora"><span />
      <Link className="linha" to={para}><span className="linha-texto"><span className="linha-titulo">{titulo}</span><span className="linha-meta">{meta}</span></span><ChevronRight size={20} aria-hidden /></Link>
    </div>
  );

  return (
    <Pagina titulo={dataFalada(agora)} sub={coisas(faltam)} acao={<BotaoMais rotulo="Nova tarefa" aoTocar={() => setAberta({ tipo: 'nova' })} />}>
      <div className="colunas">
        <div>
          {destaque && (
            <section className="destaque" aria-label={destaque.rotulo}>
              <button type="button" className="destaque-texto" onClick={() => abrir(destaque.item)}>{destaque.rotulo}<strong>{destaque.item.titulo}</strong>{destaque.item.meta}</button>
              <button type="button" className="botao" onClick={() => marcarItem(destaque.item)}>Feito</button>
            </section>
          )}
          <section aria-label="O dia">
            {itens.filter((i) => i !== destaque?.item).map(linha)}
            {compras > 0 && atalho('/compras', 'Lista de compras', compras === 1 ? '1 item' : `${compras} itens`)}
            {contas.faltam > 0 && atalho('/financas', 'Contas do mês', `${contas.faltam === 1 ? 'Falta 1' : `Faltam ${contas.faltam}`}, ${reais(contas.faltaPagar)}`)}
            {itens.length === 0 && <Vazio>Nada marcado para hoje. O que você criar com dia, hora ou repetição aparece aqui.</Vazio>}
          </section>
          {semData.length > 0 && (
            <Secao titulo="Sem dia marcado" lado={<Link to="/tarefas">Ver todas</Link>}>
              {semData.slice(0, 5).map((t) => (
                <Linha key={t.id} titulo={t.title} meta={nomeDe(t.workspaceId) ?? 'Sem responsável'} feito={false} aoMarcar={() => toggleTask(t.id)}
                  aoAbrir={() => setAberta({ tipo: 'tarefa', id: t.id })}
                  lado={nomeDe(t.workspaceId) ? undefined : <button type="button" className="botao contorno" onClick={() => eu && updateTask(t.id, { workspaceId: eu.id })}>Eu faço</button>} />
              ))}
            </Secao>
          )}
        </div>
        <aside>
          {proximos.length > 0 && (
            <Secao titulo="Próximos dias" lado={<Link to="/agenda">Agenda</Link>}>
              {proximos.slice(0, 5).map((e) => (
                <Linha key={e.id} titulo={e.title} meta={nomeDe(e.owner) ?? todos()} aoAbrir={() => setAberta({ tipo: 'evento', id: e.id })}
                  lado={<span className="num">{dataPerto(e.date)}{e.time && ` ${e.time}`}</span>} />
              ))}
            </Secao>
          )}
          {(contas.renda > 0 || contas.despesas > 0) && (
            <Secao titulo="Finanças" nevoa lado={<Link to="/financas">Abrir</Link>}>
              <div className="rotulo">Saldo projetado livre</div>
              <div className={contas.livre < 0 ? 'saldo alerta' : 'saldo'}>{reais(contas.livre)}</div>
              <div className="total menor"><span>Entra</span><span className="num">{reais(contas.renda)}</span></div>
              <div className="total menor"><span>Sai</span><span className="num">{reais(contas.despesas)}</span></div>
            </Secao>
          )}
          {metas.length > 0 && (
            <Secao titulo="Metas" lado={<Link to="/metas">Ver todas</Link>}>
              {metas.slice(0, 3).map((m) => (
                <div className="linha" key={m.id}><div className="linha-texto"><span className="linha-titulo">{m.title}</span><Barra pct={m.progress} nome={m.title} /></div><span className="num">{m.progress}%</span></div>
              ))}
            </Secao>
          )}
        </aside>
      </div>
      {aberta?.tipo === 'nova' && <FolhaTarefa data={hoje} fechar={() => setAberta(null)} />}
      {aberta?.tipo === 'tarefa' && <FolhaTarefa tarefa={tasks.find((t) => t.id === aberta.id)} fechar={() => setAberta(null)} />}
      {aberta?.tipo === 'rotina' && <FolhaTarefa rotina={rotina(aberta.id)} fechar={() => setAberta(null)} />}
      {aberta?.tipo === 'evento' && <FolhaEvento evento={events.find((e) => e.id === aberta.id)} fechar={() => setAberta(null)} />}
    </Pagina>
  );
}
