import { create } from 'zustand';
import { banco, ouvir } from '@/lib/banco';
import type { Task } from '@/types';

type Dados = Omit<Task, 'id' | 'createdAt'>;

interface TaskState {
  tasks: Task[];
  fetchTasks: () => Promise<void>;
  addTask: (task: Dados) => Promise<void>;
  updateTask: (id: string, mudanca: Partial<Dados>) => Promise<void>;
  toggleTask: (id: string) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  subscribeRealtime: () => () => void;
}

const COLUNAS: Record<keyof Dados, string> = {
  workspaceId: 'workspace_id', title: 'title', description: 'description', status: 'status', priority: 'priority',
  dueDate: 'due_date', dueTime: 'due_time',
};
const paraBanco = (d: Partial<Dados>) =>
  Object.fromEntries((Object.keys(d) as (keyof Dados)[]).map((c) => [COLUNAS[c], d[c] || null]));

export const useTaskStore = create<TaskState>((set, get) => ({
  tasks: [],

  fetchTasks: async () => {
    const { data, error } = await banco.from('tasks').select('*').order('created_at', { ascending: false });
    if (error) return;
    set({
      tasks: data.map((t: any): Task => ({
        id: t.id,
        workspaceId: t.workspace_id,
        title: t.title,
        description: t.description ?? undefined,
        status: t.status,
        priority: t.priority,
        dueDate: t.due_date ?? undefined,
        dueTime: t.due_time ?? undefined,
        createdAt: t.created_at,
      })),
    });
  },

  addTask: async (dados) => {
    const task: Task = { ...dados, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
    set((s) => ({ tasks: [task, ...s.tasks] }));
    await banco.from('tasks').insert({ ...paraBanco(dados), id: task.id, created_at: task.createdAt });
  },

  updateTask: async (id, mudanca) => {
    set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...mudanca } : t)) }));
    await banco.from('tasks').update(paraBanco(mudanca)).eq('id', id);
  },

  toggleTask: async (id) => {
    const task = get().tasks.find((t) => t.id === id);
    if (task) await get().updateTask(id, { status: task.status === 'done' ? 'pending' : 'done' });
  },

  deleteTask: async (id) => {
    set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }));
    await banco.from('tasks').delete().eq('id', id);
  },

  subscribeRealtime: () => ouvir(['tasks'], () => get().fetchTasks()),
}));
