// As tabelas da casa. Cada coluna tem um tipo: texto, num (decimal), int, bool (0/1 no banco, true/false na API),
// json (listas e objetos, guardados como texto), hora (ISO, preenchida pelo servidor quando falta).
// `chave` = colunas que identificam a linha (upsert usa); `nome` = coluna que dá nome ao item no Histórico.
// `padrao` = valor quando o app não manda a coluna.

const T = (nome, colunas, extra = {}) => ({ nome, colunas, chave: ["id"], ...extra });

export const TABELAS = {
  tasks: T("title", {
    id: "texto", workspace_id: "texto", title: "texto", description: "texto", status: "texto", priority: "texto",
    due_date: "texto", due_time: "texto", created_at: "hora",
  }, { padrao: { status: "pending", priority: "medium" } }),

  documents: T("name", {
    id: "texto", name: "texto", category: "texto", owner: "texto", file_size: "texto", file_name: "texto",
    file_type: "texto", uploaded_at: "texto", tags: "json", has_file: "bool",
  }, { padrao: { category: "outros", owner: "Família", tags: [] } }),

  shopping_categories: T("name", { id: "texto", name: "texto", icon: "texto", color: "texto", created_at: "hora" },
    { padrao: { icon: "", color: "" } }),
  shopping_items: T("name", {
    id: "texto", name: "texto", note: "texto", category_id: "texto", completed: "bool", quantity: "int",
    priority: "texto", assigned_to: "texto", added_at: "hora", completed_by: "texto",
  }, { padrao: { completed: false, quantity: 1, priority: "normal" } }),

  calendar_events: T("title", {
    id: "texto", title: "texto", description: "texto", date: "texto", time: "texto", owner: "texto", feito: "bool", created_at: "hora",
  }, { padrao: { owner: "both", feito: false } }),
  calendar_comments: T("text", {
    id: "texto", author: "texto", author_avatar: "texto", author_color: "texto", text: "texto", date: "texto",
    created_at: "hora",
  }, { padrao: { author_avatar: "", author_color: "#8b5cf6", date: "" } }),

  goals: T("title", {
    id: "texto", workspace_id: "texto", title: "texto", description: "texto", category: "texto", progress: "int",
    target_date: "texto", created_at: "hora", completed_at: "texto",
  }, { padrao: { category: "outro", progress: 0 } }),
  goal_milestones: T("title", { id: "texto", goal_id: "texto", title: "texto", completed: "bool" },
    { padrao: { completed: false } }),

  pets: T("name", {
    id: "texto", name: "texto", species: "texto", breed: "texto", color: "texto", gender: "texto", birth_date: "texto",
    adoption_date: "texto", weight: "num", microchip_id: "texto", is_neutered: "bool", allergies: "json",
    diet_notes: "texto", vet_name: "texto", vet_phone: "texto", notes: "texto", photo_emoji: "texto", created_at: "hora",
  }, { padrao: { species: "other", is_neutered: false, allergies: [], photo_emoji: "🐾" } }),
  pet_vaccinations: T("name", {
    id: "texto", pet_id: "texto", name: "texto", date: "texto", next_date: "texto", veterinarian: "texto", notes: "texto",
  }),
  pet_medical_records: T("description", {
    id: "texto", pet_id: "texto", date: "texto", type: "texto", description: "texto", veterinarian: "texto", cost: "num",
    notes: "texto",
  }, { padrao: { type: "outro" } }),

  family_finance_state: T("current_month", { id: "texto", current_month: "texto", updated_at: "hora" }),
  family_finance_entradas: T("name", { id: "texto", name: "texto", value: "num", is_fixed: "bool", created_at: "hora" },
    { padrao: { value: 0, is_fixed: true } }),
  family_finance_fixos: T("name", {
    id: "texto", name: "texto", value: "num", is_fixed: "bool", paid: "bool", created_at: "hora",
  }, { padrao: { value: 0, is_fixed: true, paid: false } }),
  family_finance_creditos: T("name", {
    id: "texto", name: "texto", value: "num", type: "texto", congelado: "bool", progresso: "texto", de_terceiros: "bool",
    paid: "bool", start_month: "texto", created_at: "hora",
  }, { padrao: { value: 0, type: "parcelamento", congelado: false, progresso: "", de_terceiros: false, paid: false } }),
  family_finance_dividas: T("name", {
    id: "texto", name: "texto", total: "num", descricao: "texto", owner: "texto", paid: "bool", created_at: "hora",
  }, { padrao: { total: 0, descricao: "", owner: "user1", paid: false } }),
  family_finance_problemas: T("name", {
    id: "texto", name: "texto", total: "num", descricao: "texto", encerra_em: "texto", status: "texto", paid: "bool",
    created_at: "hora",
  }, { padrao: { total: 0, descricao: "", encerra_em: "", status: "", paid: false } }),

  // Tarefas que voltam todo dia, semana ou mês. `pessoa` = quem costuma fazer;
  // `dia` = dia da semana (0 = domingo) na semanal ou dia do mês na mensal; `hora` = HH:mm. Os dois são opcionais.
  rotinas: T("titulo", {
    id: "texto", titulo: "texto", freq: "texto", pessoa: "texto", dia: "int", hora: "texto", criado_em: "hora",
  }),
  // Um registro por rotina e período (dia AAAA-MM-DD, semana AAAA-Wss, mês AAAA-MM). Na mensal guarda o dia agendado
  // e quem vai fazer naquele mês.
  rotina_registros: {
    nome: "periodo", chave: ["rotina_id", "periodo"],
    colunas: { rotina_id: "texto", periodo: "texto", feita: "bool", data: "texto", pessoa: "texto" },
    padrao: { feita: false },
  },
  // O que a casa precisa (comprar, fazer, construir).
  melhorias: T("titulo", {
    id: "texto", titulo: "texto", tipo: "texto", nota: "texto", feita: "bool", criado_em: "hora",
  }, { padrao: { tipo: "fazer", feita: false } }),
};

