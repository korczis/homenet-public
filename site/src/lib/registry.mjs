// The one registry of the machine-facing surfaces: every entity kind of the route table (KINDS
// in routes.mjs) becomes one tool, one API file (api/entities/<tool>.json) and one SQL table;
// `query` runs SQL over those tables, `what_if` takes nodes and links down. With the tools over
// the views of views.mjs they make TOOLS, declared here and nowhere else: the stdio MCP server
// (mcp/server.mjs), llms.txt, the API page, the WebMCP tools of the browser (components/webmcp/)
// and the query console all list the same tools. Rule project.webmcp-every-entity. Pure; runs in
// Node and the browser. The SQL engine (sql.js, SQLite compiled to WASM) is handed in, never imported;
// so are the documents (`ctx.docs`, the index of data/docs.json), which the data file does not hold.
import { KINDS, entities, slug } from './routes.mjs';
import { alertRules, degree, linkId, nodes, shortestPath } from './model.mjs';
import { siteUrl } from './links.mjs';
import { alertList, dns, hostDetail, hostList, measuredHops, route } from './views.mjs';

// A kind's tool, API file and table name: its plural as an identifier (machines, open_ports).
export const toolName = (k) => slug(k.plural).replace(/-/g, '_');

// One cell as SQL and a table want it: a list becomes "a, b", an object its JSON text.
function cell(v) {
  if (v === undefined || v === null) return null;
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(', ');
  if (typeof v === 'object') return JSON.stringify(v);
  return v;
}

// An entity as one flat row: its id, title, lead and page, then the fields of the record it
// was derived from (a machine's role, a link's from and to, an alert rule's severity, ...).
const OWN = new Set(['kind', 'id', 'file', 'title', 'lead', 'text']);
export function row(e) {
  const out = { id: e.id, title: e.title, lead: e.lead, page: e.file };
  for (const [k, record] of Object.entries(e)) {
    if (OWN.has(k) || !record || typeof record !== 'object' || Array.isArray(record)) continue;
    for (const [field, v] of Object.entries(record)) if (!(field in out)) out[field] = cell(v);
  }
  return out;
}

// A column's SQL type, from its values: INTEGER for whole numbers and booleans, REAL, or TEXT.
function typeOf(values) {
  const known = values.filter((v) => v !== null);
  if (known.length && known.every((v) => typeof v === 'boolean' || Number.isInteger(v))) return 'INTEGER';
  if (known.length && known.every((v) => typeof v === 'number')) return 'REAL';
  return 'TEXT';
}

// Every entity of one kind as a table: name, the kind, its columns with their types, the rows.
export function entityTable(index, k) {
  const rows = [...index.values()].filter((e) => e.kind === k.kind).map(row);
  const names = [...new Set(['id', 'title', 'lead', 'page', ...rows.flatMap((r) => Object.keys(r))])];
  const full = rows.map((r) => Object.fromEntries(names.map((c) => [c, c in r ? r[c] : null])));
  return {
    name: toolName(k), kind: k.kind, label: k.label, plural: k.plural, catalogue: k.index, base: siteUrl(),
    total: full.length,
    columns: names.map((c) => ({ name: c, type: typeOf(full.map((r) => r[c])) })),
    rows: full,
  };
}

// Every table, in the route table's kind order. `docs` are the documents (or their index).
export function tables(data, eco, docs = []) {
  const index = entities(data, eco, docs);
  return KINDS.map((k) => entityTable(index, k));
}

// ---- SQL over the tables (sql.js).

