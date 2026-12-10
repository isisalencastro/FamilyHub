import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { abrirBanco, criarApi, criarServidor, copiarBanco } from "./servidor.mjs";

let servidor, base, pasta;
const ANA = "100.64.0.1", BIA = "100.64.0.2";

before(async () => {
  pasta = mkdtempSync(join(tmpdir(), "fh-"));
  mkdirSync(join(pasta, "dist"));
  writeFileSync(join(pasta, "dist", "index.html"), '<script src="/assets/index-abc.js"></script>');
  writeFileSync(join(pasta, "segredo.txt"), "segredo");
  servidor = criarServidor(abrirBanco(":memory:", { pessoas: ["Ana", "Bia"] }), { dist: join(pasta, "dist"), dados: pasta });
  await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${servidor.address().port}`;
  await pedir("PUT", "/api/eu", { pessoa_id: "user2" }, ANA);
  await pedir("PUT", "/api/eu", { pessoa_id: "user1" }, BIA);
});
after(() => { servidor.closeAllConnections(); servidor.close(); rmSync(pasta, { recursive: true }); });

async function pedir(metodo, caminho, corpo, ip = ANA, cabecalhos = {}) {
  const r = await fetch(base + caminho, { method: metodo, headers: { "x-forwarded-for": ip, ...cabecalhos },
    body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  return { status: r.status, dados: await r.json() };
}

test("aparelho novo precisa escolher quem é", async () => {
  assert.equal((await pedir("GET", "/api/tabela/tasks", undefined, "100.64.0.9")).status, 401);
  const { dados } = await pedir("GET", "/api/eu", undefined, "100.64.0.9");
  assert.equal(dados.eu, null);
  assert.deepEqual(dados.pessoas.map((p) => p.nome), ["Ana", "Bia"]);
  assert.equal((await pedir("GET", "/api/eu")).dados.eu.nome, "Ana");
});

test("cria, edita, filtra e exclui, com tipos de volta", async () => {
  const { status, dados } = await pedir("POST", "/api/tabela/pets", { name: "Mel", allergies: ["frango"], is_neutered: true });
  assert.equal(status, 201);
  const pet = dados[0];
  assert.ok(pet.id);
  assert.deepEqual([pet.allergies, pet.is_neutered, pet.species], [["frango"], true, "other"]);
  await pedir("POST", "/api/tabela/pet_vaccinations", { pet_id: pet.id, name: "V10", date: "2026-12-01" });
  assert.equal((await pedir("PATCH", `/api/tabela/pets?id=eq.${pet.id}`, { weight: 8.5 })).dados[0].weight, 8.5);
  assert.equal((await pedir("DELETE", `/api/tabela/pets?id=eq.${pet.id}`)).dados.length, 1);
  assert.equal((await pedir("GET", "/api/tabela/pet_vaccinations")).dados.length, 0);
});

test("upsert e filtro in", async () => {
  await pedir("POST", "/api/tabela/shopping_items", [{ id: "a", name: "Arroz" }, { id: "b", name: "Feijão" }]);
  assert.equal((await pedir("POST", "/api/tabela/shopping_items", { id: "a", name: "x" })).status, 409);
  const r = await pedir("POST", "/api/tabela/shopping_items?upsert=1", { id: "a", quantity: 3 });
  assert.deepEqual([r.dados[0].name, r.dados[0].quantity], ["Arroz", 3]);
  const filtro = encodeURIComponent('in.["a","b"]');
  assert.equal((await pedir("DELETE", `/api/tabela/shopping_items?id=${filtro}`)).dados.length, 2);
});

test("lista com erro no meio não grava nada", async () => {
  const r = await pedir("POST", "/api/tabela/tasks", [{ id: "ok", title: "a" }, { id: "ruim", status: "xx" }]);
  assert.equal(r.status, 400);
  assert.equal((await pedir("GET", "/api/tabela/tasks?id=eq.ok")).dados.length, 0);
});

test("recusa tabela, coluna, ordem e edição sem filtro", async () => {
  assert.equal((await pedir("GET", "/api/tabela/dispositivos")).status, 404);
  assert.equal((await pedir("GET", "/api/tabela/constructor")).status, 404);
  assert.equal((await pedir("GET", "/api/tabela/tasks?order=id;drop")).status, 400);
  assert.equal((await pedir("POST", "/api/tabela/tasks", { "id) --": 1 })).status, 400);
  assert.equal((await pedir("DELETE", "/api/tabela/tasks")).status, 400);
});

test("outra origem não escreve", async () => {
  const r = await pedir("POST", "/api/tabela/tasks", { title: "x" }, ANA, { origin: "https://outro.site" });
  assert.equal(r.status, 403);
});

test("rotina marcada por Bia entra no histórico", async () => {
  await pedir("POST", "/api/tabela/rotinas", { id: "r1", titulo: "Lavar louça", freq: "diaria" });
  await pedir("POST", "/api/tabela/rotina_registros?upsert=1", { rotina_id: "r1", periodo: "2026-12-10", feita: true }, BIA);
  const [ultimo] = (await pedir("GET", "/api/historico")).dados;
  assert.deepEqual([ultimo.pessoa, ultimo.acao, ultimo.item], ["Bia", "fez", "Lavar louça"]);
});

test("tempo real avisa o outro aparelho", async () => {
  const r = await fetch(`${base}/api/eventos`, { headers: { "x-forwarded-for": BIA } });
  const leitor = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let texto = (await leitor.read()).value;
  await pedir("POST", "/api/tabela/melhorias", { id: "m1", titulo: "Prateleira" });
  while (!texto.includes("Prateleira")) texto += (await leitor.read()).value;
  assert.match(texto, /"tabela":"melhorias","tipo":"INSERT"/);
  await leitor.cancel();
});

test("arquivo vai e volta, e não sai da pasta", async () => {
  const h = { "x-forwarded-for": ANA };
  await fetch(`${base}/api/arquivo/doc-1`, { method: "PUT", headers: h, body: "conteúdo" });
  const r = await fetch(`${base}/api/arquivo/doc-1`, { headers: h });
  assert.equal(await r.text(), "conteúdo");
  assert.match(r.headers.get("content-disposition"), /^attachment/);
  await pedir("POST", "/api/tabela/documents", { id: "doc-1", name: "RG", file_type: "application/pdf", file_name: "rg é.pdf" });
  const pdf = await fetch(`${base}/api/arquivo/doc-1`, { headers: h });
  assert.deepEqual([pdf.headers.get("content-type"), await pdf.text()], ["application/pdf", "conteúdo"]);
  assert.equal((await fetch(`${base}/api/arquivo/..%2Fsegredo.txt`, { headers: h })).status, 400);
  assert.ok(!(await (await fetch(`${base}/..%2Fsegredo.txt`)).text()).includes("segredo"));
});

test("rotas do app caem no index", async () => {
  assert.match(await (await fetch(`${base}/financas`)).text(), /index-abc/);
  assert.equal((await fetch(`${base}/assets/nao-existe.js`)).status, 404);
});

test("virada do mês: zera pagos e tira o que não é fixo", () => {
  let dia = new Date(2026, 10, 20);
  const api = criarApi(abrirBanco(":memory:"), { hoje: () => dia });
  const ler = (t) => api.listar(`family_finance_${t}`, new URLSearchParams());
  ler("state");
  api.inserir("family_finance_fixos", [{ id: "luz", name: "Luz", paid: true }, { id: "x", name: "Avulso", is_fixed: false }], false, "Ana");
  assert.equal(ler("fixos").length, 2);
  dia = new Date(2026, 11, 1);
  assert.deepEqual(ler("fixos").map((f) => [f.id, f.paid]), [["luz", false]]);
  assert.equal(ler("state")[0].current_month, "12-2026");
});

test("editar sem mudar o pago não vira pagamento no histórico", () => {
  const api = criarApi(abrirBanco(":memory:"));
  api.inserir("family_finance_fixos", { id: "luz", name: "Luz", paid: true }, false, "Ana");
  api.editar("family_finance_fixos", new URLSearchParams({ id: "eq.luz" }), { name: "Luz", value: 200, paid: true }, "Ana");
  assert.equal(api.historico()[0].acao, "editou");
});

test("guarda uma cópia por dia e só as 14 últimas", () => {
  const pasta = join(mkdtempSync(join(tmpdir(), "fh-")), "copias"), db = abrirBanco(":memory:");
  for (let d = 1; d <= 16; d++) copiarBanco(db, pasta, `2026-12-${String(d).padStart(2, "0")}`);
  copiarBanco(db, pasta, "2026-12-16");
  const copias = readdirSync(pasta).sort();
  assert.deepEqual([copias.length, copias[0]], [14, "casa-2026-12-03.db"]);
  assert.equal(criarApi(abrirBanco(join(pasta, copias[13]))).pessoas().length, 2);
});

test("sem casa.json os nomes são genéricos e não apagam os que o banco já tem", () => {
  const arquivo = join(mkdtempSync(join(tmpdir(), "fh-")), "casa.db");
  const nomes = (casa) => { const db = abrirBanco(arquivo, casa), n = criarApi(db).pessoas().map((p) => p.nome); db.close(); return n; };
  assert.deepEqual(nomes(), ["Pessoa 1", "Pessoa 2"]);
  assert.deepEqual(nomes({ pessoas: ["Ana", "Bia"] }), ["Ana", "Bia"]);
  assert.deepEqual(nomes(), ["Ana", "Bia"]);
});
