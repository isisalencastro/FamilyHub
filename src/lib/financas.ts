import type { FamilyFinanceState, ParcelamentoItem } from '@/stores/familyFinanceStore';

/** MM-AAAA. Sem mês de início, a cobrança já vale. */
export function jaCobra(inicio: string | undefined, mes: string) {
  if (!inicio) return true;
  const [im, ia] = inicio.split('-').map(Number), [m, a] = mes.split('-').map(Number);
  return a > ia || (a === ia && m >= im);
}
export const ehAssinatura = (c: ParcelamentoItem) => c.type === 'assinatura';

const soma = (valores: number[]) => valores.reduce((a, b) => a + b, 0);

/** As contas do mês. Congelado e fatura que ainda não começou não entram. */
export function contasDoMes(f: Pick<FamilyFinanceState, 'entradas' | 'fixoMensal' | 'creditos' | 'problemas' | 'currentMonth'>) {
  const cobrados = f.creditos.filter((c) => !c.congelado && jaCobra(c.startMonth, f.currentMonth));
  const renda = soma(f.entradas.map((e) => e.value));
  const fixo = soma(f.fixoMensal.map((x) => x.value));
  const parcelas = soma(cobrados.filter((c) => !ehAssinatura(c)).map((c) => c.value));
  const assinaturas = soma(cobrados.filter(ehAssinatura).map((c) => c.value));
  const problemas = soma(f.problemas.map((p) => p.total));
  const aPagar = [
    ...f.fixoMensal.filter((x) => !x.paid).map((x) => x.value),
    ...cobrados.filter((c) => !c.paid).map((c) => c.value),
    ...f.problemas.filter((p) => !p.paid).map((p) => p.total),
  ];
  return {
    renda, fixo, parcelas, assinaturas, problemas,
    gastos: fixo + parcelas + assinaturas,
    despesas: fixo + parcelas + assinaturas + problemas,
    livre: renda - fixo - parcelas - assinaturas - problemas,
    faltam: aPagar.length, faltaPagar: soma(aPagar),
  };
}
