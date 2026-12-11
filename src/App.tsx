import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Aviso } from '@/components/Aviso';
import { Entrada } from '@/components/Entrada';
import { Navegacao } from '@/components/Navegacao';
import { Agenda } from '@/pages/Agenda';
import { Casa, Mais } from '@/pages/Casa';
import { Compras } from '@/pages/Compras';
import { Documentos } from '@/pages/Documentos';
import { Financas } from '@/pages/Financas';
import { Hoje } from '@/pages/Hoje';
import { Melhorias } from '@/pages/Melhorias';
import { Metas } from '@/pages/Metas';
import { Pets } from '@/pages/Pets';
import { Tarefas } from '@/pages/Tarefas';
import { conectar } from '@/lib/banco';
import { useCalendarCommentsStore } from '@/stores/calendarCommentsStore';
import { useCalendarStore } from '@/stores/calendarStore';
import { useDocStore } from '@/stores/docStore';
import { useFamilyFinanceStore } from '@/stores/familyFinanceStore';
import { useGoalStore } from '@/stores/goalStore';
import { useMelhoriaStore } from '@/stores/melhoriaStore';
import { usePessoaStore } from '@/stores/pessoaStore';
import { usePetStore } from '@/stores/petStore';
import { useRotinaStore } from '@/stores/rotinaStore';
import { useShoppingStore } from '@/stores/shoppingStore';
import { useTaskStore } from '@/stores/taskStore';

// Lê tudo uma vez, assina as mudanças e abre o tempo real. Devolve o desligar.
function ligarDados() {
    const tarefas = useTaskStore.getState(), compras = useShoppingStore.getState(), eventos = useCalendarStore.getState();
    const comentarios = useCalendarCommentsStore.getState(), metas = useGoalStore.getState(), pets = usePetStore.getState();
    const financas = useFamilyFinanceStore.getState(), docs = useDocStore.getState();
    const rotinas = useRotinaStore.getState(), melhorias = useMelhoriaStore.getState();

    const lojas = [
        [tarefas.fetchTasks, tarefas], [compras.fetchData, compras], [eventos.fetchEvents, eventos],
        [comentarios.fetchComments, comentarios], [metas.fetchGoals, metas], [pets.fetchPets, pets],
        [financas.fetchAll, financas], [docs.loadDocuments, docs], [rotinas.carregar, rotinas], [melhorias.carregar, melhorias],
    ] as const;
    const desligar = lojas.map(([ler, loja]) => { ler(); return loja.subscribeRealtime(); });
    desligar.push(conectar());
    return () => desligar.forEach((f) => f());
}

/** Trocar de tela começa do topo, não de onde a anterior estava rolada. */
function NoTopo() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]); // com chaves: no Chrome novo scrollTo devolve uma Promise, e o React a chamaria como limpeza
  return null;
}

export default function App() {
    const { situacao, carregar } = usePessoaStore();

    useEffect(() => { carregar(); }, [carregar]);
    useEffect(() => (situacao === 'pronto' ? ligarDados() : undefined), [situacao]);

    if (situacao !== 'pronto') return <Entrada />;
    return (
        <BrowserRouter>
      <NoTopo />
      <div className="moldura">
        <Navegacao />
        <div className="painel">
          <Routes>
            <Route path="/" element={<Hoje />} />
            <Route path="/tarefas" element={<Tarefas />} />
            <Route path="/agenda" element={<Agenda />} />
            <Route path="/compras" element={<Compras />} />
            <Route path="/financas" element={<Financas />} />
            <Route path="/pets/:id?" element={<Pets />} />
            <Route path="/metas" element={<Metas />} />
            <Route path="/melhorias" element={<Melhorias />} />
            <Route path="/documentos" element={<Documentos />} />
            <Route path="/mais" element={<Mais />} />
            <Route path="/casa" element={<Casa />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </div>
      <Aviso />
    </BrowserRouter>
    );
}
