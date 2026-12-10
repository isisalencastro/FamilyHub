// Family Hub: servidor da casa. Node 22.13+ sem npm (node:sqlite). Serve o app (dist/) e a API em /api.
// Fica atrás do `tailscale serve` (só o tailnet enxerga), por isso escuta só em 127.0.0.1 e confia no X-Forwarded-For:
// é o IP do celular no tailnet. Na primeira abertura o celular diz quem é e o servidor guarda IP → pessoa.
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, existsSync, readdirSync, rmSync } from "node:fs";
import { readFile, writeFile, rm, mkdir } from "node:fs/promises";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { TABELAS, ESCOLHAS, criarTabelas } from "./esquema.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const DIST = join(AQUI, "..", "dist");
const PORTA = Number(process.env.FH_PORTA || 7480);
const DADOS = process.env.FH_DADOS || join(homedir(), ".local/share/familyhub");
const MAX_JSON = 1024 * 1024;
const MAX_ARQUIVO = 50 * 1024 * 1024;

export class ErroApi extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}

// Os nomes da casa ficam em casa.json, na raiz do projeto, fora do código (ver casa.exemplo.json).
export function lerCasa(arquivo = join(AQUI, "..", "casa.json")) {
  return existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, "utf8")) : {};
}

export function abrirBanco(arquivo, casa) {
  const db = new DatabaseSync(arquivo);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  criarTabelas(db, casa);
  return db;
}

function paraBanco(tabela, coluna, tipo, v) {
  if (v === undefined || v === null) return null;
  const erro = () => new ErroApi(400, `${coluna} inválido`);
  if (tipo === "bool") return v ? 1 : 0;
  if (tipo === "json") return JSON.stringify(v);
  if (tipo === "num" || tipo === "int") {
    const n = Number(v);
    if (!Number.isFinite(n) || (tipo === "int" && !Number.isInteger(n))) throw erro();
    return n;
  }
  if (typeof v === "object") throw erro();
  const escolhas = ESCOLHAS[`${tabela}.${coluna}`];
  if (escolhas && !escolhas.includes(v)) throw erro();
  return String(v);
}

function doBanco(def, linha) {
  const saida = {};
  for (const [c, tipo] of Object.entries(def.colunas)) {
    const v = linha[c];
    saida[c] = v === null || v === undefined ? null : tipo === "bool" ? v === 1 : tipo === "json" ? JSON.parse(v) : v;
  }
  return saida;
}

const VERBOS = {
  "tasks.status": (v) => (v === "done" ? "concluiu" : "reabriu"),
  "shopping_items.completed": (v) => (v ? "comprou" : "pôs de volta na lista"),
  "calendar_events.feito": (v) => (v ? "concluiu" : "reabriu"),
  "goal_milestones.completed": (v) => (v ? "concluiu" : "reabriu"),
  "melhorias.feita": (v) => (v ? "concluiu" : "reabriu"),
  "family_finance_fixos.paid": (v) => (v ? "pagou" : "desmarcou o pagamento de"),
  "family_finance_creditos.paid": (v) => (v ? "pagou" : "desmarcou o pagamento de"),
  "family_finance_dividas.paid": (v) => (v ? "quitou" : "reabriu"),
  "family_finance_problemas.paid": (v) => (v ? "resolveu" : "reabriu"),
};
// Estado interno da tela: não interessa a quem lê o Histórico.
const SEM_HISTORICO = new Set(["family_finance_state"]);

