import { useState } from 'react';
import { escreverValor, lerValor } from '@/lib/dinheiro';
import { useFamilyFinanceStore, type DividaItem, type Entrada, type FixoItem, type ParcelamentoItem, type ProblemaItem } from '@/stores/familyFinanceStore';
import { nomeDe } from '@/lib/pessoas';
import { usePessoaStore } from '@/stores/pessoaStore';
import type { PessoaId } from '@/stores/rotinaStore';
import { Campo, Chave, Escolha, Folha } from '@/ui';

export type AbertaFinanca =
  | { tipo: 'renda'; item?: Entrada } | { tipo: 'fixo'; item?: FixoItem }
  | { tipo: 'credito'; item?: ParcelamentoItem; novo?: ParcelamentoItem['type'] }
  | { tipo: 'divida'; dono: PessoaId; item?: DividaItem } | { tipo: 'problema'; item?: ProblemaItem };

const DICA = 'Ex.: 1.500,00';
const pronto = (nome: string, valor: string) => !!nome.trim() && !!lerValor(valor);

export function FolhaFinanca({ aberta, fechar }: { aberta: AbertaFinanca; fechar: () => void }) {
  if (aberta.tipo === 'renda' || aberta.tipo === 'fixo') return <EntradaOuSaida aberta={aberta} fechar={fechar} />;
  if (aberta.tipo === 'credito') return <Credito {...aberta} fechar={fechar} />;
  if (aberta.tipo === 'divida') return <Divida {...aberta} fechar={fechar} />;
  return <Problema item={aberta.item} fechar={fechar} />;
}

function EntradaOuSaida({ aberta, fechar }: { aberta: Extract<AbertaFinanca, { tipo: 'renda' | 'fixo' }>; fechar: () => void }) {
  const f = useFamilyFinanceStore();
  const { item } = aberta, renda = aberta.tipo === 'renda';
  const [nome, setNome] = useState(item?.name ?? '');
  const [valor, setValor] = useState(escreverValor(item?.value));
  const [fixa, setFixa] = useState(item?.isFixed ?? true);
  const salvar = () => {
    const dados = { name: nome.trim(), value: lerValor(valor)!, isFixed: fixa };
    if (renda) return item ? f.updateEntrada(item.id, dados) : f.addEntrada(dados);
    return item ? f.updateFixo(item.id, dados) : f.addFixo(dados);
  };
  return (
    <Folha titulo={renda ? (item ? 'Editar entrada' : 'Nova entrada') : item ? 'Editar saída' : 'Nova saída no débito'} fechar={fechar} salvar={salvar}
      pode={pronto(nome, valor)} excluir={item && (() => (renda ? f.removeEntrada(item.id) : f.removeFixo(item.id)))}>
      <Campo rotulo="Nome" valor={nome} aoTrocar={setNome} autoFocus={!item} placeholder={renda ? 'Salário' : 'Água'} />
      <Campo rotulo="Valor (R$)" valor={valor} aoTrocar={setValor} inputMode="decimal" placeholder={DICA} />
      <Chave rotulo="Todo mês" dica="Desligado, vale só para este mês e some na virada." valor={fixa} aoTrocar={setFixa} />
    </Folha>
  );
}

