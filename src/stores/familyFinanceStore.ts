import { create } from 'zustand';
import { banco, ouvir } from '@/lib/banco';

export interface Entrada {
    id: string;
    name: string;
    value: number;
    isFixed: boolean;
}

export interface FixoItem {
    id: string;
    name: string;
    value: number;
    isFixed: boolean;
    paid: boolean;
}

export interface ParcelamentoItem {
    id: string;
    name: string;
    value: number;
    type: 'debito' | 'credito' | 'parcelamento' | 'assinatura';
    congelado: boolean;
    progresso: string;
    deTerceiros: boolean;
    paid?: boolean;
    startMonth?: string;
}

export interface DividaItem {
    id: string;
    name: string;
    total: number;
    desc: string;
    paid?: boolean;
}

export interface ProblemaItem {
    id: string;
    name: string;
    total: number;
    desc: string;
    encerraEm: string;
    status: string;
    paid?: boolean;
}

export interface FamilyFinanceState {
    currentMonth: string;
    entradas: Entrada[];
    fixoMensal: FixoItem[];
    creditos: ParcelamentoItem[];
    dividasUser1: DividaItem[];
    dividasUser2: DividaItem[];
    problemas: ProblemaItem[];
    isLoading: boolean;

    fetchAll: () => Promise<void>;

    addEntrada: (item: Omit<Entrada, 'id'>) => Promise<void>;
    updateEntrada: (id: string, item: Partial<Entrada>) => Promise<void>;
    removeEntrada: (id: string) => Promise<void>;

    addFixo: (item: Omit<FixoItem, 'id' | 'paid'>) => Promise<void>;
    updateFixo: (id: string, item: Partial<FixoItem>) => Promise<void>;
    removeFixo: (id: string) => Promise<void>;
    toggleFixoPaid: (id: string) => Promise<void>;

    addCredito: (item: Omit<ParcelamentoItem, 'id'>) => Promise<void>;
    updateCredito: (id: string, item: Partial<ParcelamentoItem>) => Promise<void>;
    removeCredito: (id: string) => Promise<void>;
    toggleCongelado: (id: string) => Promise<void>;
    toggleCreditoPaid: (id: string) => Promise<void>;

    addDividaUser1: (item: Omit<DividaItem, 'id'>) => Promise<void>;
    updateDividaUser1: (id: string, item: Partial<DividaItem>) => Promise<void>;
    removeDividaUser1: (id: string) => Promise<void>;
    toggleDividaUser1Paid: (id: string) => Promise<void>;

    addDividaUser2: (item: Omit<DividaItem, 'id'>) => Promise<void>;
    updateDividaUser2: (id: string, item: Partial<DividaItem>) => Promise<void>;
    removeDividaUser2: (id: string) => Promise<void>;
    toggleDividaUser2Paid: (id: string) => Promise<void>;

    addProblema: (item: Omit<ProblemaItem, 'id'>) => Promise<void>;
    updateProblema: (id: string, item: Partial<ProblemaItem>) => Promise<void>;
    removeProblema: (id: string) => Promise<void>;
    toggleProblemaPaid: (id: string) => Promise<void>;

    subscribeRealtime: () => () => void;
}

const generateId = () => Math.random().toString(36).substring(2, 9);

const getCurrentMonthStr = () => {
    const d = new Date();
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    return `${m}-${d.getFullYear()}`;
};

// ───────────────────────────────────────────
// Dívidas: a mesma gravação para as duas pessoas
// ───────────────────────────────────────────
const upsertDivida = async (id: string, data: Omit<DividaItem, 'id'>, owner: string) => {
    await banco.from('family_finance_dividas').upsert({
        id,
        name: data.name,
        total: data.total,
        descricao: data.desc,
        owner,
        paid: data.paid || false,
    });
};

