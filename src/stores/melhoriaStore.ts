import { create } from 'zustand';
import { banco, ouvir } from '@/lib/banco';

export type TipoMelhoria = 'comprar' | 'fazer' | 'construir';
export interface Melhoria { id: string; titulo: string; tipo: TipoMelhoria; nota: string | null; feita: boolean }

interface MelhoriaState {
    melhorias: Melhoria[];
    carregar: () => Promise<void>;
    criar: (m: Pick<Melhoria, 'titulo' | 'tipo' | 'nota'>) => Promise<void>;
    editar: (id: string, m: Partial<Omit<Melhoria, 'id'>>) => Promise<void>;
    excluir: (id: string) => Promise<void>;
    subscribeRealtime: () => () => void;
}

export const useMelhoriaStore = create<MelhoriaState>((set, get) => ({
    melhorias: [],
    carregar: async () => {
        const { data, error } = await banco.from('melhorias').select('*').order('criado_em', { ascending: false });
        if (!error) set({ melhorias: data });
    },
    criar: async (m) => {
        const nova = { ...m, id: crypto.randomUUID(), feita: false };
        set((s) => ({ melhorias: [nova, ...s.melhorias] }));
        await banco.from('melhorias').insert(nova);
    },
    editar: async (id, m) => {
        set((s) => ({ melhorias: s.melhorias.map((x) => (x.id === id ? { ...x, ...m } : x)) }));
        await banco.from('melhorias').update(m).eq('id', id);
    },
    excluir: async (id) => {
        set((s) => ({ melhorias: s.melhorias.filter((x) => x.id !== id) }));
        await banco.from('melhorias').delete().eq('id', id);
    },
    subscribeRealtime: () => ouvir(['melhorias'], () => get().carregar()),
}));
