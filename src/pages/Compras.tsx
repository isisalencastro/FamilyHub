import { useState, type FormEvent } from 'react';
import { Minus, Plus } from 'lucide-react';
import { nomeDe, opcoesPessoa } from '@/lib/pessoas';
import { diasAte, dataLocal } from '@/lib/datas';
import { usePessoaStore } from '@/stores/pessoaStore';
import { useShoppingStore, type ShoppingItem } from '@/stores/shoppingStore';
import { BotaoMais, BotaoSecao, Campo, Chave, Chips, Escolha, Folha, Linha, Pagina, Secao, Vazio } from '@/ui';

type Aberta = { tipo: 'item'; item?: ShoppingItem; categoria?: string } | { tipo: 'categoria'; id?: string };

export function Compras() {
  const { categories, items, addItem, toggleItem, updateItemQuantity, clearCompleted } = useShoppingStore();
  const eu = usePessoaStore((s) => s.eu);
  const [filtro, setFiltro] = useState('todas');
  const [nome, setNome] = useState('');
  const [aberta, setAberta] = useState<Aberta | null>(null);

  const falta = items.filter((i) => !i.completed).length;
  const comprados = items.filter((i) => i.completed).length;
  const ativa = categories.some((c) => c.id === filtro) ? filtro : 'todas';
  const vistas = categories
    .map((c) => ({ ...c, itens: items.filter((i) => i.categoryId === c.id).sort((a, b) => Number(a.completed) - Number(b.completed)) }))
    .filter((c) => (ativa === 'todas' ? c.itens.length > 0 : c.id === ativa));

  const adicionar = (e: FormEvent) => {
    e.preventDefault();
    const categoryId = ativa === 'todas' ? (categories.find((c) => c.id === 'groceries') ?? categories[0])?.id : ativa;
    if (!nome.trim() || !categoryId) return;
    addItem({ name: nome.trim(), categoryId, priority: 'normal' });
    setNome('');
  };
  const meta = (i: ShoppingItem) => {
    if (i.completed) return i.completedBy ? `Comprado por ${i.completedBy}` : 'Comprado';
    const dias = -diasAte(dataLocal(new Date(i.addedAt)));
    const quando = dias <= 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`;
    return <>{i.priority === 'high' && <span className="alerta">Urgente. </span>}{[i.note, nomeDe(i.assignedTo), `na lista ${quando}`].filter(Boolean).join(', ')}</>;
  };

  return (
    <Pagina titulo="Compras" sub={falta === 0 ? 'Nada para comprar.' : falta === 1 ? '1 item para comprar.' : `${falta} itens para comprar.`}
      acao={<BotaoMais rotulo="Novo item" aoTocar={() => setAberta({ tipo: 'item', categoria: ativa === 'todas' ? undefined : ativa })} />}>
      <form className="adicionar" onSubmit={adicionar}>
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="O que falta em casa?" aria-label="O que falta em casa?" enterKeyHint="done" />
        <button type="submit" className="botao principal" disabled={!nome.trim()}>Adicionar</button>
      </form>
      <Chips nome="Categoria" valor={ativa} aoTrocar={setFiltro} opcoes={[{ valor: 'todas', nome: 'Todas' },
        ...categories.map((c) => ({ valor: c.id, nome: c.name, conta: items.filter((i) => i.categoryId === c.id && !i.completed).length }))]} />
      {vistas.map((c) => (
        <Secao key={c.id} titulo={c.name} lado={<BotaoSecao rotulo={`Novo item em ${c.name}`} aoTocar={() => setAberta({ tipo: 'item', categoria: c.id })} />}>
          {c.itens.map((i) => (
            <Linha key={i.id} titulo={i.name} meta={meta(i)} feito={i.completed} aoMarcar={() => toggleItem(i.id, eu?.nome)} aoAbrir={() => setAberta({ tipo: 'item', item: i })}
              lado={i.completed ? undefined : (
                <span className="contador">
                  <button type="button" className="icone" aria-label={`Menos ${i.name}`} disabled={i.quantity <= 1} onClick={() => updateItemQuantity(i.id, i.quantity - 1)}><Minus size={16} aria-hidden /></button>
                  <span className="num">{i.quantity}</span>
                  <button type="button" className="icone" aria-label={`Mais ${i.name}`} onClick={() => updateItemQuantity(i.id, i.quantity + 1)}><Plus size={16} aria-hidden /></button>
                </span>
              )} />
          ))}
          {c.itens.length === 0 && <Vazio>Nenhum item em {c.name}.</Vazio>}
        </Secao>
      ))}
      {vistas.length === 0 && <Vazio>A lista está vazia.</Vazio>}
      <div className="botoes">
        {comprados > 0 && <button type="button" className="botao contorno" onClick={clearCompleted}>{comprados === 1 ? 'Tirar o comprado' : `Tirar os ${comprados} comprados`}</button>}
        <button type="button" className="botao contorno" onClick={() => setAberta({ tipo: 'categoria', id: ativa === 'todas' ? undefined : ativa })}>{ativa === 'todas' ? 'Nova categoria' : 'Editar categoria'}</button>
      </div>
      {aberta?.tipo === 'item' && <FolhaItem item={aberta.item} categoria={aberta.categoria} fechar={() => setAberta(null)} />}
      {aberta?.tipo === 'categoria' && <FolhaCategoria id={aberta.id} fechar={() => setAberta(null)} />}
    </Pagina>
  );
}

function FolhaItem({ item, categoria, fechar }: { item?: ShoppingItem; categoria?: string; fechar: () => void }) {
  const { categories, addItem, updateItem, removeItem } = useShoppingStore();
  const [name, setName] = useState(item?.name ?? '');
  const [note, setNote] = useState(item?.note ?? '');
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? categoria ?? categories[0]?.id ?? '');
  const [quem, setQuem] = useState<string>(item?.assignedTo ?? 'ninguem');
  const [urgente, setUrgente] = useState(item?.priority === 'high');
  const salvar = () => {
    const dados = { name: name.trim(), note: note.trim(), categoryId, priority: urgente ? 'high' as const : 'normal' as const,
      assignedTo: quem === 'ninguem' ? undefined : quem as ShoppingItem['assignedTo'] };
    return item ? updateItem(item.id, dados) : addItem(dados);
  };
  return (
    <Folha titulo={item ? 'Editar item' : 'Novo item'} fechar={fechar} salvar={salvar} pode={!!name.trim() && !!categoryId} excluir={item && (() => removeItem(item.id))}>
      <Campo rotulo="Item" valor={name} aoTrocar={setName} autoFocus={!item} placeholder="Café" />
      <Escolha rotulo="Categoria" opcoes={categories.map((c) => ({ valor: c.id, nome: c.name }))} valor={categoryId} aoTrocar={setCategoryId} />
      <Campo rotulo="Detalhe" valor={note} aoTrocar={setNote} placeholder="Marca, tamanho" />
      <Escolha rotulo="Quem compra" opcoes={[{ valor: 'ninguem', nome: 'Quem puder' }, ...opcoesPessoa()]} valor={quem} aoTrocar={setQuem} />
      <Chave rotulo="Urgente" valor={urgente} aoTrocar={setUrgente} />
    </Folha>
  );
}

function FolhaCategoria({ id, fechar }: { id?: string; fechar: () => void }) {
  const { categories, items, addCategory, renameCategory, removeCategory } = useShoppingStore();
  const atual = categories.find((c) => c.id === id);
  const [nome, setNome] = useState(atual?.name ?? '');
  const n = items.filter((i) => i.categoryId === id).length;
  return (
    <Folha titulo={atual ? 'Editar categoria' : 'Nova categoria'} fechar={fechar} pode={!!nome.trim()}
      salvar={() => (atual ? renameCategory(atual.id, nome.trim()) : addCategory(nome.trim()))} excluir={atual && categories.length > 1 ? () => removeCategory(atual.id) : undefined}>
      <Campo rotulo="Nome" valor={nome} aoTrocar={setNome} autoFocus={!atual} placeholder="Farmácia" />
      {atual && n > 0 && <p className="rotulo">Excluir a categoria apaga também {n === 1 ? 'o item' : `os ${n} itens`} dela.</p>}
    </Folha>
  );
}
