import { describe, expect, it } from 'vitest';
import type { Rotina, Registro } from '@/stores/rotinaStore';
import { lerValor } from '@/lib/dinheiro';
import { usePessoaStore } from '@/stores/pessoaStore';
import { diaPrevisto, emDestaque, montarDia } from '@/lib/hoje';

usePessoaStore.setState({ pessoas: [{ id: 'user2', nome: 'Ana', inicial: 'A' }, { id: 'user1', nome: 'Bia', inicial: 'B' }] });
const QUINTA = new Date(2026, 11, 10, 14, 30);
const rotina = (r: Partial<Rotina>): Rotina => ({ id: 'r', titulo: 'Lixo', freq: 'semanal', pessoa: 'user2', dia: null, hora: null, ...r });
const vazio = (r: Rotina): Registro => ({ rotina_id: r.id, periodo: '', feita: false, data: null, pessoa: r.pessoa });
const dia = (f: Partial<Parameters<typeof montarDia>[0]>) =>
  montarDia({ tarefas: [], rotinas: [], registroDe: vazio, eventos: [], pets: [], ...f }, QUINTA);

describe('o dia da casa', () => {
  it('a semanal cai no dia certo da semana que começa na segunda', () => {
    const em = (d: number) => diaPrevisto(rotina({ dia: d }), vazio(rotina({})), QUINTA);
    expect([em(1), em(4), em(0)]).toEqual(['2026-12-07', '2026-12-10', '2026-12-13']);
  });
  it('a mensal do dia 31 cai no último dia do mês curto, e o dia combinado vale mais', () => {
    const r = rotina({ freq: 'mensal', dia: 31 });
    expect(diaPrevisto(r, vazio(r), new Date(2026, 10, 3))).toBe('2026-11-30');
    expect(diaPrevisto(r, { ...vazio(r), data: '2026-12-12' }, QUINTA)).toBe('2026-12-12');
  });
  it('atrasado vem antes, depois por hora, depois sem hora; o de amanhã não entra', () => {
    const itens = dia({ rotinas: [
      rotina({ id: 'sem', titulo: 'Areia', pessoa: null }), rotina({ id: 'hora', freq: 'diaria', hora: '20:00' }),
      rotina({ id: 'seg', dia: 1 }), rotina({ id: 'sex', dia: 5 }), rotina({ id: 'mes', freq: 'mensal' }),
    ] });
    expect(itens.map((i) => i.id)).toEqual(['seg', 'hora', 'sem']);
    expect(itens[0].atrasadoDesde).toBe('2026-12-07');
    expect(itens[2].semDono).toBe(true);
  });
  it('rotina feita fica na lista só no dia em que foi feita', () => {
    const r = rotina({});
    expect(dia({ rotinas: [r], registroDe: () => ({ ...vazio(r), feita: true, data: '2026-12-10' }) })).toHaveLength(1);
    expect(dia({ rotinas: [r], registroDe: () => ({ ...vazio(r), feita: true, data: '2026-12-08' }) })).toHaveLength(0);
  });
  it('destaca o que começou há menos de uma hora, depois o próximo', () => {
    const evento = (id: string, time: string, feito = false) => ({ id, title: id, date: '2026-12-10', time, owner: 'both' as const, feito });
    expect(emDestaque(dia({ eventos: [evento('cedo', '09:00'), evento('vet', '14:00'), evento('jantar', '20:00')] }), QUINTA))
      .toMatchObject({ rotulo: 'Agora, às 14:00', item: { id: 'vet' } });
    expect(emDestaque(dia({ eventos: [evento('vet', '14:00', true), evento('jantar', '20:00')] }), QUINTA)?.rotulo).toBe('A seguir, às 20:00');
  });
  it('vacina vencida some quando a dose nova é registrada', () => {
    const dose = (id: string, date: string, nextDate?: string) => ({ id, name: 'V10', date, nextDate });
    const pet = (vaccinations: ReturnType<typeof dose>[]) => [{ id: 'p', name: 'Mel', species: 'dog' as const, photoEmoji: '', createdAt: '', medicalRecords: [], vaccinations }];
    expect(dia({ pets: pet([dose('a', '2025-12-01', '2026-12-01')]) })).toHaveLength(1);
    expect(dia({ pets: pet([dose('a', '2025-12-01', '2026-12-01'), dose('b', '2026-12-10', '2027-12-10')]) })).toHaveLength(0);
  });
});

it('lê valores do jeito que se digita aqui', () => {
  expect(['1.500,00', '1500,5', '1500.50', '1.500', 'R$ 12', 'abc', ''].map(lerValor)).toEqual([1500, 1500.5, 1500.5, 1500, 12, null, null]);
});
