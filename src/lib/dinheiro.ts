const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const reais = (v: number) => BRL.format(v);

/** Lê o que a pessoa digitou: "1.500,00", "1500,5", "1500.50" ou "1.500". Devolve null se não for um valor. */
export function lerValor(texto: string): number | null {
  let t = texto.replace(/[R$\s]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t);
  return t && Number.isFinite(n) ? n : null;
}
export const escreverValor = (v: number | undefined | null) => (v == null ? '' : v.toLocaleString('pt-BR', { minimumFractionDigits: 2, useGrouping: false }));