// SQLite keywords a column may be named after (a probe's `check`, a link's `from` and `to`).
const RESERVED = new Set([
  'from', 'to', 'group', 'order', 'select', 'where', 'index', 'key', 'table', 'default', 'check', 'primary',
  'unique', 'references', 'constraint', 'collate', 'values', 'view', 'in', 'is', 'as', 'on', 'by', 'limit',
  'all', 'case', 'when', 'then', 'else', 'end', 'not', 'null', 'and', 'or', 'exists', 'between', 'like',
  'having', 'union', 'join', 'into', 'insert', 'delete', 'update', 'create', 'drop', 'alter', 'set',
]);
export const ident = (c) => (/^[a-z_][a-z0-9_]*$/.test(c) && !RESERVED.has(c) ? c : `"${c.replaceAll('"', '""')}"`);
const value = (v) => (typeof v === 'boolean' ? Number(v) : v);

// A database holding every table; the caller closes it.
export function database(SQL, list) {
  const db = new SQL.Database();
  for (const t of list) {
    db.run(`CREATE TABLE ${ident(t.name)} (${t.columns.map((c) => `${ident(c.name)} ${c.type}`).join(', ')})`);
    const insert = db.prepare(`INSERT INTO ${ident(t.name)} VALUES (${t.columns.map(() => '?').join(', ')})`);
    for (const r of t.rows) insert.run(t.columns.map((c) => value(r[c.name])));
    insert.free();
  }
  return db;
}

export const MAX_ROWS = 1000;

// Run one read-only query (SELECT or WITH) over the tables: its columns and rows, at most
// MAX_ROWS of them. A refused or failing query throws with SQLite's own message.
export function runQuery(SQL, list, sql) {
  if (!SQL) throw new Error('query needs the SQLite engine (sql.js); none is loaded here');
  const text = String(sql || '').trim().replace(/;\s*$/, '');
  if (!/^(select|with)\b/i.test(text)) throw new Error('only one SELECT or WITH query is allowed');
  const db = database(SQL, list);
  try {
    const result = db.exec(text);
    const last = result.at(-1) || { columns: [], values: [] };
    return {
      sql: text, columns: last.columns, total: last.values.length,
      rows: last.values.slice(0, MAX_ROWS), truncated: last.values.length > MAX_ROWS,
    };
  } finally {
    db.close();
  }
}

// Example queries, derived from the tables' columns: every row of the largest table, a count by
// the first low-cardinality text column of each table, and a join wherever a column holds the
// ids of another table (a link's ends are machines).
export function queryExamples(list) {
  const out = [];
  const largest = [...list].sort((a, b) => b.total - a.total)[0];
  out.push({ title: `Every row of ${largest.name}`, sql: `SELECT * FROM ${ident(largest.name)} LIMIT 20` });
  for (const t of list) {
    const c = t.columns.find((col) => !['id', 'title', 'lead', 'page'].includes(col.name) && col.type === 'TEXT'
      && new Set(t.rows.map((r) => r[col.name])).size < t.total && t.rows.every((r) => r[col.name] !== null));
    if (c) out.push({ title: `${t.plural} by ${c.name}`, sql: `SELECT ${ident(c.name)}, COUNT(*) AS n FROM ${ident(t.name)} GROUP BY ${ident(c.name)} ORDER BY n DESC` });
  }
  for (const t of list) {
    for (const c of t.columns.filter((col) => col.name !== 'id')) {
      const values = t.rows.map((r) => r[c.name]);
      const target = list.find((o) => o !== t && values.length && values.every((v) => o.rows.some((r) => r.id === v)));
      if (target) {
        out.push({
          title: `${t.plural} with the ${target.label.toLowerCase()} in ${c.name}`,
          sql: `SELECT t.title, ${target.name}.title AS ${ident(c.name)}, ${target.name}.lead FROM ${ident(t.name)} t JOIN ${ident(target.name)} ON ${target.name}.id = t.${ident(c.name)}`,
        });
      }
    }
  }
  return out;
}

// ---- What if: which routes break or get longer when nodes or links go down.

