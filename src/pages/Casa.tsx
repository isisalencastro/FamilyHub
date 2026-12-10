import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { MAIS } from '@/components/Navegacao';
import { api, ouvir } from '@/lib/banco';
import { usePessoaStore } from '@/stores/pessoaStore';
import { useTemaStore, type Tema } from '@/stores/themeStore';
import { Escolha, Pagina, Secao, Vazio } from '@/ui';

/** As áreas que não cabem na barra do celular. */
export function Mais() {
  return (
    <Pagina titulo="Mais">
      <section>
        {MAIS.map(({ para, nome, Icone }) => (
          <Link key={para} className="linha" to={para}><Icone size={22} aria-hidden /><span className="linha-texto"><span className="linha-titulo">{nome}</span></span><ChevronRight size={20} aria-hidden /></Link>
        ))}
      </section>
    </Pagina>
  );
}

interface Registro { id: number; em: string; pessoa: string; acao: string; item: string | null }
const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const TABELAS = ['tasks', 'shopping_items', 'shopping_categories', 'calendar_events', 'calendar_comments', 'goals', 'goal_milestones', 'pets', 'pet_vaccinations',
  'pet_medical_records', 'documents', 'rotinas', 'rotina_registros', 'melhorias', 'family_finance_entradas', 'family_finance_fixos', 'family_finance_creditos',
  'family_finance_dividas', 'family_finance_problemas'];
const TEMAS: { valor: Tema; nome: string }[] = [{ valor: 'sistema', nome: 'Do aparelho' }, { valor: 'claro', nome: 'Claro' }, { valor: 'escuro', nome: 'Escuro' }];

/** Quem usa este aparelho, a aparência e o histórico de quem fez o quê. */
export function Casa() {
  const { eu, pessoas, entrar } = usePessoaStore();
  const { tema, trocar } = useTemaStore();
  const [linhas, setLinhas] = useState<Registro[]>([]);
  useEffect(() => {
    const ler = async () => { const { data } = await api.ler('historico'); if (data) setLinhas(data); };
    ler();
    return ouvir(TABELAS, ler);
  }, []);
  return (
    <Pagina titulo="Aparelho e histórico">
      <div className="colunas">
        <aside className="antes">
          {eu && <Escolha rotulo="Quem usa este aparelho" opcoes={pessoas.map((p) => ({ valor: p.id, nome: p.nome }))} valor={eu.id} aoTrocar={entrar} />}
          <Escolha rotulo="Aparência" opcoes={TEMAS} valor={tema} aoTrocar={trocar} />
        </aside>
        <Secao titulo="Histórico">
          {linhas.map((l) => <div className="linha" key={l.id}><span className="linha-texto"><span><strong>{l.pessoa}</strong> {l.acao} {l.item}</span></span><time className="num rotulo" dateTime={l.em}>{quando(l.em)}</time></div>)}
          {linhas.length === 0 && <Vazio>Nada aconteceu ainda.</Vazio>}
        </Secao>
      </div>
    </Pagina>
  );
}
