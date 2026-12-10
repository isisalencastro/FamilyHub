import { useEffect, useId, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft, Plus, X } from 'lucide-react';

/** Uma tela: título, uma linha de contexto e a ação principal no canto. */
export function Pagina({ titulo, sub, acao, voltar, children }: {
  titulo: string; sub?: ReactNode; acao?: ReactNode; voltar?: { para: string; nome: string }; children: ReactNode;
}) {
  useEffect(() => { document.title = `${titulo} · Family Hub`; }, [titulo]);
  return (
    <main className="pagina">
      {voltar && <Link className="voltar" to={voltar.para}><ChevronLeft size={20} aria-hidden />{voltar.nome}</Link>}
      <header className="topo">
        <div><h1>{titulo}</h1>{sub && <p>{sub}</p>}</div>
        {acao}
      </header>
      {children}
    </main>
  );
}

export function BotaoMais({ rotulo, aoTocar }: { rotulo: string; aoTocar: () => void }) {
  return <button type="button" className="botao-mais" onClick={aoTocar} aria-label={rotulo}><Plus size={22} aria-hidden /><span>{rotulo}</span></button>;
}

export function Secao({ titulo, lado, nevoa, children }: { titulo: string; lado?: ReactNode; nevoa?: boolean; children: ReactNode }) {
  return (
    <section className={nevoa ? 'secao nevoa' : 'secao'}>
      <header><h2>{titulo}</h2>{lado}</header>
      {children}
    </section>
  );
}
export const BotaoSecao = ({ rotulo, aoTocar }: { rotulo: string; aoTocar: () => void }) =>
  <button type="button" className="botao-secao" onClick={aoTocar} aria-label={rotulo}><Plus size={18} aria-hidden /></button>;

export function Marca({ feito, nome, aoMarcar }: { feito: boolean; nome: string; aoMarcar: () => void }) {
  return (
    <button type="button" className="marca" role="checkbox" aria-checked={feito} aria-label={nome} onClick={aoMarcar}>
      <span>{feito && <Check size={15} strokeWidth={3} aria-hidden />}</span>
    </button>
  );
}

/** Uma linha de lista. O círculo marca; o texto abre. */
export function Linha({ titulo, meta, feito, aoMarcar, aoAbrir, lado, apagada }: {
  titulo: string; meta?: ReactNode; feito?: boolean; aoMarcar?: () => void; aoAbrir?: () => void; lado?: ReactNode; apagada?: boolean;
}) {
  const texto = <><span className="linha-titulo">{titulo}</span>{meta && <span className="linha-meta">{meta}</span>}</>;
  return (
    <div className={`linha${feito ? ' feita' : ''}${apagada ? ' apagada' : ''}`}>
      {aoMarcar && <Marca feito={!!feito} nome={titulo} aoMarcar={aoMarcar} />}
      {aoAbrir ? <button type="button" className="linha-texto" onClick={aoAbrir}>{texto}</button> : <div className="linha-texto">{texto}</div>}
      {lado}
    </div>
  );
}

interface Opcao<T> { valor: T; nome: string; conta?: number }
/** Troca de visão dentro da tela. */
export function Abas<T extends string>({ opcoes, valor, aoTrocar, nome }: { opcoes: Opcao<T>[]; valor: T; aoTrocar: (v: T) => void; nome: string }) {
  return (
    <div className="abas" role="group" aria-label={nome}>
      {opcoes.map((o) => <button key={o.valor} type="button" aria-pressed={o.valor === valor} onClick={() => aoTrocar(o.valor)}>{o.nome}</button>)}
    </div>
  );
}
/** Filtro em pílulas. */
export function Chips<T extends string>({ opcoes, valor, aoTrocar, nome }: { opcoes: Opcao<T>[]; valor: T; aoTrocar: (v: T) => void; nome: string }) {
  return (
    <div className="chips" role="group" aria-label={nome}>
      {opcoes.map((o) => (
        <button key={o.valor} type="button" aria-pressed={o.valor === valor} onClick={() => aoTrocar(o.valor)}>
          {o.nome}{!!o.conta && <span className="num">{o.conta}</span>}
        </button>
      ))}
    </div>
  );
}

/** Escolha de um valor dentro de um formulário. */
export function Escolha<T extends string | number>({ rotulo, opcoes, valor, aoTrocar }: { rotulo: string; opcoes: Opcao<T>[]; valor: T; aoTrocar: (v: T) => void }) {
  const id = useId();
  return (
    <fieldset className="campo escolha">
      <legend>{rotulo}</legend>
      <div>
        {opcoes.map((o) => (
          <label key={String(o.valor)}>
            <input type="radio" name={id} checked={o.valor === valor} onChange={() => aoTrocar(o.valor)} /><span>{o.nome}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Campo({ rotulo, valor, aoTrocar, linhas, ...resto }: {
  rotulo: string; valor: string; aoTrocar: (v: string) => void; linhas?: number;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <label className="campo">
      <span>{rotulo}</span>
      {linhas ? <textarea rows={linhas} value={valor} placeholder={resto.placeholder} onChange={(e) => aoTrocar(e.target.value)} />
        : <input {...resto} value={valor} onChange={(e) => aoTrocar(e.target.value)} />}
    </label>
  );
}

export function Chave({ rotulo, dica, valor, aoTrocar }: { rotulo: string; dica?: string; valor: boolean; aoTrocar: (v: boolean) => void }) {
  return (
    <label className="chave">
      <span><strong>{rotulo}</strong>{dica && <small>{dica}</small>}</span>
      <input type="checkbox" role="switch" checked={valor} onChange={(e) => aoTrocar(e.target.checked)} />
    </label>
  );
}

/** Formulário que sobe da base no celular e abre no centro no computador. Excluir pede um segundo toque. */
export function Folha({ titulo, fechar, salvar, rotulo = 'Salvar', pode = true, excluir, children }: {
  titulo: string; fechar: () => void; salvar?: () => unknown; rotulo?: string; pode?: boolean; excluir?: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [confirmando, setConfirmando] = useState(false);
  const id = useId();
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  const enviar = (e: FormEvent) => { e.preventDefault(); if (pode && salvar) { salvar(); fechar(); } };
  return (
    <dialog ref={ref} className="folha" aria-labelledby={id} onCancel={(e) => { e.preventDefault(); fechar(); }}
      onMouseDown={(e) => { if (e.target === ref.current) fechar(); }}>
      <form onSubmit={enviar}>
        <header><h2 id={id}>{titulo}</h2><button type="button" className="icone" onClick={fechar} aria-label="Fechar"><X size={20} aria-hidden /></button></header>
        <div className="folha-corpo">{children}</div>
        <footer>
          {excluir && (confirmando
            ? <button type="button" className="botao perigo cheio" onClick={() => { excluir(); fechar(); }}>Excluir mesmo</button>
            : <button type="button" className="botao perigo" onClick={() => setConfirmando(true)}>Excluir</button>)}
          {salvar && <button type="submit" className="botao principal" disabled={!pode}>{rotulo}</button>}
        </footer>
      </form>
    </dialog>
  );
}

export const Vazio = ({ children }: { children: ReactNode }) => <p className="vazio">{children}</p>;
export const Barra = ({ pct, nome }: { pct: number; nome: string }) =>
  <div className="barra" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={nome}><span style={{ width: `${pct}%` }} /></div>;