export function whatIf(data, down = [], from = undefined) {
  const all = nodes(data).map((n) => n.name);
  const links = new Set(data.links.map(linkId));
  for (const d of down) if (!all.includes(d) && !links.has(d)) throw new Error(`unknown node or link ${d}`);
  if (from !== undefined && !all.includes(from)) throw new Error(`unknown node ${from}`);
  const gone = new Set(down);
  const cut = { ...data, links: data.links.filter((l) => !gone.has(l.from) && !gone.has(l.to) && !gone.has(linkId(l))) };
  const hosts = data.hosts.map((h) => h.name);
  const sources = from !== undefined ? [from] : hosts;
  const targets = from !== undefined ? all : hosts;
  const pairs = [];
  for (const a of sources) {
    for (const b of targets) if (a !== b && !gone.has(a) && !gone.has(b) && (from !== undefined || a < b)) pairs.push([a, b]);
  }
  const lost = [];
  const longer = [];
  for (const [a, b] of pairs) {
    const before = shortestPath(data, a, b);
    if (!before) continue;
    const after = shortestPath(cut, a, b);
    if (!after) lost.push({ from: a, to: b, before: before.cost });
    else if (after.cost > before.cost) longer.push({ from: a, to: b, before: before.cost, after: after.cost, path: after.path });
  }
  return { down, from: from ?? null, pairs: pairs.length, lost, longer, unchanged: pairs.length - lost.length - longer.length };
}

// ---- The derived tools: one per entity kind, SQL and what-if.

// A tool's input schema: an object of these properties, nothing else; and a string argument.
export const input = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
export const named = (description) => ({ type: 'string', description });

// One tool per entity kind: the kind's table, or the rows matching an id or a search.
export function entityTools() {
  return KINDS.map((k) => {
    const name = toolName(k);
    return {
      name,
      kind: k.kind,
      description: `${k.plural}: ${k.lead} Every one as a table row with its page; \`id\` picks one, \`search\` filters.`,
      inputSchema: input({
        id: named(`The id of one of the ${k.plural.toLowerCase()}.`),
        search: named('Keep only the rows whose text contains this, in any case.'),
      }),
      example: (data, eco, docs) => ({ id: entityTable(entities(data, eco, docs), k).rows[0]?.id ?? '' }),
      run: (data, a, ctx = {}) => {
        const t = entityTable(entities(data, ctx.eco, ctx.docs), k);
        let rows = t.rows;
        if (a.id !== undefined) {
          rows = rows.filter((r) => r.id === a.id);
          if (!rows.length) throw new Error(`unknown ${k.label.toLowerCase()} ${a.id}; known: ${t.rows.map((r) => r.id).join(', ')}`);
        }
        if (a.search) rows = rows.filter((r) => JSON.stringify(r).toLowerCase().includes(a.search.toLowerCase()));
        return { ...t, total: rows.length, rows };
      },
    };
  });
}

// The node a reader would ask about first: the machine with the most links.
const busiest = (data) => {
  const d = degree(data);
  return [...data.hosts].sort((a, b) => (d[b.name] || 0) - (d[a.name] || 0))[0].name;
};

export const QUERY_TOOL = {
  name: 'query',
  description: 'Run one read-only SQL query (SQLite, SELECT or WITH) over a table per entity kind: '
    + `${KINDS.map(toolName).join(', ')}. Columns as in api/entities/<table>.json.`,
  inputSchema: input({ sql: named('One SELECT or WITH statement.') }, ['sql']),
  example: (data, eco, docs) => ({ sql: queryExamples(tables(data, eco, docs))[1]?.sql ?? queryExamples(tables(data, eco, docs))[0].sql }),
  run: (data, a, ctx = {}) => runQuery(ctx.SQL, tables(data, ctx.eco, ctx.docs), a.sql),
};

export const WHAT_IF_TOOL = {
  name: 'what_if',
  description: 'Take nodes (machines, internet, tailnet) or links (from--to) down and see which '
    + 'routes between machines are lost and which get longer.',
  inputSchema: input({
    down: { type: 'array', items: { type: 'string' }, description: 'Nodes or links (from--to) that are down.' },
    from: named('Only the routes from this node (default: between every two machines).'),
  }, ['down']),
  example: (data) => ({ down: [busiest(data)] }),
  run: (data, a) => whatIf(data, a.down, a.from),
};

