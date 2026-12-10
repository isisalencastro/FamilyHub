import { create } from 'zustand';
import { banco, ouvir } from '@/lib/banco';

export interface ShoppingItem {
    id: string;
    name: string;
    note?: string;
    categoryId: string;
    completed: boolean;
    quantity: number;
    priority: 'normal' | 'high';
    assignedTo?: 'user2' | 'user1';
    addedAt: string;
    completedBy?: string;
}

export interface ShoppingCategory {
    id: string;
    name: string;
}

interface ShoppingState {
    categories: ShoppingCategory[];
    items: ShoppingItem[];
    isLoading: boolean;
    fetchData: () => Promise<void>;
    addCategory: (name: string) => Promise<void>;
    renameCategory: (id: string, name: string) => Promise<void>;
    removeCategory: (id: string) => Promise<void>;
    addItem: (item: Omit<ShoppingItem, 'id' | 'addedAt' | 'completed' | 'quantity'> & { quantity?: number }) => Promise<void>;
    updateItem: (id: string, data: Pick<ShoppingItem, 'name' | 'note' | 'categoryId' | 'priority' | 'assignedTo'>) => Promise<void>;
    removeItem: (id: string) => Promise<void>;
    toggleItem: (id: string, completedBy?: string) => Promise<void>;
    updateItemQuantity: (id: string, quantity: number) => Promise<void>;
    clearCompleted: () => Promise<void>;
    subscribeRealtime: () => () => void;
}

const mapItemFromDB = (row: any): ShoppingItem => ({
    id: row.id,
    name: row.name,
    note: row.note,
    categoryId: row.category_id,
    completed: row.completed,
    quantity: row.quantity,
    priority: row.priority,
    assignedTo: row.assigned_to,
    addedAt: row.added_at,
    completedBy: row.completed_by,
});

const mapCategoryFromDB = (row: any): ShoppingCategory => ({
    id: row.id,
    name: row.name,
});

export const useShoppingStore = create<ShoppingState>((set, get) => ({
    categories: [],
    items: [],
    isLoading: false,

    fetchData: async () => {
        set({ isLoading: true });

        const [catRes, itemRes] = await Promise.all([
            banco.from('shopping_categories').select('*').order('created_at'),
            banco.from('shopping_items').select('*').order('added_at'),
        ]);

        if (!catRes.error && catRes.data) {
            set({ categories: catRes.data.map(mapCategoryFromDB) });
        }
        if (!itemRes.error && itemRes.data) {
            set({ items: itemRes.data.map(mapItemFromDB) });
        }
        set({ isLoading: false });
    },

    addCategory: async (name) => {
        const cat: ShoppingCategory = { id: `cat-${crypto.randomUUID()}`, name };
        set((state) => ({ categories: [...state.categories, cat] }));
        await banco.from('shopping_categories').insert(cat);
    },

    renameCategory: async (id, name) => {
        set((state) => ({ categories: state.categories.map((c) => (c.id === id ? { ...c, name } : c)) }));
        await banco.from('shopping_categories').update({ name }).eq('id', id);
    },

    removeCategory: async (id) => {
        set((state) => ({
            categories: state.categories.filter((c) => c.id !== id),
            items: state.items.filter((i) => i.categoryId !== id),
        }));

        await banco.from('shopping_items').delete().eq('category_id', id);
        await banco.from('shopping_categories').delete().eq('id', id);
    },

    addItem: async (item) => {
        const id = `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const newItem: ShoppingItem = {
            ...item,
            id,
            completed: false,
            quantity: item.quantity ?? 1,
            addedAt: new Date().toISOString(),
        };

        set((state) => ({ items: [...state.items, newItem] }));

        await banco.from('shopping_items').insert({
            id: newItem.id,
            name: newItem.name,
            note: newItem.note || null,
            category_id: newItem.categoryId,
            completed: false,
            quantity: newItem.quantity,
            priority: newItem.priority,
            assigned_to: newItem.assignedTo || null,
            added_at: newItem.addedAt,
            completed_by: null,
        });
    },

    updateItem: async (id, data) => {
        set((state) => ({ items: state.items.map((i) => (i.id === id ? { ...i, ...data } : i)) }));
        await banco.from('shopping_items').update({
            name: data.name,
            note: data.note || null,
            category_id: data.categoryId,
            priority: data.priority,
            assigned_to: data.assignedTo || null,
        }).eq('id', id);
    },

    removeItem: async (id) => {
        set((state) => ({ items: state.items.filter((i) => i.id !== id) }));

        await banco.from('shopping_items').delete().eq('id', id);
    },

    toggleItem: async (id, completedBy) => {
        const item = get().items.find((i) => i.id === id);
        if (!item) return;

        const newCompleted = !item.completed;
        const newCompletedBy = newCompleted ? completedBy : undefined;

        set((state) => ({
            items: state.items.map((i) =>
                i.id === id ? { ...i, completed: newCompleted, completedBy: newCompletedBy } : i
            ),
        }));

        await banco.from('shopping_items').update({
            completed: newCompleted,
            completed_by: newCompletedBy || null,
        }).eq('id', id);
    },

    updateItemQuantity: async (id, quantity) => {
        const newQty = Math.max(1, quantity);
        set((state) => ({
            items: state.items.map((i) => (i.id === id ? { ...i, quantity: newQty } : i)),
        }));

        await banco.from('shopping_items').update({ quantity: newQty }).eq('id', id);
    },

    clearCompleted: async () => {
        const completedIds = get().items.filter((i) => i.completed).map((i) => i.id);
        set((state) => ({ items: state.items.filter((i) => !i.completed) }));

        if (completedIds.length > 0) {
            await banco.from('shopping_items').delete().in('id', completedIds);
        }
    },

    subscribeRealtime: () => ouvir(['shopping_items', 'shopping_categories'], () => get().fetchData()),
}));
