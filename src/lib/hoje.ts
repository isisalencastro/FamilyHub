import type { CalendarEvent } from '@/stores/calendarStore';
import type { Pet } from '@/stores/petStore';
import type { Registro, Rotina } from '@/stores/rotinaStore';
import type { Task } from '@/types';
import { dataLocal, deTexto, maisDias } from '@/lib/datas';
import { nomeDe, todos } from '@/lib/pessoas';

const SEMANA = ['Todo domingo', 'Toda segunda', 'Toda terça', 'Toda quarta', 'Toda quinta', 'Toda sexta', 'Todo sábado'];
export function quandoRepete(r: Pick<Rotina, 'freq' | 'dia'>) {
  if (r.freq === 'diaria') return 'Todo dia';
  if (r.freq === 'semanal') return r.dia === null ? 'Toda semana' : SEMANA[r.dia];
  return r.dia === null ? 'Todo mês' : `Todo dia ${r.dia} do mês`;
}

/** O dia em que a rotina cai no período de agora, ou null quando vale a semana ou o mês todo. */
export function diaPrevisto(r: Rotina, reg: Registro, agora = new Date()): string | null {
  if (r.freq === 'diaria') return dataLocal(agora);
  if (r.freq === 'semanal') return r.dia === null ? null : dataLocal(maisDias(agora, ((r.dia + 6) % 7) - ((agora.getDay() + 6) % 7)));
  if (!reg.feita && reg.data) return reg.data;
  if (r.dia === null) return null;
  const ultimo = new Date(agora.getFullYear(), agora.getMonth() + 1, 0).getDate();
  return dataLocal(new Date(agora.getFullYear(), agora.getMonth(), Math.min(r.dia, ultimo), 12));
}

export interface ItemDia {
  tipo: 'tarefa' | 'rotina' | 'evento' | 'vacina';
  id: string;
  titulo: string;
  meta: string;
  hora: string | null;
  /** Preenchido só quando era para um dia que já passou. */
  atrasadoDesde: string | null;
  feito: boolean;
  /** Ninguém pegou ainda: mostra o "Eu faço". */
  semDono: boolean;
}

interface Fontes {
  tarefas: Task[]; rotinas: Rotina[]; registroDe: (r: Rotina) => Registro; eventos: CalendarEvent[]; pets: Pet[];
}
const SEM_DONO = 'sem responsável';

/** O dia da casa: primeiro o que atrasou, depois o que tem hora, depois o resto. */
export function montarDia({ tarefas, rotinas, registroDe, eventos, pets }: Fontes, agora = new Date()): ItemDia[] {
  const hoje = dataLocal(agora);
  const atraso = (data: string | null | undefined) => (data && data < hoje ? data : null);
  const itens: ItemDia[] = [];

  for (const t of tarefas) {
    const feito = t.status === 'done';
    if (!t.dueDate || t.dueDate > hoje || (feito && t.dueDate < hoje)) continue;
    const dono = nomeDe(t.workspaceId);
    itens.push({ tipo: 'tarefa', id: t.id, titulo: t.title, meta: dono ?? 'Sem responsável', hora: t.dueTime ?? null,
      atrasadoDesde: atraso(t.dueDate), feito, semDono: !dono && !feito });
  }
  for (const r of rotinas) {
    const reg = registroDe(r), previsto = diaPrevisto(r, reg, agora);
    // Feita aparece só no dia em que foi feita. A mensal sem dia combinado fica em Rotinas até alguém escolher o dia.
    if (reg.feita ? reg.data !== hoje : previsto ? previsto > hoje : r.freq === 'mensal') continue;
    const dono = nomeDe(reg.pessoa);
    itens.push({ tipo: 'rotina', id: r.id, titulo: r.titulo, meta: `${quandoRepete(r)}, ${dono ?? SEM_DONO}`, hora: r.hora,
      atrasadoDesde: reg.feita ? null : atraso(previsto), feito: reg.feita, semDono: !dono && !reg.feita });
  }
  for (const e of eventos) {
    if (e.date !== hoje) continue;
    itens.push({ tipo: 'evento', id: e.id, titulo: e.title, meta: nomeDe(e.owner) ?? todos(), hora: e.time ?? null,
      atrasadoDesde: null, feito: e.feito, semDono: false });
  }
  for (const { pet, vacina } of vacinasAte(pets, hoje)) {
    itens.push({ tipo: 'vacina', id: pet.id, titulo: `Vacina ${vacina.name}: ${pet.name}`, meta: 'Registre a dose quando aplicar', hora: null,
      atrasadoDesde: atraso(vacina.nextDate), feito: false, semDono: false });
  }

  const ordem = (i: ItemDia) => `${i.atrasadoDesde ? `0${i.atrasadoDesde}` : i.hora ? '1' : '2'}${i.hora ?? '99'}`;
  return itens.sort((a, b) => ordem(a).localeCompare(ordem(b)));
}

/** A próxima dose marcada até `data`. Uma dose da mesma vacina aplicada depois já resolve a anterior. */
export function vacinasAte(pets: Pet[], data: string) {
  return pets.flatMap((pet) => pet.vaccinations
    .filter((v) => v.nextDate && v.nextDate <= data && !doseTomada(pet, v))
    .map((vacina) => ({ pet, vacina })))
    .sort((a, b) => a.vacina.nextDate!.localeCompare(b.vacina.nextDate!));
}
const mesma = (nome: string) => nome.trim().toLowerCase();
export const doseTomada = (pet: Pet, v: Pet['vaccinations'][number]) =>
  pet.vaccinations.some((o) => o.id !== v.id && mesma(o.name) === mesma(v.name) && o.date > v.date);

/** O item em destaque: o primeiro por fazer com hora, do que começou há menos de uma hora em diante. */
export function emDestaque(itens: ItemDia[], agora = new Date()): { item: ItemDia; rotulo: string } | null {
  const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
  const m = agora.getHours() * 60 + agora.getMinutes();
  const item = itens.find((i) => !i.feito && !i.atrasadoDesde && i.hora && minutos(i.hora) > m - 60);
  if (!item) return null;
  return { item, rotulo: minutos(item.hora!) <= m ? `Agora, às ${item.hora}` : `A seguir, às ${item.hora}` };
}

export const dataDoAtraso = (d: string) => deTexto(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