// O banco guarda MM-AAAA; o campo de mês do navegador usa AAAA-MM.
const inverter = (m: string) => m.split('-').reverse().join('-');
function mesQueVem() {
  const d = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function Credito({ item, novo = 'assinatura', fechar }: { item?: ParcelamentoItem; novo?: ParcelamentoItem['type']; fechar: () => void }) {
  const terceiro = usePessoaStore((s) => s.terceiro);
  const { addCredito, updateCredito, removeCredito } = useFamilyFinanceStore();
  const [nome, setNome] = useState(item?.name ?? '');
  const [valor, setValor] = useState(escreverValor(item?.value));
  const [inicio, setInicio] = useState(item ? inverter(item.startMonth ?? '') : mesQueVem());
  const [tipo, setTipo] = useState<ParcelamentoItem['type']>(item?.type ?? novo);
  const [progresso, setProgresso] = useState(item?.progresso ?? '');
  const [congelado, setCongelado] = useState(item?.congelado ?? false);
  const [deTerceiros, setDeTerceiros] = useState(item?.deTerceiros ?? false);
  const mesCerto = !inicio || /^\d{4}-(0[1-9]|1[0-2])$/.test(inicio);
  const salvar = () => {
    const dados = { name: nome.trim(), value: lerValor(valor)!, type: tipo, congelado, progresso: progresso.trim(), deTerceiros, startMonth: inverter(inicio) };
    return item ? updateCredito(item.id, dados) : addCredito(dados);
  };
  return (
    <Folha titulo={item ? 'Editar crédito' : novo === 'assinatura' ? 'Nova assinatura' : 'Novo parcelamento'} fechar={fechar} salvar={salvar}
      pode={pronto(nome, valor) && mesCerto} excluir={item && (() => removeCredito(item.id))}>
      <Campo rotulo="Nome" valor={nome} aoTrocar={setNome} autoFocus={!item} placeholder="Geladeira" />
      <Campo rotulo="Valor por mês (R$)" valor={valor} aoTrocar={setValor} inputMode="decimal" placeholder={DICA} />
      <Escolha rotulo="Tipo" valor={tipo} aoTrocar={setTipo} opcoes={[{ valor: 'assinatura', nome: 'Assinatura' }, { valor: 'parcelamento', nome: 'Parcelamento' },
        { valor: 'credito', nome: 'Crédito recorrente' }, { valor: 'debito', nome: 'Débito' }]} />
      <Campo rotulo="Mês da primeira cobrança" type="month" valor={inicio} aoTrocar={setInicio} placeholder="2026-12" />
      <Campo rotulo="Progresso (se tiver)" valor={progresso} aoTrocar={setProgresso} placeholder="3/6" />
      <Chave rotulo="Congelado" dica="Fica na lista, mas não entra nas contas." valor={congelado} aoTrocar={setCongelado} />
      <Chave rotulo={terceiro ? `De terceiros (${terceiro})` : 'De terceiros'} dica={`Compra no cartão feita para ${terceiro || 'outra pessoa'}.`} valor={deTerceiros} aoTrocar={setDeTerceiros} />
    </Folha>
  );
}

function Divida({ dono, item, fechar }: { dono: PessoaId; item?: DividaItem; fechar: () => void }) {
  const f = useFamilyFinanceStore();
  const [nome, setNome] = useState(item?.name ?? '');
  const [valor, setValor] = useState(escreverValor(item?.total));
  const [desc, setDesc] = useState(item?.desc ?? '');
  const user2 = dono === 'user2';
  const salvar = () => {
    const dados = { name: nome.trim(), total: lerValor(valor)!, desc: desc.trim() };
    if (item) return (user2 ? f.updateDividaUser2 : f.updateDividaUser1)(item.id, dados);
    return (user2 ? f.addDividaUser2 : f.addDividaUser1)(dados);
  };
  return (
    <Folha titulo={`${item ? 'Editar' : 'Nova'} dívida: ${nomeDe(dono)}`} fechar={fechar} salvar={salvar} pode={pronto(nome, valor)}
      excluir={item && (() => (user2 ? f.removeDividaUser2 : f.removeDividaUser1)(item.id))}>
      <Campo rotulo="Nome da conta" valor={nome} aoTrocar={setNome} autoFocus={!item} placeholder="Empréstimo do banco" />
      <Campo rotulo="Quanto falta pagar (R$)" valor={valor} aoTrocar={setValor} inputMode="decimal" placeholder={DICA} />
      <Campo rotulo="Detalhe" valor={desc} aoTrocar={setDesc} placeholder="12x 53,20" />
    </Folha>
  );
}

function Problema({ item, fechar }: { item?: ProblemaItem; fechar: () => void }) {
  const { addProblema, updateProblema, removeProblema } = useFamilyFinanceStore();
  const [nome, setNome] = useState(item?.name ?? '');
  const [valor, setValor] = useState(escreverValor(item?.total));
  const [encerraEm, setEncerraEm] = useState(item?.encerraEm ?? '');
  const [status, setStatus] = useState(item?.status ?? '');
  const [desc, setDesc] = useState(item?.desc ?? '');
  const salvar = () => {
    const dados = { name: nome.trim(), total: lerValor(valor)!, desc: desc.trim(), encerraEm: encerraEm.trim(), status: status.trim() };
    return item ? updateProblema(item.id, dados) : addProblema(dados);
  };
  return (
    <Folha titulo={item ? 'Editar problema' : 'Novo problema financeiro'} fechar={fechar} salvar={salvar} pode={pronto(nome, valor)} excluir={item && (() => removeProblema(item.id))}>
      <Campo rotulo="Nome" valor={nome} aoTrocar={setNome} autoFocus={!item} placeholder="Fatura do banco" />
      <Campo rotulo="Valor (R$)" valor={valor} aoTrocar={setValor} inputMode="decimal" placeholder={DICA} />
      <Campo rotulo="Quando encerra" valor={encerraEm} aoTrocar={setEncerraEm} placeholder="Março de 2027" />
      <Campo rotulo="Progresso" valor={status} aoTrocar={setStatus} placeholder="1/6" />
      <Campo rotulo="Detalhe" valor={desc} aoTrocar={setDesc} />
    </Folha>
  );
}