// ---- The tools: the one place a tool is declared.
//
// To add a tool, add one entry to TOOLS below: { name, description, inputSchema (built with
// input() and named()), example(data, eco, docs) giving arguments a test can call it with, run(data,
// args, ctx) }. Nothing else changes: the stdio MCP server (mcp/server.mjs), the WebMCP tools of
// every page (components/webmcp/), llms.txt and the API and Agents pages list TOOLS, and the
// unit tests call every tool with its example. A new entity kind needs no entry at all: it is
// a KINDS entry in routes.mjs, and entityTools() derives its tool, file and table.

export const TOOLS = [
  {
    name: 'list_hosts',
    description: 'Every machine with its role, OS, attachment, tailnet and monitoring facts.',
    inputSchema: input({}),
    example: () => ({}),
    run: (data) => hostList(data),
  },
  {
    name: 'get_host',
    description: 'One machine: facts, neighbours, algoglyph paths from and to it, the alert rules '
      + 'that can fire for it, and its measurements when present.',
    inputSchema: input({ name: named('A machine name from list_hosts.') }, ['name']),
    example: (data) => ({ name: data.hosts[0].name }),
    run: (data, a) => hostDetail(data, a.name),
  },
  {
    name: 'shortest_path',
    description: 'The cheapest route between two nodes (machines, internet, tailnet) over the links.',
    inputSchema: input({
      from: named('Start node.'),
      to: named('End node.'),
      kinds: { type: 'array', items: { type: 'string' }, description: 'Only these link kinds.' },
    }, ['from', 'to']),
    example: (data) => ({ from: data.hosts[0].name, to: nodes(data).at(-1).name }),
    run: (data, a) => route(data, a.from, a.to, a.kinds),
  },
  {
    name: 'dns_answer',
    description: 'Which DNS view and resolver answer a client asking for a target, and what the '
      + 'answer points to; `down` lists resolvers that do not answer.',
    inputSchema: input({
      client: named('The asking machine.'),
      target: named('The machine whose name is asked.'),
      down: { type: 'array', items: { type: 'string' }, description: 'Resolvers that are down.' },
    }, ['client', 'target']),
    example: (data) => ({ client: data.hosts[0].name, target: data.hosts.at(-1).name }),
    run: (data, a) => dns(data, a.client, a.target, a.down),
  },
  {
    name: 'list_alerts',
    description: 'The alert rules, optionally of one severity.',
    inputSchema: input({ severity: named('page, warning, info, ...') }),
    example: (data) => ({ severity: alertRules(data).severities[0] }),
    run: (data, a) => alertList(data, a.severity),
  },
  {
    name: 'measured_hops',
    description: 'The measured traceroute hops to a machine (LAN and tailnet), or to the internet.',
    inputSchema: input({ name: named('A machine name, or internet.') }, ['name']),
    example: (data) => ({ name: data.measured?.hosts[0]?.name ?? 'internet' }),
    run: (data, a) => measuredHops(data, a.name),
  },
  // Derived: one tool per entity kind, SQL over their tables, what-if.
  ...entityTools(),
  QUERY_TOOL,
  WHAT_IF_TOOL,
];

// ---- WebMCP (navigator.modelContext): the same tools as browser tool descriptors. `call` runs
// a tool by name in the page; the answer has the shape of an MCP tool result.

export function answer(result) {
  return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], structuredContent: result };
}

export function webmcpTools(tools, call) {
  return tools.map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: t.inputSchema,
    annotations: { readOnlyHint: true },
    execute: async (args) => {
      try {
        return answer(await call(t.name, args || {}));
      } catch (e) {
        return { content: [{ type: 'text', text: e.message }], isError: true };
      }
    },
  }));
}