// Toda a regra dos dados. `aoMudar` recebe { tabela, tipo, novo, velho } para o tempo real.
export function criarApi(db, { aoMudar = () => {}, agora = () => new Date().toISOString(), hoje = () => new Date() } = {}) {
  const anotar = (pessoa, acao, tabela, item) =>
    db.prepare("INSERT INTO historico (em, pessoa, acao, tabela, item) VALUES (?, ?, ?, ?, ?)").run(agora(), pessoa, acao, tabela, item ?? null);

  const quemE = (ip) => db.prepare(`SELECT p.id, p.nome, p.inicial FROM dispositivos d
    JOIN pessoas p ON p.id = d.pessoa_id WHERE d.ip = ?`).get(ip) ?? null;

  function definicao(tabela) {
    if (!Object.hasOwn(TABELAS, tabela)) throw new ErroApi(404, "tabela não encontrada");
    return TABELAS[tabela];
  }

  // Filtros na URL: ?coluna=eq.valor ou ?coluna=in.["a","b"]. Só colunas da tabela entram no SQL.
  function filtro(tabela, def, busca) {
    const partes = [], valores = [];
    for (const [c, cru] of busca) {
      if (c === "order" || c === "upsert") continue;
      if (!Object.hasOwn(def.colunas, c)) throw new ErroApi(400, `coluna desconhecida: ${c}`);
      const ponto = cru.indexOf("."), op = cru.slice(0, ponto), valor = cru.slice(ponto + 1);
      if (op === "eq") {
        partes.push(`${c} = ?`);
        valores.push(def.colunas[c] === "bool" ? (valor === "true" ? 1 : 0) : valor);
      } else if (op === "in") {
        let lista;
        try { lista = JSON.parse(valor); } catch { throw new ErroApi(400, "filtro inválido"); }
        if (!Array.isArray(lista)) throw new ErroApi(400, "filtro inválido");
        partes.push(lista.length ? `${c} IN (${lista.map(() => "?")})` : "0");
        valores.push(...lista.map(String));
      } else throw new ErroApi(400, "filtro inválido");
    }
    return { onde: partes.length ? ` WHERE ${partes.join(" AND ")}` : "", valores };
  }

  function limpar(tabela, def, corpo) {
    if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) throw new ErroApi(400, "dados inválidos");
    const saida = {};
    for (const [c, v] of Object.entries(corpo)) {
      if (!Object.hasOwn(def.colunas, c)) throw new ErroApi(400, `coluna desconhecida: ${c}`);
      saida[c] = paraBanco(tabela, c, def.colunas[c], v);
    }
    return saida;
  }

  function transacao(fn) {
    db.exec("BEGIN");
    try { const r = fn(); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; }
  }

  // Virada do mês nas finanças, uma vez só e para os dois aparelhos: some o que não é fixo e as
  // marcas de pago zeram.
  function virarMes() {
    const d = hoje(), mes = `${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
    const antes = db.prepare("SELECT current_month FROM family_finance_state WHERE id = 'singleton'").get()?.current_month;
    if (antes === mes) return;
    transacao(() => {
      if (antes) {
        db.exec("DELETE FROM family_finance_entradas WHERE is_fixed = 0; DELETE FROM family_finance_fixos WHERE is_fixed = 0");
        for (const t of ["fixos", "creditos", "problemas", "dividas"]) db.exec(`UPDATE family_finance_${t} SET paid = 0`);
      }
      db.prepare(`INSERT INTO family_finance_state (id, current_month, updated_at) VALUES ('singleton', ?, ?)
        ON CONFLICT (id) DO UPDATE SET current_month = excluded.current_month, updated_at = excluded.updated_at`).run(mes, agora());
    });
    aoMudar({ tabela: "family_finance_state", tipo: "UPDATE", novo: { id: "singleton", current_month: mes }, velho: null });
  }

  function listar(tabela, busca) {
    if (tabela.startsWith("family_finance_")) virarMes();
    const def = definicao(tabela), { onde, valores } = filtro(tabela, def, busca);
    let ordem = "";
    if (busca.get("order")) {
      const [c, sentido] = busca.get("order").split(".");
      if (!Object.hasOwn(def.colunas, c)) throw new ErroApi(400, "ordem inválida");
      ordem = ` ORDER BY ${c} ${sentido === "desc" ? "DESC" : "ASC"}`;
    }
    return db.prepare(`SELECT * FROM ${tabela}${onde}${ordem}`).all(...valores).map((l) => doBanco(def, l));
  }

  function inserir(tabela, corpo, upsert, quem) {
    const def = definicao(tabela);
    const mudancas = transacao(() => (Array.isArray(corpo) ? corpo : [corpo]).map((item) => {
      const dado = limpar(tabela, def, item);
      if (def.colunas.id && !dado.id) dado.id = randomUUID();
      const chave = def.chave.map((c) => dado[c]);
      if (chave.some((v) => v == null)) throw new ErroApi(400, `falta ${def.chave.join(" ou ")}`);
      const busca = `SELECT * FROM ${tabela} WHERE ${def.chave.map((c) => `${c} = ?`).join(" AND ")}`;
      const velho = db.prepare(busca).get(...chave);
      if (velho && !upsert) throw new ErroApi(409, "já existe");
      if (velho) {
        const cols = Object.keys(dado).filter((c) => !def.chave.includes(c));
        if (cols.length) db.prepare(`UPDATE ${tabela} SET ${cols.map((c) => `${c} = ?`)} WHERE ${def.chave.map((c) => `${c} = ?`).join(" AND ")}`)
          .run(...cols.map((c) => dado[c]), ...chave);
      } else {
        for (const [c, v] of Object.entries(def.padrao ?? {})) if (dado[c] == null) dado[c] = paraBanco(tabela, c, def.colunas[c], v);
        for (const [c, t] of Object.entries(def.colunas)) if (t === "hora" && dado[c] == null) dado[c] = agora();
        const cols = Object.keys(dado);
        db.prepare(`INSERT INTO ${tabela} (${cols}) VALUES (${cols.map(() => "?")})`).run(...Object.values(dado));
      }
      const novo = doBanco(def, db.prepare(busca).get(...chave));
      if (tabela === "rotina_registros") {
        const rotina = db.prepare("SELECT titulo FROM rotinas WHERE id = ?").get(novo.rotina_id);
        if (!rotina) throw new ErroApi(400, "rotina não encontrada");
        const antes = velho?.feita === 1;
        anotar(quem, antes !== novo.feita ? (novo.feita ? "fez" : "desmarcou") : "combinou", tabela, rotina.titulo);
      } else if (!SEM_HISTORICO.has(tabela)) anotar(quem, velho ? "editou" : "criou", tabela, novo[def.nome]);
      return { tabela, tipo: velho ? "UPDATE" : "INSERT", novo, velho: velho ? doBanco(def, velho) : null };
    }));
    mudancas.forEach(aoMudar);
    return mudancas.map((m) => m.novo);
  }

  function editar(tabela, busca, corpo, quem) {
    const def = definicao(tabela), { onde, valores } = filtro(tabela, def, busca);
    if (!onde) throw new ErroApi(400, "falta o filtro");
    const dado = limpar(tabela, def, corpo), cols = Object.keys(dado);
    if (!cols.length) throw new ErroApi(400, "nada para salvar");
    if (def.chave.some((c) => c in dado)) throw new ErroApi(400, "a chave não muda");
    const onChave = def.chave.map((c) => `${c} = ?`).join(" AND ");
    const mudancas = transacao(() => db.prepare(`SELECT * FROM ${tabela}${onde}`).all(...valores).map((velho) => {
      const chave = def.chave.map((c) => velho[c]);
      db.prepare(`UPDATE ${tabela} SET ${cols.map((c) => `${c} = ?`)} WHERE ${onChave}`).run(...cols.map((c) => dado[c]), ...chave);
      const novo = doBanco(def, db.prepare(`SELECT * FROM ${tabela} WHERE ${onChave}`).get(...chave));
      if (!SEM_HISTORICO.has(tabela)) {
        const antes = doBanco(def, velho);
        const verbo = cols.filter((c) => novo[c] !== antes[c]).map((c) => VERBOS[`${tabela}.${c}`]?.(novo[c])).find(Boolean) ?? "editou";
        anotar(quem, verbo, tabela, novo[def.nome]);
      }
      return { tabela, tipo: "UPDATE", novo, velho: doBanco(def, velho) };
    }));
    mudancas.forEach(aoMudar);
    return mudancas.map((m) => m.novo);
  }

  const FILHAS = { pets: [["pet_vaccinations", "pet_id"], ["pet_medical_records", "pet_id"]], goals: [["goal_milestones", "goal_id"]],
    rotinas: [["rotina_registros", "rotina_id"]] };

  function excluir(tabela, busca, quem) {
    const def = definicao(tabela), { onde, valores } = filtro(tabela, def, busca);
    if (!onde) throw new ErroApi(400, "falta o filtro");
    const linhas = transacao(() => {
      const achadas = db.prepare(`SELECT * FROM ${tabela}${onde}`).all(...valores).map((l) => doBanco(def, l));
      for (const l of achadas) for (const [filha, col] of FILHAS[tabela] ?? []) db.prepare(`DELETE FROM ${filha} WHERE ${col} = ?`).run(l.id);
      db.prepare(`DELETE FROM ${tabela}${onde}`).run(...valores);
      if (!SEM_HISTORICO.has(tabela)) for (const l of achadas) anotar(quem, "excluiu", tabela, l[def.nome]);
      return achadas;
    });
    for (const velho of linhas) aoMudar({ tabela, tipo: "DELETE", novo: null, velho });
    return linhas;
  }

  return {
    quemE, listar, inserir, editar, excluir,
    pessoas: () => db.prepare("SELECT * FROM pessoas ORDER BY id DESC").all(),
    historico: () => db.prepare("SELECT * FROM historico ORDER BY id DESC LIMIT 200").all(),
    dispositivos: () => db.prepare(`SELECT d.ip, d.criado_em, d.visto_em, p.nome FROM dispositivos d
      JOIN pessoas p ON p.id = d.pessoa_id ORDER BY d.criado_em`).all(),
    visto: (ip) => db.prepare("UPDATE dispositivos SET visto_em = ? WHERE ip = ?").run(agora(), ip),
    entrar(ip, pessoaId) {
      if (!ip) throw new ErroApi(400, "sem IP");
      if (!db.prepare("SELECT 1 FROM pessoas WHERE id = ?").get(String(pessoaId))) throw new ErroApi(400, "pessoa inválida");
      db.prepare(`INSERT INTO dispositivos (ip, pessoa_id, criado_em) VALUES (?, ?, ?)
        ON CONFLICT (ip) DO UPDATE SET pessoa_id = excluded.pessoa_id`).run(ip, String(pessoaId), agora());
      const eu = quemE(ip);
      anotar(eu.nome, "entrou em um aparelho", "dispositivos", null);
      return eu;
    },
    esquecer: (ip) => db.prepare("DELETE FROM dispositivos WHERE ip = ?").run(ip),
  };
}

const ID_ARQUIVO = /^[\w-]{1,80}$/;
// O que o navegador pode mostrar na tela. O resto desce como download: um HTML ou SVG enviado não pode rodar na origem do app.
const NA_TELA = new Set(["application/pdf", "image/png", "image/jpeg", "image/webp", "image/gif", "image/heic", "image/heif"]);

const TIPOS = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon",
  ".woff2": "font/woff2", ".json": "application/json",
};

function lerCorpo(req, limite) {
  return new Promise((ok, falha) => {
    let tam = 0, estourou = false; const partes = [];
    req.on("data", (p) => {
      tam += p.length;
      if (tam > limite) { if (!estourou) { estourou = true; falha(new ErroApi(413, "grande demais")); } } else partes.push(p);
    });
    req.on("end", () => ok(Buffer.concat(partes)));
    req.on("error", falha);
  });
}

async function lerJson(req) {
  const cru = await lerCorpo(req, MAX_JSON);
  if (!cru.length) return {};
  try { return JSON.parse(cru); } catch { throw new ErroApi(400, "JSON inválido"); }
}

export function criarServidor(db, { dist = DIST, dados = DADOS, casa = {} } = {}) {
  const ouvintes = new Set();
  const transmitir = (m) => {
    const linha = `data: ${JSON.stringify(m)}\n\n`;
    for (const { res } of ouvintes) res.write(linha);
  };
  const arquivos = join(dados, "arquivos");
  const aoMudar = (m) => {
    if (m.tabela === "documents" && m.tipo === "DELETE" && ID_ARQUIVO.test(m.velho.id)) {
      rm(join(arquivos, m.velho.id), { force: true }).catch((e) => console.error(e));
    }
    transmitir(m);
  };
  const api = criarApi(db, { aoMudar });
  const versao = existsSync(join(dist, "index.html"))
    ? String(readFileSync(join(dist, "index.html"), "utf8").match(/assets\/index-[\w-]+\.js/)?.[0] ?? "dev") : "dev";
  const pulso = setInterval(() => { for (const { res } of ouvintes) res.write(": oi\n\n"); }, 25_000);
  pulso.unref();

  async function rotaApi(req, res, url) {
    const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
    const responder = (status, corpo) => {
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify(corpo));
    };
    // Outro site aberto no mesmo celular não pode escrever aqui só por estar no tailnet.
    const origem = req.headers.origin;
    if (req.method !== "GET" && origem) {
      const aceitos = [req.headers["x-forwarded-host"], req.headers.host].filter(Boolean);
      let host = null;
      try { host = new URL(origem).host; } catch { /* origem "null" */ }
      if (!aceitos.includes(host)) throw new ErroApi(403, "origem não aceita");
    }
    const [, , recurso, ...resto] = url.pathname.split("/").map(decodeURIComponent);
    const eu = api.quemE(ip);

    if (recurso === "eu" && req.method === "GET") return responder(200, { eu, pessoas: api.pessoas(), terceiro: casa.terceiro ?? "", versao });
    if (recurso === "eu" && req.method === "PUT") return responder(200, { eu: api.entrar(ip, (await lerJson(req)).pessoa_id) });
    if (!eu) throw new ErroApi(401, "escolha quem está usando este aparelho");
    api.visto(ip);

    if (recurso === "eventos" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", "X-Accel-Buffering": "no" });
      res.write(`event: versao\ndata: ${JSON.stringify(versao)}\n\n`);
      const ouvinte = { res };
      ouvintes.add(ouvinte);
      res.on("close", () => ouvintes.delete(ouvinte));
      return;
    }
    if (recurso === "historico" && req.method === "GET") return responder(200, api.historico());
    if (recurso === "dispositivos" && req.method === "GET") return responder(200, api.dispositivos());
    if (recurso === "dispositivos" && req.method === "DELETE") { api.esquecer(resto[0] ?? ip); return responder(200, { ok: true }); }

    if (recurso === "tabela") {
      const tabela = resto[0] ?? "";
      if (req.method === "GET") return responder(200, api.listar(tabela, url.searchParams));
      if (req.method === "POST") return responder(201, api.inserir(tabela, await lerJson(req), url.searchParams.get("upsert") === "1", eu.nome));
      if (req.method === "PATCH") return responder(200, api.editar(tabela, url.searchParams, await lerJson(req), eu.nome));
      if (req.method === "DELETE") return responder(200, api.excluir(tabela, url.searchParams, eu.nome));
      throw new ErroApi(405, "método não aceito");
    }

    // O conteúdo dos documentos. O id vira nome de arquivo, então só aceita o formato que o app gera.
    if (recurso === "arquivo") {
      const id = resto[0] ?? "";
      if (!ID_ARQUIVO.test(id)) throw new ErroApi(400, "arquivo inválido");
      const caminho = join(arquivos, id);
      if (req.method === "PUT") {
        const conteudo = await lerCorpo(req, MAX_ARQUIVO);
        await mkdir(arquivos, { recursive: true, mode: 0o700 });
        await writeFile(caminho, conteudo, { mode: 0o600 });
        return responder(200, { ok: true });
      }
      if (req.method === "GET") {
        const conteudo = await readFile(caminho).catch(() => { throw new ErroApi(404, "arquivo não encontrado"); });
        const [doc] = api.listar("documents", new URLSearchParams({ id: `eq.${id}` }));
        const naTela = NA_TELA.has(doc?.file_type) && !url.searchParams.has("baixar");
        res.writeHead(200, {
          "Content-Type": naTela ? doc.file_type : "application/octet-stream",
          "Content-Disposition": `${naTela ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(doc?.file_name || "documento")}`,
          "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store",
        });
        return res.end(conteudo);
      }
    }
    throw new ErroApi(404, "não encontrado");
  }

  async function rotaApp(res, url) {
    const pedido = decodeURIComponent(url.pathname).slice(1);
    const seguro = pedido && !pedido.split("/").some((p) => p === ".." || p === "." || p.startsWith(".")) && !pedido.includes("\0") && !pedido.includes("\\");
    let nome = seguro ? pedido : "index.html";
    let conteudo = await readFile(join(dist, nome)).catch(() => null);
    if (!conteudo) {
      if (extname(nome)) throw new ErroApi(404, "não encontrado");
      nome = "index.html"; // rota do React
      conteudo = await readFile(join(dist, nome)).catch(() => { throw new ErroApi(503, "app não compilado: rode npm run build"); });
    }
    res.writeHead(200, {
      "Content-Type": TIPOS[extname(nome)] || "application/octet-stream",
      "Cache-Control": nome.startsWith("assets/") ? "public, max-age=31536000, immutable" : "no-cache",
      "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
    });
    res.end(conteudo);
  }

  const servidor = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://casa");
      if (url.pathname.startsWith("/api/")) await rotaApi(req, res, url);
      else await rotaApp(res, url);
    } catch (e) {
      const status = e instanceof ErroApi ? e.status : e instanceof URIError ? 400 : 500;
      if (status === 500) console.error(e);
      if (res.headersSent) return res.end();
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ erro: status === 500 ? "erro no servidor" : e.message }));
    }
  });
  servidor.on("close", () => clearInterval(pulso));
  return servidor;
}

// Uma cópia do banco por dia em copias/, as 14 últimas. Protege de erro no app, não de perder o disco.
export function copiarBanco(db, pasta, dia = new Date().toLocaleDateString("sv")) {
  mkdirSync(pasta, { recursive: true, mode: 0o700 });
  const destino = join(pasta, `casa-${dia}.db`);
  if (!existsSync(destino)) db.prepare("VACUUM INTO ?").run(destino);
  const velhas = readdirSync(pasta).filter((n) => /^casa-\d{4}-\d\d-\d\d\.db$/.test(n)).sort().slice(0, -14);
  for (const n of velhas) rmSync(join(pasta, n));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(DADOS, { recursive: true, mode: 0o700 });
  const casa = lerCasa(), db = abrirBanco(join(DADOS, "casa.db"), casa);
  const copiar = () => { try { copiarBanco(db, join(DADOS, "copias")); } catch (e) { console.error("cópia do banco falhou:", e); } };
  copiar();
  setInterval(copiar, 60 * 60_000);
  criarServidor(db, { casa }).listen(PORTA, "127.0.0.1", () => console.log(`Family Hub em http://127.0.0.1:${PORTA}`));
}
