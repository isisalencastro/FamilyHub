import { Link, NavLink, useLocation } from 'react-router-dom';
import { CalendarDays, FileText, Hammer, History, LayoutGrid, ListChecks, PawPrint, ShoppingCart, Sun, Target, Wallet, type LucideIcon } from 'lucide-react';

export interface Area { para: string; nome: string; Icone: LucideIcon }
const HOJE: Area = { para: '/', nome: 'Hoje', Icone: Sun };
const COMPRAS: Area = { para: '/compras', nome: 'Compras', Icone: ShoppingCart };
const FINANCAS: Area = { para: '/financas', nome: 'Finanças', Icone: Wallet };
const AGENDA: Area = { para: '/agenda', nome: 'Agenda', Icone: CalendarDays };
const TAREFAS: Area = { para: '/tarefas', nome: 'Tarefas', Icone: ListChecks };
const METAS: Area = { para: '/metas', nome: 'Metas', Icone: Target };
const MELHORIAS: Area = { para: '/melhorias', nome: 'Melhorias', Icone: Hammer };
const PETS: Area = { para: '/pets', nome: 'Pets', Icone: PawPrint };
const DOCUMENTOS: Area = { para: '/documentos', nome: 'Documentos', Icone: FileText };
const CASA: Area = { para: '/casa', nome: 'Aparelho e histórico', Icone: History };
export const MAIS = [TAREFAS, PETS, METAS, MELHORIAS, DOCUMENTOS, CASA];

const GRUPOS = [
  { nome: 'Dia', areas: [HOJE, TAREFAS, AGENDA] },
  { nome: 'Dinheiro', areas: [COMPRAS, FINANCAS] },
  { nome: 'Casa', areas: [PETS, METAS, MELHORIAS, DOCUMENTOS] },
];
const classe = ({ isActive }: { isActive: boolean }) => (isActive ? 'ativa' : undefined);
const item = ({ para, nome, Icone }: Area, tamanho: number) =>
  <NavLink key={para} to={para} end={para === '/'} className={classe}><Icone size={tamanho} aria-hidden />{nome}</NavLink>;

/** Menu do lado no computador, barra embaixo no celular. */
export function Navegacao() {
  const { pathname } = useLocation();
  const emMais = MAIS.some((a) => pathname.startsWith(a.para)); // Pets, Metas... também acendem o Mais
  return (
    <>
      <nav className="lateral" aria-label="Áreas">
        <strong>Family Hub</strong>
        {GRUPOS.map((g) => <div key={g.nome}><span>{g.nome}</span>{g.areas.map((a) => item(a, 18))}</div>)}
        <div className="fim">{item(CASA, 18)}</div>
      </nav>
      <nav className="barra-baixo" aria-label="Áreas">
        {[HOJE, COMPRAS, FINANCAS, AGENDA].map((a) => item(a, 22))}
        <Link to="/mais" className={emMais || pathname === '/mais' ? 'ativa' : undefined} aria-current={pathname === '/mais' ? 'page' : undefined}><LayoutGrid size={22} aria-hidden />Mais</Link>
      </nav>
    </>
  );
}
