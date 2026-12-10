// O banco da casa, do lado do app. As consultas seguem o formato que os stores já usavam
// (from().select().eq()...), mas falam com o servidor da casa em /api e recebem as mudanças por /api/eventos.

export interface ErroBanco { message: string; status: number }
interface Resposta<T = any> { data: T; error: ErroBanco | null }

const SEM_CONEXAO = 'Sem conexão com o servidor da casa.';

async function pedir(metodo: string, caminho: string, corpo?: unknown): Promise<Resposta> {
    try {
        const r = await fetch(`/api/${caminho}`, {
            method: metodo,
            headers: corpo === undefined ? undefined : { 'Content-Type': 'application/json' },
            body: corpo === undefined ? undefined : JSON.stringify(corpo),
        });
        const dados = await r.json().catch(() => null);
        if (r.ok) return { data: dados, error: null };
        return { data: null, error: { message: dados?.erro ?? SEM_CONEXAO, status: r.status } };
    } catch {
        return { data: null, error: { message: SEM_CONEXAO, status: 0 } };
    }
}
export const api = {
    ler: (caminho: string) => pedir('GET', caminho),
    trocar: (caminho: string, corpo: unknown) => pedir('PUT', caminho, corpo),
    excluir: (caminho: string) => pedir('DELETE', caminho),
};

// ── Avisos de falha ao salvar ──
type AoFalhar = (mensagem: string) => void;
const aoFalhar = new Set<AoFalhar>();
export function ouvirFalhas(f: AoFalhar) { aoFalhar.add(f); return () => { aoFalhar.delete(f); }; }

/** Uma gravação falhou: avisa na tela e relê tudo, para a tela não mostrar o que não foi salvo. */
export function falhou(mensagem: string) {
    aoFalhar.forEach((f) => f(`Não foi salvo. ${mensagem}`));
    relerTudo();
}

class Consulta implements PromiseLike<Resposta> {
    private metodo = 'GET';
    private corpo: unknown;
    private busca = new URLSearchParams();
    private um = false;
    private pedido?: Promise<Resposta>;

    constructor(private tabela: string) {}

    select(_colunas?: string) { return this; }
    insert(corpo: object | object[]) { this.metodo = 'POST'; this.corpo = corpo; return this; }
    upsert(corpo: object | object[]) { this.busca.set('upsert', '1'); return this.insert(corpo); }
    update(corpo: object) { this.metodo = 'PATCH'; this.corpo = corpo; return this; }
    delete() { this.metodo = 'DELETE'; return this; }
    eq(coluna: string, valor: string | number | boolean) { this.busca.append(coluna, `eq.${valor}`); return this; }
    in(coluna: string, valores: string[]) { this.busca.append(coluna, `in.${JSON.stringify(valores)}`); return this; }
    order(coluna: string, { ascending = true } = {}) { this.busca.set('order', `${coluna}.${ascending ? 'asc' : 'desc'}`); return this; }
    single() { this.um = true; return this; }

    private async executar(): Promise<Resposta> {
        const q = this.busca.toString();
        const r = await pedir(this.metodo, `tabela/${this.tabela}${q ? `?${q}` : ''}`, this.corpo);
        if (r.error && this.metodo !== 'GET') falhou(r.error.message);
        return this.um && r.data ? { ...r, data: r.data[0] ?? null } : r;
    }

    then<A = Resposta, B = never>(ok?: ((r: Resposta) => A | PromiseLike<A>) | null, falha?: ((e: unknown) => B | PromiseLike<B>) | null) {
        this.pedido ??= this.executar();
        return this.pedido.then(ok, falha);
    }
}

export const banco = { from: (tabela: string) => new Consulta(tabela) };

// ── Arquivos dos documentos ──
export const enderecoArquivo = (id: string, baixar = false) => `/api/arquivo/${encodeURIComponent(id)}${baixar ? '?baixar' : ''}`;
export async function enviarArquivo(id: string, arquivo: File) {
    const r = await fetch(enderecoArquivo(id), { method: 'PUT', body: arquivo }).catch(() => null);
    if (!r?.ok) throw new Error(r?.status === 413 ? 'O arquivo passa de 50 MB.' : SEM_CONEXAO);
}

// ── Tempo real ──
interface Ouvinte { tabelas: string[]; avisar: () => void }
const ouvintes = new Set<Ouvinte>();
let fonte: EventSource | null = null;

const relerTudo = () => ouvintes.forEach((o) => o.avisar());

/** Chama `reler` quando uma das tabelas muda, em qualquer aparelho. Várias mudanças juntas viram uma leitura só. */
export function ouvir(tabelas: string[], reler: () => unknown) {
    let espera: ReturnType<typeof setTimeout> | undefined;
    const ouvinte = { tabelas, avisar: () => { clearTimeout(espera); espera = setTimeout(reler, 60); } };
    ouvintes.add(ouvinte);
    return () => { clearTimeout(espera); ouvintes.delete(ouvinte); };
}

// Saiu versão nova do app enquanto ele estava aberto: recarrega (uma vez por versão, para não entrar em laço).
function conferirVersao(versao: string) {
    const aberta = document.querySelector<HTMLScriptElement>('script[src*="/assets/index-"]')?.src;
    if (!aberta || versao === 'dev' || aberta.endsWith(versao) || sessionStorage.getItem('fh-versao') === versao) return;
    sessionStorage.setItem('fh-versao', versao);
    location.reload();
}

/** Abre a conexão de tempo real. O iPhone corta a conexão com o app em segundo plano: ao voltar, reabre e relê. */
export function conectar() {
    const abrir = () => {
        fonte?.close();
        fonte = new EventSource('/api/eventos');
        let primeira = true;
        fonte.onopen = () => { if (!primeira) relerTudo(); primeira = false; };
        fonte.onmessage = (e) => {
            const { tabela } = JSON.parse(e.data);
            ouvintes.forEach((o) => { if (o.tabelas.includes(tabela)) o.avisar(); });
        };
        fonte.addEventListener('versao', (e) => conferirVersao(JSON.parse((e as MessageEvent).data)));
    };
    const aoVoltar = () => { if (document.visibilityState === 'visible') { abrir(); relerTudo(); } };
    abrir();
    document.addEventListener('visibilitychange', aoVoltar);
    return () => { document.removeEventListener('visibilitychange', aoVoltar); fonte?.close(); fonte = null; };
}
