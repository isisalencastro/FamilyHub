import { expect, it } from 'vitest';
import { contasDoMes, jaCobra } from '@/lib/financas';

it('a fatura só conta a partir do mês em que começa', () => {
  expect([jaCobra('01-2027', '12-2026'), jaCobra('12-2026', '12-2026'), jaCobra(undefined, '12-2026')]).toEqual([false, true, true]);
});
it('saldo livre desconta tudo do mês, pago ou não, menos o congelado e o que ainda não começou', () => {
  const credito = (value: number, extra = {}) => ({ id: `${value}`, name: '', value, type: 'parcelamento' as const, congelado: false, progresso: '', deTerceiros: false, ...extra });
  const c = contasDoMes({
    currentMonth: '12-2026',
    entradas: [{ id: 'a', name: '', value: 1000, isFixed: true }],
    fixoMensal: [{ id: 'b', name: '', value: 300, isFixed: true, paid: true }, { id: 'c', name: '', value: 100, isFixed: true, paid: false }],
    creditos: [credito(50), credito(20, { type: 'assinatura' }), credito(999, { congelado: true }), credito(888, { startMonth: '01-2027' })],
    problemas: [{ id: 'd', name: '', total: 30, desc: '', encerraEm: '', status: '' }],
  });
  expect(c).toMatchObject({ fixo: 400, parcelas: 50, assinaturas: 20, gastos: 470, despesas: 500, livre: 500, faltam: 4, faltaPagar: 200 });
});
