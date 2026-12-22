// An invented family. The dates follow the current day, so the demo never looks old.
import { dataLocal, maisDias, periodo } from '../src/lib/datas';

export const PESSOAS = [{ id: 'user2', nome: 'Ana', inicial: 'A' }, { id: 'user1', nome: 'Bia', inicial: 'B' }];

export function dadosDeExemplo(): Record<string, Record<string, any>[]> {
  const hoje = new Date(), dia = (n: number) => dataLocal(maisDias(hoje, n));
  const criado = (n: number) => new Date(Date.now() - 864e5 + n * 6e4).toISOString();
  const mes = `${String(hoje.getMonth() + 1).padStart(2, '0')}-${hoje.getFullYear()}`;
  return {
    tasks: [
      { id: 't1', title: 'Levar o carro na revisão', workspace_id: 'user2', due_date: dia(0), due_time: '14:00', created_at: criado(1) },
      { id: 't2', title: 'Trocar a lâmpada da cozinha', due_date: dia(0), created_at: criado(2) },
      { id: 't3', title: 'Separar roupas para doar', workspace_id: 'user1', created_at: criado(3) },
      { id: 't4', title: 'Renovar o seguro da casa', workspace_id: 'user2', due_date: dia(4), priority: 'high', created_at: criado(4) },
      { id: 't5', title: 'Pesquisar uma estante nova', created_at: criado(5) },
    ],
    rotinas: [
      { id: 'r1', titulo: 'Passear com o Pingo', freq: 'diaria', pessoa: 'user1', hora: '07:30', criado_em: criado(1) },
      { id: 'r2', titulo: 'Regar as plantas', freq: 'diaria', pessoa: 'user2', hora: '18:00', criado_em: criado(2) },
      { id: 'r3', titulo: 'Tirar o lixo', freq: 'diaria', pessoa: null, hora: '21:00', criado_em: criado(3) },
      { id: 'r4', titulo: 'Trocar a roupa de cama', freq: 'semanal', pessoa: 'user2', dia: null, criado_em: criado(4) },
    ],
    rotina_registros: [{ rotina_id: 'r1', periodo: periodo('diaria', hoje), feita: true, data: dia(0), pessoa: 'user1' }],
    calendar_events: [
      { id: 'e1', title: 'Jantar com os vizinhos', date: dia(0), time: '20:00', owner: 'both', created_at: criado(1) },
      { id: 'e2', title: 'Dentista da Bia', date: dia(2), time: '09:30', owner: 'user1', created_at: criado(2) },
      { id: 'e3', title: 'Feira de plantas', date: dia(5), time: '10:00', owner: 'both', created_at: criado(3) },
    ],
    shopping_categories: [
      { id: 'groceries', name: 'Alimentos', color: '#22c55e', created_at: criado(1) },
      { id: 'cleaning', name: 'Limpeza', color: '#3b82f6', created_at: criado(2) },
      { id: 'hygiene', name: 'Higiene', color: '#ec4899', created_at: criado(3) },
      { id: 'others', name: 'Outros', color: '#f59e0b', created_at: criado(4) },
    ],
    shopping_items: [
      { id: 'c1', name: 'Café', category_id: 'groceries', quantity: 2, added_at: criado(1) },
      { id: 'c2', name: 'Arroz', category_id: 'groceries', quantity: 1, added_at: criado(2) },
      { id: 'c3', name: 'Tomate', category_id: 'groceries', quantity: 6, added_at: criado(3) },
      { id: 'c4', name: 'Sabão em pó', category_id: 'cleaning', quantity: 1, priority: 'high', added_at: criado(4) },
      { id: 'c5', name: 'Ração do Pingo', category_id: 'others', quantity: 1, added_at: criado(5) },
      { id: 'c6', name: 'Pão', category_id: 'groceries', quantity: 1, completed: true, completed_by: 'Bia', added_at: criado(6) },
    ],
    family_finance_state: [{ id: 'singleton', current_month: mes }],
    family_finance_entradas: [{ id: 'f1', name: 'Salário da Ana', value: 3200 }, { id: 'f2', name: 'Salário da Bia', value: 3400 }],
    family_finance_fixos: [
      { id: 'f3', name: 'Aluguel', value: 1800, paid: true }, { id: 'f4', name: 'Luz', value: 190 },
      { id: 'f5', name: 'Internet', value: 110, paid: true }, { id: 'f6', name: 'Mercado', value: 1200 },
    ],
    family_finance_creditos: [
      { id: 'f7', name: 'Geladeira', value: 240, type: 'parcelamento', progresso: '4/10' },
      { id: 'f8', name: 'Streaming', value: 45, type: 'assinatura', paid: true },
    ],
    pets: [{ id: 'p1', name: 'Pingo', species: 'dog', breed: 'Vira-lata', weight: 12.5, is_neutered: true, photo_emoji: '🐶', vet_name: 'Clínica Exemplo', created_at: criado(1) }],
    pet_vaccinations: [{ id: 'v1', pet_id: 'p1', name: 'Antirrábica', date: dia(-335), next_date: dia(30) }],
    goals: [
      { id: 'g1', title: 'Viagem para a serra', category: 'familia', progress: 50, target_date: dia(120), created_at: criado(1) },
      { id: 'g2', title: 'Horta na varanda', category: 'pessoal', progress: 33, target_date: dia(60), created_at: criado(2) },
    ],
    goal_milestones: [
      { id: 'm1', goal_id: 'g1', title: 'Escolher a data', completed: true }, { id: 'm2', goal_id: 'g1', title: 'Reservar o chalé' },
      { id: 'm3', goal_id: 'g2', title: 'Comprar os vasos', completed: true }, { id: 'm4', goal_id: 'g2', title: 'Plantar as mudas' }, { id: 'm5', goal_id: 'g2', title: 'Montar a irrigação' },
    ],
    melhorias: [
      { id: 'h1', titulo: 'Prateleira no banheiro', tipo: 'construir', criado_em: criado(1) },
      { id: 'h2', titulo: 'Pintar o portão', tipo: 'fazer', criado_em: criado(2) },
    ],
  };
}
