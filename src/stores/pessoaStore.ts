import { create } from 'zustand';
import { api } from '@/lib/banco';
import type { PessoaId } from '@/stores/rotinaStore';

export interface Pessoa { id: PessoaId; nome: string; inicial: string }
type Situacao = 'abrindo' | 'escolher' | 'pronto' | 'sem-conexao';

interface PessoaState {
    situacao: Situacao;
    eu: Pessoa | null;
    pessoas: Pessoa[];
  /** De quem são as compras de terceiros no cartão, se a casa disser. */
  terceiro: string;
    carregar: () => Promise<void>;
    /** Este aparelho passa a ser desta pessoa; o servidor guarda. */
    entrar: (id: PessoaId) => Promise<void>;
}

export const usePessoaStore = create<PessoaState>((set) => ({
    situacao: 'abrindo',
    eu: null,
    pessoas: [],
  terceiro: '',
    carregar: async () => {
        const { data, error } = await api.ler('eu');
        if (error) return set({ situacao: 'sem-conexao' });
        set({ eu: data.eu, pessoas: data.pessoas, terceiro: data.terceiro, situacao: data.eu ? 'pronto' : 'escolher' });
    },
    entrar: async (id) => {
        const { data, error } = await api.trocar('eu', { pessoa_id: id });
        if (error) return set({ situacao: 'sem-conexao' });
        set({ eu: data.eu, situacao: 'pronto' });
    },
}));
