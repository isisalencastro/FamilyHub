import { create } from 'zustand';
import { banco, ouvir } from '@/lib/banco';

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  date: string; // AAAA-MM-DD
  time?: string; // HH:mm
  owner: 'user2' | 'user1' | 'both';
  feito: boolean;
}
type Dados = Omit<CalendarEvent, 'id'>;

interface CalendarState {
  events: CalendarEvent[];
  fetchEvents: () => Promise<void>;
  addEvent: (event: Dados) => Promise<void>;
  updateEvent: (id: string, mudanca: Partial<Dados>) => Promise<void>;
  removeEvent: (id: string) => Promise<void>;
  subscribeRealtime: () => () => void;
}

const emOrdem = (lista: CalendarEvent[]) =>
  [...lista].sort((a, b) => `${a.date}${a.time ?? ''}`.localeCompare(`${b.date}${b.time ?? ''}`));
// Campo apagado no formulário vira null no banco, não "sem mudança".
const paraBanco = (d: Partial<Dados>) => Object.fromEntries(Object.entries(d).map(([c, v]) => [c, v === '' || v === undefined ? null : v]));

export const useCalendarStore = create<CalendarState>((set, get) => ({
  events: [],

  fetchEvents: async () => {
    const { data, error } = await banco.from('calendar_events').select('*');
    if (error) return;
    set({
      events: emOrdem(data.map((e: any): CalendarEvent => ({
        id: e.id, title: e.title, description: e.description ?? undefined, date: e.date, time: e.time ?? undefined,
        owner: e.owner, feito: !!e.feito,
      }))),
    });
  },

  addEvent: async (dados) => {
    const id = `evt-${crypto.randomUUID()}`;
    set((s) => ({ events: emOrdem([...s.events, { ...dados, id }]) }));
    await banco.from('calendar_events').insert({ ...paraBanco(dados), id });
  },

  updateEvent: async (id, mudanca) => {
    set((s) => ({ events: emOrdem(s.events.map((e) => (e.id === id ? { ...e, ...mudanca } : e))) }));
    await banco.from('calendar_events').update(paraBanco(mudanca)).eq('id', id);
  },

  removeEvent: async (id) => {
    set((s) => ({ events: s.events.filter((e) => e.id !== id) }));
    await banco.from('calendar_events').delete().eq('id', id);
  },

  subscribeRealtime: () => ouvir(['calendar_events'], () => get().fetchEvents()),
}));
