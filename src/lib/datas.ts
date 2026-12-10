// Datas no horário de casa. toISOString() é UTC: depois das 21h já seria "amanhã".
const dois = (n: number) => String(n).padStart(2, '0');

export const dataLocal = (d: Date) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
export const hojeLocal = () => dataLocal(new Date());

/** Semana ISO (começa na segunda): AAAA-Wss. */
export function semanaLocal(d: Date) {
    const quinta = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3 - ((d.getDay() + 6) % 7));
    const primeira = new Date(quinta.getFullYear(), 0, 4);
    const n = 1 + Math.round(((quinta.getTime() - primeira.getTime()) / 864e5 - 3 + ((primeira.getDay() + 6) % 7)) / 7);
    return `${quinta.getFullYear()}-W${dois(n)}`;
}

export type Frequencia = 'diaria' | 'semanal' | 'mensal';
/** O período em que uma rotina está valendo: muda sozinho no dia, na semana ou no mês seguinte. */
export function periodo(freq: Frequencia, d = new Date()) {
    return freq === 'diaria' ? dataLocal(d) : freq === 'semanal' ? semanaLocal(d) : dataLocal(d).slice(0, 7);
}

/** AAAA-MM-DD vira Date ao meio-dia local, para o fuso não trocar o dia. */
export const deTexto = (data: string) => new Date(`${data.slice(0, 10)}T12:00:00`);
export const maisDias = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
export const diasAte = (data: string, hoje = hojeLocal()) => Math.round((deTexto(data).getTime() - deTexto(hoje).getTime()) / 864e5);

/** 10/12/2026 */
export const dataCurta = (data: string) => deTexto(data).toLocaleDateString('pt-BR');
/** "Quinta, 10 de dezembro" */
export function dataFalada(d: Date) {
  const dia = d.toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '');
  return `${dia[0].toUpperCase()}${dia.slice(1)}, ${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}`;
}
/** "hoje", "amanhã", "sex, 12/12" */
export function dataPerto(data: string) {
  const n = diasAte(data);
  if (n === 0) return 'hoje';
  if (n === 1) return 'amanhã';
  const d = deTexto(data);
  return `${d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}, ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
}