// Valores aceitos em colunas de escolha. O resto é texto livre.
export const ESCOLHAS = {
  "tasks.status": ["pending", "in_progress", "done"],
  "tasks.priority": ["high", "medium", "low"],
  "shopping_items.priority": ["normal", "high"],
  "family_finance_creditos.type": ["debito", "credito", "parcelamento", "assinatura"],
  "family_finance_dividas.owner": ["user1", "user2"],
  "rotinas.freq": ["diaria", "semanal", "mensal"],
  "melhorias.tipo": ["comprar", "fazer", "construir"],
};

// As categorias de compras com que a casa começa. Depois são da casa: dá para apagar e criar outras.
const CATEGORIAS = [["groceries", "Alimentos", "", "#22c55e"], ["cleaning", "Limpeza", "", "#3b82f6"],
  ["hygiene", "Higiene", "", "#ec4899"], ["others", "Outros", "", "#f59e0b"]];

const SQL = { texto: "TEXT", num: "REAL", int: "INTEGER", bool: "INTEGER", json: "TEXT", hora: "TEXT" };

// `casa` vem do casa.json: { "pessoas": ["Nome", "Nome"] }, a primeira é user2. Sem ele, ficam nomes genéricos.
export function criarTabelas(db, casa = {}) {
  const nova = !db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'shopping_categories'").get();
  for (const [tabela, def] of Object.entries(TABELAS)) {
    const cols = Object.entries(def.colunas).map(([c, t]) => `${c} ${SQL[t]}`);
    db.exec(`CREATE TABLE IF NOT EXISTS ${tabela} (${cols.join(", ")}, PRIMARY KEY (${def.chave.join(", ")}))`);
    // Banco de uma versão anterior: acrescenta as colunas que faltam.
    const tem = new Set(db.prepare(`PRAGMA table_info(${tabela})`).all().map((c) => c.name));
    for (const [c, t] of Object.entries(def.colunas)) if (!tem.has(c)) db.exec(`ALTER TABLE ${tabela} ADD COLUMN ${c} ${SQL[t]}`);
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS pessoas (id TEXT PRIMARY KEY, nome TEXT NOT NULL, inicial TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS dispositivos (ip TEXT PRIMARY KEY, pessoa_id TEXT NOT NULL REFERENCES pessoas(id) ON DELETE CASCADE,
      criado_em TEXT NOT NULL, visto_em TEXT);
    -- Quem fez o quê e quando. O nome vai em texto para o histórico sobreviver se a pessoa ou o item sumir.
    CREATE TABLE IF NOT EXISTS historico (id INTEGER PRIMARY KEY, em TEXT NOT NULL, pessoa TEXT NOT NULL,
      acao TEXT NOT NULL, tabela TEXT NOT NULL, item TEXT);
  `);
  if (nova) {
    const categoria = db.prepare("INSERT INTO shopping_categories (id, name, icon, color, created_at) VALUES (?, ?, ?, ?, ?)");
    for (const c of CATEGORIAS) categoria.run(...c, new Date().toISOString());
  }
  // user1/user2 são os ids que ficam nos dados (workspace_id, owner das dívidas). O nome pode mudar sem mexer neles.
  ["user2", "user1"].forEach((id, i) => {
    const nome = casa.pessoas?.[i]?.trim();
    const gravar = nome ? "ON CONFLICT (id) DO UPDATE SET nome = excluded.nome, inicial = excluded.inicial" : "ON CONFLICT DO NOTHING";
    const usado = nome || `Pessoa ${i + 1}`;
    db.prepare(`INSERT INTO pessoas (id, nome, inicial) VALUES (?, ?, ?) ${gravar}`).run(id, usado, usado[0].toUpperCase());
  });
}
