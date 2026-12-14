// The machine-readable surfaces of the public site, assembled: a static JSON API under api/, the
// OpenAPI 3.1 document that describes exactly those files, and llms.txt for AI agents. Pure: the
// same data in gives the same files out (no clock; the commit comes from the caller). Nothing
// is declared here: the tools come from registry.mjs and the views from views.mjs, which the
// stdio MCP server (mcp/server.mjs) and the browser's WebMCP tools answer with too.
import { SCHEMA, alertRules, algoglyphPaths, linkKinds, nodes, summary } from './model.mjs';
import { PAGES, PAGES_URL } from './site.mjs';
import { TOOLS, entityTools } from './registry.mjs';
import { alertList, decisions, hostDetail, hostList } from './views.mjs';

// The tools are declared in registry.mjs (the one place); the views they answer with live in
// views.mjs. Both are re-exported here, where the files, the OpenAPI document and llms.txt are
// assembled from them and callTool() runs a tool with its arguments checked.
export { TOOLS };
export * from './views.mjs';

export const SERVICE = 'homenet';
export const API_VERSION = SCHEMA.split('/').pop();
export const MCP_COMMAND = 'claude mcp add homenet -- node site/mcp/server.mjs';
const NAME = /^[a-z0-9][a-z0-9_-]*$/i;

// ---- JSON Schemas (a subset: type, enum, required, properties, additionalProperties: false,
// items, allOf, anyOf, $ref to #/components/schemas) and the validator for that subset.

const str = { type: 'string' };
const int = { type: 'integer' };
const bool = { type: 'boolean' };
const arr = (items) => ({ type: 'array', items });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const nullable = (s) => ({ ...s, type: [s.type, 'null'] });
const obj = (properties, required = Object.keys(properties), extra = {}) => ({
  type: 'object', required, properties, additionalProperties: false, ...extra,
});
const count = (description) => ({ ...int, description });

