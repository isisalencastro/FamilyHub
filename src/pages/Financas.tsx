import { useState } from 'react';
import { FolhaFinanca, type AbertaFinanca } from '@/components/FolhaFinanca';
import { deTexto } from '@/lib/datas';
import { reais } from '@/lib/dinheiro';
import { contasDoMes, ehAssinatura, jaCobra } from '@/lib/financas';
import { nomeDe } from '@/lib/pessoas';
import { usePessoaStore } from '@/stores/pessoaStore';
import { useFamilyFinanceStore, type DividaItem, type ParcelamentoItem } from '@/stores/familyFinanceStore';
import type { PessoaId } from '@/stores/rotinaStore';
import { Abas, BotaoSecao, Linha, Pagina, Secao, Vazio } from '@/ui';

const TIPO = { parcelamento: 'Parcelamento', credito: 'Crédito recorrente', debito: 'Débito', assinatura: 'Assinatura' };
const Valor = ({ v, classe = '' }: { v: number; classe?: string }) => <span className={`num ${classe}`}>{reais(v)}</span>;
const Total = ({ nome, v, menor }: { nome: string; v: number; menor?: boolean }) =>
  <div className={menor ? 'total menor' : 'total'}><span>{nome}</span><Valor v={v} /></div>;

export function Financas() {
  const f = useFamilyFinanceStore();
  const terceiro = usePessoaStore((s) => s.terceiro);
  const [aba, setAba] = useState<'plano' | 'credito'>('plano');
  const [aberta, setAberta] = useState<AbertaFinanca | null>(null);
  const c = contasDoMes(f);
  const [mes, ano] = f.currentMonth.split('-');

  const linhaCredito = (i: ParcelamentoItem) => {
    const cobra = jaCobra(i.startMonth, f.currentMonth);
    const meta = [TIPO[i.type], i.progresso, i.deTerceiros && (terceiro ? `cartão ${terceiro}` : 'de terceiros'), i.congelado && 'congelado', !cobra && `fatura em ${i.startMonth!.replace('-', '/')}`];
    return <Linha key={i.id} titulo={i.name} meta={meta.filter(Boolean).join(', ')} feito={!!i.paid} apagada={i.congelado || !cobra}
      aoMarcar={() => f.toggleCreditoPaid(i.id)} aoAbrir={() => setAberta({ tipo: 'credito', item: i })} lado={<Valor v={i.value} />} />;
  };
  const dividas = (dono: PessoaId, lista: DividaItem[], alternar: (id: string) => void) => {
    const nome = nomeDe(dono);
    return (
    <Secao titulo={`Dívidas: ${nome}`} nevoa lado={<div className="lado"><Valor v={lista.filter((d) => !d.paid).reduce((a, d) => a + d.total, 0)} /><BotaoSecao rotulo={`Nova dívida: ${nome}`} aoTocar={() => setAberta({ tipo: 'divida', dono })} /></div>}>
      {lista.map((d) => <Linha key={d.id} titulo={d.name} meta={d.desc} feito={!!d.paid} aoMarcar={() => alternar(d.id)} aoAbrir={() => setAberta({ tipo: 'divida', dono, item: d })} lado={<Valor v={d.total} />} />)}
      {lista.length === 0 && <Vazio>Nenhuma dívida anotada.</Vazio>}
    </Secao>
    );
  };
  const parcelas = f.creditos.filter((i) => !ehAssinatura(i)), assinaturas = f.creditos.filter(ehAssinatura);

  return (
    <Pagina titulo="Finanças" sub={deTexto(`${ano}-${mes}-01`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}>
      <Abas nome="O que ver" opcoes={[{ valor: 'plano', nome: 'Plano' }, { valor: 'credito', nome: 'Crédito' }]} valor={aba} aoTrocar={setAba} />
      <div>
        <div className="rotulo">Saldo projetado livre</div>
        <div className={c.livre < 0 ? 'saldo alerta' : 'saldo'}>{reais(c.livre)}</div>
        <div className="rotulo">Entra {reais(c.renda)}, sai {reais(c.despesas)}</div>
      </div>
      {aba === 'plano' ? (
        <div className="colunas iguais">
          <div>
            <Secao titulo="Entradas" nevoa lado={<div className="lado"><Valor v={c.renda} classe="entra" /><BotaoSecao rotulo="Nova entrada" aoTocar={() => setAberta({ tipo: 'renda' })} /></div>}>
              {f.entradas.map((e) => <Linha key={e.id} titulo={e.name} meta={e.isFixed ? 'Fixa' : 'Só este mês'} aoAbrir={() => setAberta({ tipo: 'renda', item: e })} lado={<Valor v={e.value} />} />)}
              {f.entradas.length === 0 && <Vazio>Nenhuma entrada ainda.</Vazio>}
            </Secao>
            <Secao titulo="Saídas fixas no débito" nevoa lado={<div className="lado"><Valor v={c.fixo} /><BotaoSecao rotulo="Nova saída" aoTocar={() => setAberta({ tipo: 'fixo' })} /></div>}>
              {f.fixoMensal.map((i) => <Linha key={i.id} titulo={i.name} meta={i.isFixed ? undefined : 'Só este mês'} feito={i.paid} aoMarcar={() => f.toggleFixoPaid(i.id)} aoAbrir={() => setAberta({ tipo: 'fixo', item: i })} lado={<Valor v={i.value} />} />)}
              {f.fixoMensal.length === 0 && <Vazio>Nenhuma saída ainda.</Vazio>}
            </Secao>
            <Secao titulo="Parcelamentos no crédito" nevoa lado={<div className="lado"><Valor v={c.parcelas} /><BotaoSecao rotulo="Novo parcelamento" aoTocar={() => setAberta({ tipo: 'credito', novo: 'parcelamento' })} /></div>}>
              {parcelas.map(linhaCredito)}
              {parcelas.length === 0 && <Vazio>Nenhum parcelamento.</Vazio>}
            </Secao>
            <section>
              <Total nome="Saídas fixas no débito" v={c.fixo} menor />
              <Total nome="Parcelamentos no crédito" v={c.parcelas} menor />
              <Total nome="Assinaturas no crédito" v={c.assinaturas} menor />
              <Total nome="Gastos do mês" v={c.gastos} />
            </section>
          </div>
          <div>
            <Secao titulo="Problemas e faturas isoladas" nevoa lado={<div className="lado"><Valor v={c.problemas} /><BotaoSecao rotulo="Novo problema financeiro" aoTocar={() => setAberta({ tipo: 'problema' })} /></div>}>
              {f.problemas.map((p) => <Linha key={p.id} titulo={p.name} meta={[p.desc, p.encerraEm && `até ${p.encerraEm}`, p.status && `progresso ${p.status}`].filter(Boolean).join(', ')} feito={!!p.paid}
                aoMarcar={() => f.toggleProblemaPaid(p.id)} aoAbrir={() => setAberta({ tipo: 'problema', item: p })} lado={<Valor v={p.total} />} />)}
              {f.problemas.length === 0 && <Vazio>Nenhum problema aberto.</Vazio>}
            </Secao>
            {dividas('user1', f.dividasUser1, f.toggleDividaUser1Paid)}
            {dividas('user2', f.dividasUser2, f.toggleDividaUser2Paid)}
          </div>
        </div>
      ) : (
        <Secao titulo="Assinaturas e recorrentes" nevoa lado={<div className="lado"><Valor v={c.assinaturas} /><BotaoSecao rotulo="Nova assinatura" aoTocar={() => setAberta({ tipo: 'credito', novo: 'assinatura' })} /></div>}>
          {assinaturas.map(linhaCredito)}
          {assinaturas.length === 0 && <Vazio>Nenhuma assinatura.</Vazio>}
        </Secao>
      )}
      {aberta && <FolhaFinanca aberta={aberta} fechar={() => setAberta(null)} />}
    </Pagina>
  );
}
