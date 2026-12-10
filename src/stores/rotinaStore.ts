import { create } from 'zustand';
import { banco, ouvir } from '@/lib/banco';
import { hojeLocal, periodo, type Frequencia } from '@/lib/datas';

export type PessoaId = 'user1' | 'user2';
/** Tarefa que volta todo dia, semana ou mês. `pessoa` é quem costuma fazer. */
export interface Rotina {
  id: string; titulo: string; freq: Frequencia; pessoa: PessoaId | null;
  /** Dia da semana (0 = domingo) na semanal, dia do mês na mensal. Sem dia, vale a semana ou o mês todo. */
  dia: number | null;
  hora: string | null;
}
/** O que aconteceu com a rotina num período. `data` é o dia em que foi feita ou, na mensal ainda por
 *  fazer, o dia combinado. `pessoa` é quem faz desta vez. */
export interface Registro { rotina_id: string; periodo: string; feita: boolean; data: string | null; pessoa: PessoaId | null }

interface RotinaState {
    rotinas: Rotina[];
    registros: Registro[];
    carregar: () => Promise<void>;
    criar: (r: Omit<Rotina, 'id'>) => Promise<void>;
    editar: (id: string, r: Partial<Omit<Rotina, 'id'>>) => Promise<void>;
    excluir: (id: string) => Promise<void>;
    /** O registro da rotina no período de agora (ou um vazio). */
    atual: (r: Rotina) => Registro;
    marcar: (r: Rotina, mudanca: Partial<Pick<Registro, 'feita' | 'data' | 'pessoa'>>) => Promise<void>;
    /** Marca ou desmarca a rotina no período de agora. */
  alternar: (r: Rotina) => Promise<void>;
  subscribeRealtime: () => () => void;
}

export const useRotinaStore = create<RotinaState>((set, get) => ({
    rotinas: [],
    registros: [],

    carregar: async () => {
        const periodos = (['diaria', 'semanal', 'mensal'] as const).map((f) => periodo(f));
        const [rotinas, registros] = await Promise.all([
            banco.from('rotinas').select('*').order('criado_em'),
            banco.from('rotina_registros').select('*').in('periodo', periodos),
        ]);
        if (!rotinas.error) set({ rotinas: rotinas.data });
        if (!registros.error) set({ registros: registros.data });
    },

    criar: async (r) => {
        const rotina = { ...r, id: crypto.randomUUID() };
        set((s) => ({ rotinas: [...s.rotinas, rotina] }));
        await banco.from('rotinas').insert(rotina);
    },
    editar: async (id, r) => {
        set((s) => ({ rotinas: s.rotinas.map((x) => (x.id === id ? { ...x, ...r } : x)) }));
        await banco.from('rotinas').update(r).eq('id', id);
    },
    excluir: async (id) => {
        set((s) => ({ rotinas: s.rotinas.filter((x) => x.id !== id) }));
        await banco.from('rotinas').delete().eq('id', id);
    },

    atual: (r) => {
        const p = periodo(r.freq);
        return get().registros.find((x) => x.rotina_id === r.id && x.periodo === p)
            ?? { rotina_id: r.id, periodo: p, feita: false, data: null, pessoa: r.pessoa };
    },
    marcar: async (r, mudanca) => {
        const registro = { ...get().atual(r), ...mudanca };
        set((s) => ({
            registros: [...s.registros.filter((x) => !(x.rotina_id === r.id && x.periodo === registro.periodo)), registro],
        }));
        await banco.from('rotina_registros').upsert(registro);
    },

    alternar: (r) => {
    const feita = !get().atual(r).feita;
    return get().marcar(r, { feita, data: feita || (r.freq === 'mensal' && r.dia === null) ? hojeLocal() : null });
  },

  subscribeRealtime: () => ouvir(['rotinas', 'rotina_registros'], () => get().carregar()),
}));