export function schemas() {
  const rtt = obj({ min: { type: 'number' }, avg: { type: 'number' }, max: { type: 'number' } });
  const hop = obj({ name: nullable(str), rtt_ms: nullable({ type: 'number' }) });
  const leg = nullable(obj({ rtt_ms: nullable(rtt), loss: { type: 'number' }, hops: arr(hop) }));
  const num = nullable({ type: 'number' });
  const system = nullable(obj({ kernel: nullable(str), machine: nullable(str), os: nullable(str), cores: num, mem_gb: num, disk_gb: num, disk_used_pct: num, load1: num, uptime_days: num }));
  const route = obj({ from: str, to: str, cost: { type: 'number' }, hops: int, path: arr(str) });
  const rule = obj({ alert: str, group: str, severity: str, summary: str, text: str });
  return {
    Health: obj({
      status: { type: 'string', enum: ['ok'] },
      service: str,
      schema: { type: 'string', enum: [SCHEMA] },
      commit: { ...str, description: 'The commit the site was built from.' },
    }),
    Index: obj({
      name: str, revision: str, openapi: str, llms: str, mcp: str, files: arr(str),
    }),
    Host: {
      type: 'object',
      required: ['name', 'role', 'attachment', 'tailnet', 'agent', 'pages', 'services'],
      properties: {
        name: str, role: str, os: str, arch: str, attachment: str, tailnet: bool, agent: bool,
        pages: { ...bool, description: 'May page the owner when it fails.' },
        dns_resolver: bool, services: arr(str),
      },
    },
    HostEntry: {
      allOf: [ref('Host')],
      type: 'object',
      required: ['degree', 'url'],
      properties: { degree: count('Links that end at this machine.'), url: str },
    },
    HostList: obj({ total: int, hosts: arr(ref('HostEntry')) }),
    Neighbour: obj({ name: str, kind: str, cost: { type: 'number' } }),
    Route: route,
    HostAlert: obj({
      alert: str, group: str, severity: str, text: str,
      pages: { ...bool, description: 'A page-severity rule on a machine that may page.' },
    }),
    HostDetail: obj({
      host: ref('Host'),
      neighbours: arr(ref('Neighbour')),
      paths: obj({ from: arr(ref('Route')), to: arr(ref('Route')) }),
      alerts: arr(ref('HostAlert')),
      measured: { anyOf: [ref('MeasuredHost'), { type: 'null' }] },
    }),
    Link: obj({ from: str, to: str, kind: str, cost: { type: 'number' } }),
    LinkList: obj({
      total: int,
      kinds: arr(obj({ kind: str, links: int, cost: { type: 'number' }, text: str })),
      nodes: arr(obj({ name: str, virtual: bool })),
      links: arr(ref('Link')),
    }),
    PathList: obj({
      algoglyph: nullable(str), total: int, sources: arr(str), targets: arr(str),
      paths: arr(ref('Route')),
    }),
    AlertRule: rule,
    AlertList: obj({
      total: int,
      severities: arr(str),
      groups: arr(str),
      by_severity: arr(obj({ key: str, value: int })),
      alerts: arr(ref('AlertRule')),
    }),
    Decisions: obj({
      adrs: arr(obj({ id: str, title: str, status: str })),
      accepted: int,
      consensus: arr(obj({
        date: str,
        resolutions: int,
        voices: arr(obj({ kind: str, verdicts: str })),
        tally: obj({ approve: int, changes: int, disagree: int, none: int, decision: int }),
      })),
    }),
    MeasuredHost: obj({
      name: str, up: bool, lan: leg, tailnet: leg,
      services: arr(obj({ port: int, proto: str, name: str })),
      system,
    }, ['name', 'up', 'lan', 'tailnet', 'services']),
    Measured: obj({
      vantage: str,
      measured_at: str,
      tools: { type: ['array', 'object'] },
      hosts: arr(ref('MeasuredHost')),
      internet: obj({ hops: arr(hop) }),
    }),
    EntityTable: obj({
      name: str, kind: str, label: str, plural: str, catalogue: str, base: str, total: int,
      columns: arr(obj({ name: str, type: { type: 'string', enum: ['INTEGER', 'REAL', 'TEXT'] } })),
      rows: arr({ type: 'object', required: ['id', 'title', 'lead', 'page'] }),
    }),
    OpenAPI: { type: 'object', required: ['openapi', 'info', 'paths', 'components'] },
  };
}

const TYPE = {
  null: (v) => v === null,
  array: Array.isArray,
  object: (v) => typeof v === 'object' && v !== null && !Array.isArray(v),
  string: (v) => typeof v === 'string',
  number: (v) => typeof v === 'number' && Number.isFinite(v),
  integer: Number.isInteger,
  boolean: (v) => typeof v === 'boolean',
};

// The first violation of `schema` by `value` as "where: why", or null. `defs` resolves $ref.
export function validate(schema, value, defs, where = '$') {
  if (schema.$ref) {
    const target = defs[schema.$ref.split('/').pop()];
    if (!target) return `${where}: unresolved ${schema.$ref}`;
    return validate(target, value, defs, where);
  }
  if (schema.anyOf) {
    const errors = schema.anyOf.map((s) => validate(s, value, defs, where));
    if (errors.every(Boolean)) return errors.join('; ');
  }
  for (const part of schema.allOf || []) {
    const e = validate(part, value, defs, where);
    if (e) return e;
  }
  if (schema.type) {
    const types = [].concat(schema.type);
    if (!types.some((t) => TYPE[t](value))) return `${where}: expected ${types.join(' or ')}`;
  }
  if (schema.enum && !schema.enum.includes(value)) return `${where}: not one of ${schema.enum.join(', ')}`;
  if (TYPE.array(value) && schema.items) {
    for (const [i, item] of value.entries()) {
      const e = validate(schema.items, item, defs, `${where}[${i}]`);
      if (e) return e;
    }
  }
  if (TYPE.object(value)) {
    for (const key of schema.required || []) if (!(key in value)) return `${where}: missing ${key}`;
    const props = schema.properties || {};
    for (const [key, v] of Object.entries(value)) {
      if (props[key]) {
        const e = validate(props[key], v, defs, `${where}.${key}`);
        if (e) return e;
      } else if (schema.additionalProperties === false) {
        return `${where}: unexpected ${key}`;
      }
    }
  }
  return null;
}

