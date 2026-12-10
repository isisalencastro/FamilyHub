import { usePessoaStore } from '@/stores/pessoaStore';

/** Primeira abertura neste aparelho: quem está usando. Também cobre a espera e a falta de conexão. */
export function Entrada() {
  const { situacao, pessoas, entrar, carregar } = usePessoaStore();
  if (situacao === 'abrindo') return <main className="entrada" aria-busy="true" />;
  if (situacao === 'sem-conexao') {
    return (
      <main className="entrada">
        <h1>Sem conexão com a casa</h1>
        <p>Confira se o Tailscale está ligado neste aparelho.</p>
        <button type="button" className="botao principal" onClick={carregar}>Tentar de novo</button>
      </main>
    );
  }
  return (
    <main className="entrada">
      <h1>Quem usa este aparelho?</h1>
      <p>É só desta vez. Dá para trocar depois em Aparelho e histórico.</p>
      {pessoas.map((p) => <button type="button" key={p.id} className="botao principal" onClick={() => entrar(p.id)}>{p.nome}</button>)}
    </main>
  );
}
