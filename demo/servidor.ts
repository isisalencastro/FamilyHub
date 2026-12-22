// The house server, inside the browser: same routes and same table rules, with an
// invented family. Two open copies of the demo talk through a BroadcastChannel, which
// plays the part of the Server-Sent Events.
import { TABELAS } from '../servidor/esquema.mjs';
import { dadosDeExemplo, PESSOAS } from './dados';

type Linha = Record<string, any>;
const tabelas: Record<string, Linha[]> = {};
const historico: Linha[] = [];
const fontes = new Set<FonteFalsa>();
const canal = new BroadcastChannel('family-hub-demo');
let eu = new URLSearchParams(location.search).get('eu') === 'user1' ? PESSOAS[1] : PESSOAS[0];

const avisar = (tabela: string) =>
  fontes.forEach((f) => f.onmessage?.(new MessageEvent('message', { data: JSON.stringify({ tabela }) })));

function mudou(tabela: string) {
  avisar(tabela);
  canal.postMessage({ tabela, linhas: tabelas[tabela], historico });
}
canal.onmessage = ({ data }) => {
  tabelas[data.tabela] = data.linhas;
  historico.splice(0, historico.length, ...data.historico);
  avisar(data.tabela);
};

class FonteFalsa extends EventTarget {
  onopen: (() => void) | null = null;
  onmessage: ((e: MessageEvent) => void) | null = null;
  constructor() { super(); fontes.add(this); setTimeout(() => this.onopen?.()); }
  close() { fontes.delete(this); }
}

function filtrar(linhas: Linha[], busca: URLSearchParams) {
  const regras = [...busca].filter(([c]) => c !== 'order' && c !== 'upsert');
  return linhas.filter((l) => regras.every(([coluna, cru]) => {
    const ponto = cru.indexOf('.'), valor = cru.slice(ponto + 1);
    return cru.startsWith('in.') ? JSON.parse(valor).includes(String(l[coluna])) : String(l[coluna]) === valor;
  }));
}

function completar(tabela: string, item: Linha): Linha {
  const def = (TABELAS as any)[tabela], linha: Linha = {};
  for (const [c, tipo] of Object.entries(def.colunas))
    linha[c] = item[c] ?? def.padrao?.[c] ?? (tipo === 'hora' ? new Date().toISOString() : tipo === 'bool' ? false : null);
  if ('id' in linha) linha.id ??= crypto.randomUUID();
  return linha;
}

function anotar(acao: string, tabela: string, l: Linha) {
  const nome = tabela === 'rotina_registros' ? tabelas.rotinas.find((r) => r.id === l.rotina_id)?.titulo : l[(TABELAS as any)[tabela].nome];
  historico.unshift({ id: Date.now() + Math.random(), em: new Date().toISOString(), pessoa: eu.nome, acao, tabela, item: nome });
}

function tabela(nome: string, metodo: string, busca: URLSearchParams, corpo: any) {
  const def = (TABELAS as any)[nome];
  if (metodo === 'GET') {
    const linhas = filtrar(tabelas[nome], busca), [coluna, sentido] = (busca.get('order') ?? '').split('.');
    return coluna ? linhas.sort((a, b) => String(a[coluna] ?? '').localeCompare(String(b[coluna] ?? '')) * (sentido === 'desc' ? -1 : 1)) : linhas;
  }
  let saida: Linha[] = [];
  if (metodo === 'POST') {
    saida = [corpo].flat().map((item: Linha) => {
      const velha = tabelas[nome].find((l) => def.chave.every((c: string) => l[c] === item[c]));
      const nova = velha ? { ...velha, ...item } : completar(nome, item);
      tabelas[nome] = velha ? tabelas[nome].map((l) => (l === velha ? nova : l)) : [...tabelas[nome], nova];
      anotar(nome === 'rotina_registros' ? (nova.feita ? 'fez' : 'desmarcou') : velha ? 'editou' : 'criou', nome, nova);
      return nova;
    });
  } else {
    const alvo = new Set(filtrar(tabelas[nome], busca));
    if (metodo === 'DELETE') { saida = [...alvo]; tabelas[nome] = tabelas[nome].filter((l) => !alvo.has(l)); }
    else tabelas[nome] = tabelas[nome].map((l) => { if (!alvo.has(l)) return l; const nova = { ...l, ...corpo }; saida.push(nova); return nova; });
    saida.forEach((l) => anotar(metodo === 'DELETE' ? 'excluiu' : 'editou', nome, l));
  }
  mudou(nome);
  return saida;
}

function responder(metodo: string, url: URL, corpo: any) {
  const [, , recurso, nome] = url.pathname.split('/');
  if (recurso === 'tabela') return tabela(nome, metodo, url.searchParams, corpo);
  if (recurso === 'historico') return historico;
  if (recurso === 'eu') {
    if (metodo === 'PUT') eu = PESSOAS.find((p) => p.id === corpo.pessoa_id)!;
    return { eu, pessoas: PESSOAS, versao: 'dev' };
  }
  return [];
}

export function ligarServidorFalso() {
  for (const nome of Object.keys(TABELAS)) tabelas[nome] = [];
  for (const [nome, linhas] of Object.entries(dadosDeExemplo())) tabelas[nome] = linhas.map((l) => completar(nome, l));
  (window as any).EventSource = FonteFalsa;
  const real = window.fetch.bind(window);
  window.fetch = async (pedido, opcoes = {}) => {
    const url = new URL(String(pedido), location.origin);
    if (!url.pathname.startsWith('/api/')) return real(pedido, opcoes);
    if (url.pathname.startsWith('/api/arquivo/')) return Response.json({ erro: 'A demonstração não guarda arquivos.' }, { status: 400 });
    const corpo = typeof opcoes.body === 'string' ? JSON.parse(opcoes.body) : undefined;
    return Response.json(responder(opcoes.method ?? 'GET', url, corpo));
  };
}