// ---- The files.

const PATHS = [
  ['/api/index.json', 'Index', 'The API\'s files, its revision, and where llms.txt and the MCP server are'],
  ['/api/health.json', 'Health', 'The commit the site was built from'],
  ['/api/hosts.json', 'HostList', 'Every machine with its facts'],
  ['/api/hosts/{name}.json', 'HostDetail', 'One machine: facts, neighbours, paths, alerts, measurements'],
  ['/api/links.json', 'LinkList', 'Every link, the link kinds and the nodes they join'],
  ['/api/paths.json', 'PathList', 'Shortest paths computed with algoglyph'],
  ['/api/alerts.json', 'AlertList', 'Every alert rule'],
  ['/api/decisions.json', 'Decisions', 'Architecture decisions and consensus rounds'],
  ['/api/measured.json', 'Measured', 'What a vantage point measured: reachability, latency, hops'],
  ['/api/entities/{kind}.json', 'EntityTable', 'Every entity of one kind as a table (columns and rows), the answer of its MCP and WebMCP tool'],
  ['/api/openapi.json', 'OpenAPI', 'This document'],
];

export function paths(data) {
  return PATHS.filter(([p]) => p !== '/api/measured.json' || data.measured);
}

export function componentOf(rel) {
  const path = `/${rel}`;
  const hit = PATHS.find(([p]) => {
    const [pre, post] = p.split(/\{\w+\}/);
    if (post === undefined) return p === path;
    const name = path.slice(pre.length, path.length - post.length);
    return path.startsWith(pre) && path.endsWith(post) && NAME.test(name);
  });
  return hit ? hit[1] : null;
}

export function openapi(data, built) {
  const doc = {};
  for (const [path, component, summary] of paths(data)) {
    const get = {
      summary,
      operationId: component.charAt(0).toLowerCase() + component.slice(1),
      tags: [path.includes('{name}') || path.endsWith('hosts.json') ? 'hosts' : 'site'],
      responses: {
        200: { description: summary, content: { 'application/json': { schema: ref(component) } } },
      },
    };
    if (path.includes('{name}')) {
      get.parameters = [{
        name: 'name', in: 'path', required: true, description: 'A machine\'s public name.',
        schema: { type: 'string', enum: data.hosts.map((h) => h.name) },
      }];
      get.responses[404] = { description: 'No machine has that name (the Pages 404 page).' };
    }
    if (path.includes('{kind}')) {
      get.parameters = [{
        name: 'kind', in: 'path', required: true, description: 'An entity kind, as its tool names it.',
        schema: { type: 'string', enum: entityTools().map((t) => t.name) },
      }];
      get.responses[404] = { description: 'No entity kind has that name (the Pages 404 page).' };
    }
    doc[path] = { get };
  }
  return {
    openapi: '3.1.0',
    info: {
      title: 'homenet static JSON API',
      version: API_VERSION,
      description: `The public data of homenet (${SCHEMA}) as static files on GitHub Pages, `
        + 'generated with the site (site/src/lib/api.mjs). The same answers, and routes and DNS '
        + `computed on request, come from the stdio MCP server: ${MCP_COMMAND}.`,
    },
    servers: [{ url: PAGES_URL }],
    paths: doc,
    components: { schemas: schemas() },
    'x-revision': built.commit,
  };
}

