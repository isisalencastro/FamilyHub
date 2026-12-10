import { useState } from 'react';
import { useMelhoriaStore, type Melhoria, type TipoMelhoria } from '@/stores/melhoriaStore';
import { BotaoMais, BotaoSecao, Campo, Escolha, Folha, Linha, Pagina, Secao, Vazio } from '@/ui';

const TIPOS: { valor: TipoMelhoria; nome: string }[] = [{ valor: 'comprar', nome: 'Comprar' }, { valor: 'fazer', nome: 'Fazer' }, { valor: 'construir', nome: 'Construir' }];

/** O que a casa precisa. */
export function Melhorias() {
  const { melhorias, editar } = useMelhoriaStore();
  const [folha, setFolha] = useState<{ melhoria?: Melhoria; tipo?: TipoMelhoria } | null>(null);
  const linha = (m: Melhoria) => <Linha key={m.id} titulo={m.titulo} meta={m.nota} feito={m.feita} aoMarcar={() => editar(m.id, { feita: !m.feita })} aoAbrir={() => setFolha({ melhoria: m })} />;
  const feitas = melhorias.filter((m) => m.feita);
  return (
    <Pagina titulo="Melhorias" sub="O que a casa está precisando." acao={<BotaoMais rotulo="Nova melhoria" aoTocar={() => setFolha({})} />}>
      {TIPOS.map((t) => {
        const lista = melhorias.filter((m) => m.tipo === t.valor && !m.feita);
        return (
          <Secao key={t.valor} titulo={t.nome} lado={<BotaoSecao rotulo={`${t.nome}: nova melhoria`} aoTocar={() => setFolha({ tipo: t.valor })} />}>
            {lista.map(linha)}
            {lista.length === 0 && <Vazio>Nada para {t.nome.toLowerCase()}.</Vazio>}
          </Secao>
        );
      })}
      {feitas.length > 0 && <Secao titulo="Prontas" lado={<span className="num">{feitas.length}</span>}>{feitas.map(linha)}</Secao>}
      {folha && <FolhaMelhoria {...folha} fechar={() => setFolha(null)} />}
    </Pagina>
  );
}

function FolhaMelhoria({ melhoria, tipo: inicial = 'comprar', fechar }: { melhoria?: Melhoria; tipo?: TipoMelhoria; fechar: () => void }) {
  const { criar, editar, excluir } = useMelhoriaStore();
  const [titulo, setTitulo] = useState(melhoria?.titulo ?? '');
  const [tipo, setTipo] = useState<TipoMelhoria>(melhoria?.tipo ?? inicial);
  const [nota, setNota] = useState(melhoria?.nota ?? '');
  const dados = { titulo: titulo.trim(), tipo, nota: nota.trim() || null };
  return (
    <Folha titulo={melhoria ? 'Editar melhoria' : 'Nova melhoria'} fechar={fechar} pode={!!dados.titulo} salvar={() => (melhoria ? editar(melhoria.id, dados) : criar(dados))} excluir={melhoria && (() => excluir(melhoria.id))}>
      <Campo rotulo="O que é" valor={titulo} aoTrocar={setTitulo} autoFocus={!melhoria} placeholder="Prateleira do banheiro" />
      <Escolha rotulo="Tipo" opcoes={TIPOS} valor={tipo} aoTrocar={setTipo} />
      <Campo rotulo="Detalhe" valor={nota} aoTrocar={setNota} linhas={3} />
    </Folha>
  );
}