export const useFamilyFinanceStore = create<FamilyFinanceState>((set, get) => ({
    currentMonth: getCurrentMonthStr(),
    entradas: [],
    fixoMensal: [],
    creditos: [],
    dividasUser1: [],
    dividasUser2: [],
    problemas: [],
    isLoading: false,

    fetchAll: async () => {
        set({ isLoading: true });

        const [stateRes, entRes, fixRes, credRes, divRes, probRes] = await Promise.all([
            banco.from('family_finance_state').select('*').eq('id', 'singleton').single(),
            banco.from('family_finance_entradas').select('*'),
            banco.from('family_finance_fixos').select('*'),
            banco.from('family_finance_creditos').select('*'),
            banco.from('family_finance_dividas').select('*'),
            banco.from('family_finance_problemas').select('*'),
        ]);

        const updates: Partial<FamilyFinanceState> = {};

        if (stateRes.data) {
            updates.currentMonth = stateRes.data.current_month;
        }

        if (!entRes.error && entRes.data) {
            updates.entradas = entRes.data.map((e: any) => ({
                id: e.id, name: e.name, value: parseFloat(e.value), isFixed: e.is_fixed,
            }));
        }

        if (!fixRes.error && fixRes.data) {
            updates.fixoMensal = fixRes.data.map((f: any) => ({
                id: f.id, name: f.name, value: parseFloat(f.value), isFixed: f.is_fixed, paid: f.paid,
            }));
        }

        if (!credRes.error && credRes.data) {
            updates.creditos = credRes.data.map((c: any) => ({
                id: c.id, name: c.name, value: parseFloat(c.value), type: c.type,
                congelado: c.congelado, progresso: c.progresso || '', deTerceiros: c.de_terceiros,
                paid: c.paid, startMonth: c.start_month,
            }));
        }

        if (!divRes.error && divRes.data) {
            updates.dividasUser1 = divRes.data
                .filter((d: any) => d.owner === 'user1')
                .map((d: any) => ({ id: d.id, name: d.name, total: parseFloat(d.total), desc: d.descricao || '', paid: d.paid }));
            updates.dividasUser2 = divRes.data
                .filter((d: any) => d.owner === 'user2')
                .map((d: any) => ({ id: d.id, name: d.name, total: parseFloat(d.total), desc: d.descricao || '', paid: d.paid }));
        }

        if (!probRes.error && probRes.data) {
            updates.problemas = probRes.data.map((p: any) => ({
                id: p.id, name: p.name, total: parseFloat(p.total), desc: p.descricao || '',
                encerraEm: p.encerra_em || '', status: p.status || '', paid: p.paid,
            }));
        }

        set({ ...updates, isLoading: false });
    },

    // ── ENTRADAS ──
    addEntrada: async (item) => {
        const id = generateId();
        set((s) => ({ entradas: [...s.entradas, { ...item, id }] }));
        await banco.from('family_finance_entradas').insert({ id, name: item.name, value: item.value, is_fixed: item.isFixed });
    },
    updateEntrada: async (id, item) => {
        set((s) => ({ entradas: s.entradas.map(e => e.id === id ? { ...e, ...item } : e) }));
        const db: any = {};
        if (item.name !== undefined) db.name = item.name;
        if (item.value !== undefined) db.value = item.value;
        if (item.isFixed !== undefined) db.is_fixed = item.isFixed;
        if (Object.keys(db).length > 0) await banco.from('family_finance_entradas').update(db).eq('id', id);
    },
    removeEntrada: async (id) => {
        set((s) => ({ entradas: s.entradas.filter(e => e.id !== id) }));
        await banco.from('family_finance_entradas').delete().eq('id', id);
    },

    // ── FIXO MENSAL ──
    addFixo: async (item) => {
        const id = generateId();
        set((s) => ({ fixoMensal: [...s.fixoMensal, { ...item, paid: false, id }] }));
        await banco.from('family_finance_fixos').insert({ id, name: item.name, value: item.value, is_fixed: item.isFixed, paid: false });
    },
    updateFixo: async (id, item) => {
        set((s) => ({ fixoMensal: s.fixoMensal.map(f => f.id === id ? { ...f, ...item } : f) }));
        const db: any = {};
        if (item.name !== undefined) db.name = item.name;
        if (item.value !== undefined) db.value = item.value;
        if (item.isFixed !== undefined) db.is_fixed = item.isFixed;
        if (item.paid !== undefined) db.paid = item.paid;
        if (Object.keys(db).length > 0) await banco.from('family_finance_fixos').update(db).eq('id', id);
    },
    removeFixo: async (id) => {
        set((s) => ({ fixoMensal: s.fixoMensal.filter(f => f.id !== id) }));
        await banco.from('family_finance_fixos').delete().eq('id', id);
    },
    toggleFixoPaid: async (id) => {
        const item = get().fixoMensal.find(f => f.id === id);
        if (!item) return;
        const newPaid = !item.paid;
        set((s) => ({ fixoMensal: s.fixoMensal.map(f => f.id === id ? { ...f, paid: newPaid } : f) }));
        await banco.from('family_finance_fixos').update({ paid: newPaid }).eq('id', id);
    },

    // ── CRÉDITOS / PARCELAMENTOS ──
    addCredito: async (item) => {
        const id = generateId();
        set((s) => ({ creditos: [...s.creditos, { ...item, paid: false, id }] }));
        await banco.from('family_finance_creditos').insert({
            id, name: item.name, value: item.value, type: item.type,
            congelado: item.congelado, progresso: item.progresso, de_terceiros: item.deTerceiros,
            paid: false, start_month: item.startMonth || null,
        });
    },
    updateCredito: async (id, item) => {
        set((s) => ({ creditos: s.creditos.map(c => c.id === id ? { ...c, ...item } : c) }));
        const db: any = {};
        if (item.name !== undefined) db.name = item.name;
        if (item.value !== undefined) db.value = item.value;
        if (item.type !== undefined) db.type = item.type;
        if (item.congelado !== undefined) db.congelado = item.congelado;
        if (item.progresso !== undefined) db.progresso = item.progresso;
        if (item.deTerceiros !== undefined) db.de_terceiros = item.deTerceiros;
        if (item.paid !== undefined) db.paid = item.paid;
        if (item.startMonth !== undefined) db.start_month = item.startMonth;
        if (Object.keys(db).length > 0) await banco.from('family_finance_creditos').update(db).eq('id', id);
    },
    removeCredito: async (id) => {
        set((s) => ({ creditos: s.creditos.filter(c => c.id !== id) }));
        await banco.from('family_finance_creditos').delete().eq('id', id);
    },
    toggleCongelado: async (id) => {
        const item = get().creditos.find(c => c.id === id);
        if (!item) return;
        const newVal = !item.congelado;
        set((s) => ({ creditos: s.creditos.map(c => c.id === id ? { ...c, congelado: newVal } : c) }));
        await banco.from('family_finance_creditos').update({ congelado: newVal }).eq('id', id);
    },
    toggleCreditoPaid: async (id) => {
        const item = get().creditos.find(c => c.id === id);
        if (!item) return;
        const newPaid = !item.paid;
        set((s) => ({ creditos: s.creditos.map(c => c.id === id ? { ...c, paid: newPaid } : c) }));
        await banco.from('family_finance_creditos').update({ paid: newPaid }).eq('id', id);
    },

    // ── DÍVIDAS DE user1 ──
    addDividaUser1: async (item) => {
        const id = generateId();
        set((s) => ({ dividasUser1: [...s.dividasUser1, { ...item, paid: false, id }] }));
        await upsertDivida(id, { ...item, paid: false }, 'user1');
    },
    updateDividaUser1: async (id, item) => {
        set((s) => ({ dividasUser1: s.dividasUser1.map(d => d.id === id ? { ...d, ...item } : d) }));
        const db: any = {};
        if (item.name !== undefined) db.name = item.name;
        if (item.total !== undefined) db.total = item.total;
        if (item.desc !== undefined) db.descricao = item.desc;
        if (item.paid !== undefined) db.paid = item.paid;
        if (Object.keys(db).length > 0) await banco.from('family_finance_dividas').update(db).eq('id', id);
    },
    removeDividaUser1: async (id) => {
        set((s) => ({ dividasUser1: s.dividasUser1.filter(d => d.id !== id) }));
        await banco.from('family_finance_dividas').delete().eq('id', id);
    },
    toggleDividaUser1Paid: async (id) => {
        const item = get().dividasUser1.find(d => d.id === id);
        if (!item) return;
        const newPaid = !item.paid;
        set((s) => ({ dividasUser1: s.dividasUser1.map(d => d.id === id ? { ...d, paid: newPaid } : d) }));
        await banco.from('family_finance_dividas').update({ paid: newPaid }).eq('id', id);
    },

    // ── DÍVIDAS DE user2 ──
    addDividaUser2: async (item) => {
        const id = generateId();
        set((s) => ({ dividasUser2: [...s.dividasUser2, { ...item, paid: false, id }] }));
        await upsertDivida(id, { ...item, paid: false }, 'user2');
    },
    updateDividaUser2: async (id, item) => {
        set((s) => ({ dividasUser2: s.dividasUser2.map(d => d.id === id ? { ...d, ...item } : d) }));
        const db: any = {};
        if (item.name !== undefined) db.name = item.name;
        if (item.total !== undefined) db.total = item.total;
        if (item.desc !== undefined) db.descricao = item.desc;
        if (item.paid !== undefined) db.paid = item.paid;
        if (Object.keys(db).length > 0) await banco.from('family_finance_dividas').update(db).eq('id', id);
    },
    removeDividaUser2: async (id) => {
        set((s) => ({ dividasUser2: s.dividasUser2.filter(d => d.id !== id) }));
        await banco.from('family_finance_dividas').delete().eq('id', id);
    },
    toggleDividaUser2Paid: async (id) => {
        const item = get().dividasUser2.find(d => d.id === id);
        if (!item) return;
        const newPaid = !item.paid;
        set((s) => ({ dividasUser2: s.dividasUser2.map(d => d.id === id ? { ...d, paid: newPaid } : d) }));
        await banco.from('family_finance_dividas').update({ paid: newPaid }).eq('id', id);
    },

    // ── PROBLEMAS ──
    addProblema: async (item) => {
        const id = generateId();
        set((s) => ({ problemas: [...s.problemas, { ...item, paid: false, id }] }));
        await banco.from('family_finance_problemas').insert({
            id, name: item.name, total: item.total, descricao: item.desc,
            encerra_em: item.encerraEm, status: item.status, paid: false,
        });
    },
    updateProblema: async (id, item) => {
        set((s) => ({ problemas: s.problemas.map(p => p.id === id ? { ...p, ...item } : p) }));
        const db: any = {};
        if (item.name !== undefined) db.name = item.name;
        if (item.total !== undefined) db.total = item.total;
        if (item.desc !== undefined) db.descricao = item.desc;
        if (item.encerraEm !== undefined) db.encerra_em = item.encerraEm;
        if (item.status !== undefined) db.status = item.status;
        if (item.paid !== undefined) db.paid = item.paid;
        if (Object.keys(db).length > 0) await banco.from('family_finance_problemas').update(db).eq('id', id);
    },
    removeProblema: async (id) => {
        set((s) => ({ problemas: s.problemas.filter(p => p.id !== id) }));
        await banco.from('family_finance_problemas').delete().eq('id', id);
    },
    toggleProblemaPaid: async (id) => {
        const item = get().problemas.find(p => p.id === id);
        if (!item) return;
        const newPaid = !item.paid;
        set((s) => ({ problemas: s.problemas.map(p => p.id === id ? { ...p, paid: newPaid } : p) }));
        await banco.from('family_finance_problemas').update({ paid: newPaid }).eq('id', id);
    },

    // ── REALTIME ──
    subscribeRealtime: () => ouvir(['family_finance_state', 'family_finance_entradas', 'family_finance_fixos', 'family_finance_creditos', 'family_finance_dividas', 'family_finance_problemas'], () => get().fetchAll()),
}));