export function llmsTxt(data, eco, built) {
  const s = summary(data);
  const statement = data.positioning?.statement
    || `homenet documents one owner's home and lab network from a single inventory.`;
  const api = (file, text) => `- [${file}](${PAGES_URL}${file}): ${text}`;
  const files = paths(data).filter(([p]) => !p.includes('{'))
    .map(([p, , text]) => api(p.slice(1), text));
  return [
    '# homenet',
    '',
    `> ${statement}`,
    '',
    `The site is derived from one public data file (${SCHEMA}): ${s.hosts} machines, `
      + `${s.links} links of ${s.kinds} kinds, ${s.resolvers} DNS resolvers, `
      + `${alertRules(data).rules.length} alert rules and ${s.adrs} architecture decisions. `
      + `Names are public aliases; no address, MAC or real name is published. Built from commit ${built.commit}.`,
    '',
    '## Pages',
    '',
    ...PAGES.map((pg) => `- [${pg.title}](${PAGES_URL}${pg.file}): ${pg.lead}`),
    '',
    '## API',
    '',
    `Static JSON under ${PAGES_URL}api/, every file checked against the OpenAPI 3.1 document.`,
    '',
    ...files,
    `- api/hosts/{name}.json for ${data.hosts.map((h) => h.name).join(', ')}`,
    `- api/entities/{kind}.json for ${entityTools().map((t) => t.name).join(', ')}`,
    '',
    '## MCP',
    '',
    'A stdio MCP server in the source repository (site/mcp/server.mjs) answers over the same data.',
    `Register it with Claude Code: \`${MCP_COMMAND}\` (after \`yarn --cwd site install\`).`,
    '',
    ...TOOLS.map((t) => `- ${t.name}(${Object.keys(t.inputSchema.properties).join(', ')}): ${t.description}`),
    '',
    '## Optional',
    '',
    `- [data/homenet.json](${PAGES_URL}data/homenet.json): the whole public data file`,
    `- [data/ecosystem.json](${PAGES_URL}data/ecosystem.json): ${eco.repos.length} related public repositories`,
    '',
  ].join('\n');
}

// Every file, keyed by its path under the site's root. Host names must be safe file names.
export function apiFiles(data, eco, built) {
  const out = {};
  out['api/health.json'] = { status: 'ok', service: SERVICE, schema: data.schema, commit: built.commit };
  out['api/hosts.json'] = hostList(data);
  for (const h of data.hosts) {
    if (!NAME.test(h.name)) throw new Error(`host name ${JSON.stringify(h.name)} cannot name a file`);
    out[`api/hosts/${h.name}.json`] = hostDetail(data, h.name);
  }
  out['api/links.json'] = {
    total: data.links.length,
    kinds: linkKinds(data),
    nodes: nodes(data).map((n) => ({ name: n.name, virtual: n.virtual })),
    links: data.links,
  };
  const p = algoglyphPaths(data);
  out['api/paths.json'] = {
    algoglyph: p.version, total: p.routes.length, sources: p.from, targets: p.to, paths: p.routes,
  };
  out['api/alerts.json'] = alertList(data);
  out['api/decisions.json'] = decisions(data);
  if (data.measured) out['api/measured.json'] = data.measured;
  for (const t of entityTools()) out[`api/entities/${t.name}.json`] = t.run(data, {}, { eco });
  out['api/openapi.json'] = openapi(data, built);
  const listed = [...Object.keys(out), 'api/index.json', 'llms.txt'].sort();
  out['api/index.json'] = {
    name: 'homenet static JSON API', revision: built.commit, openapi: 'api/openapi.json',
    llms: 'llms.txt', mcp: MCP_COMMAND, files: listed,
  };
  out['llms.txt'] = llmsTxt(data, eco, built);
  return out;
}

// Check every JSON file against its component in the OpenAPI document it ships with.
export function check(files) {
  const defs = files['api/openapi.json'].components.schemas;
  for (const [rel, value] of Object.entries(files)) {
    if (!rel.endsWith('.json')) continue;
    const c = componentOf(rel);
    if (!c) throw new Error(`${rel}: no OpenAPI path`);
    const e = validate(defs[c], value, defs);
    if (e) throw new Error(`${rel}: ${e}`);
  }
  return files;
}

// Run a tool by name; arguments are checked against its input schema first. `ctx` carries what
// the public data file does not: the ecosystem (`eco`) and the SQL engine (`SQL`, sql.js).
export function callTool(data, name, args = {}, ctx = {}) {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) throw new Error(`unknown tool ${name}`);
  const e = validate(tool.inputSchema, args, {}, 'arguments');
  if (e) throw new Error(e);
  return tool.run(data, args, ctx);
}
