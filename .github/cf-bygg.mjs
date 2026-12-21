// Gjør et Vercel-repo klart for Cloudflare Pages uten å endre repoet. vercel.json og api/ er fortsatt fasiten,
// så samme main kan ligge hos begge til DNS er flyttet, og vi kan gå tilbake ved å peke DNS til Vercel igjen.
//   node cf-bygg.mjs <repo> <utmappe> [--vert=<prosjekt>.pages.dev]
//   cd <utmappe> && wrangler pages deploy public --project-name <prosjekt> --branch main
import fs from 'node:fs';
import { join, dirname, resolve } from 'node:path';

const [repo, ut] = process.argv.slice(2).filter((a) => !a.startsWith('--')).map((p) => resolve(p));
if (!repo || !ut) { console.error('Bruk: node cf-bygg.mjs <repo> <utmappe> [--vert=<prosjekt>.pages.dev]'); process.exit(1); }
if (fs.existsSync(ut) && fs.readdirSync(ut).length) { console.error(`${ut} er ikke tom`); process.exit(1); }
const v = JSON.parse(fs.readFileSync(join(repo, 'vercel.json'), 'utf8'));
// Det vi ikke oversetter, skal stoppe bygget i stedet for å forsvinne stille.
const ukjent = Object.keys(v).filter((k) => !['framework', 'installCommand', 'buildCommand', 'outputDirectory', 'cleanUrls', 'trailingSlash', 'redirects', 'headers'].includes(k));
if (ukjent.length || [...(v.redirects ?? []), ...(v.headers ?? [])].some((r) => r.has || r.missing)) { console.error(`vercel.json har noe skriptet ikke kan: ${ukjent.join(', ') || 'has/missing'}`); process.exit(1); }

const pub = join(ut, 'public');
const IKKE = /^(\.git|\.github|\.gitignore|\.vercel|\.vercelignore|api|verktoy|node_modules|vercel\.json|README\.md|cf-bygg\.mjs)$/;
const kilde = join(repo, v.outputDirectory ?? '.');
fs.mkdirSync(pub, { recursive: true });
for (const f of fs.readdirSync(kilde)) if (!IKKE.test(f)) fs.cpSync(join(kilde, f), join(pub, f), { recursive: true });

// Vercel viser en/index.html på /en. Cloudflare ville sendt /en videre til /en/, så fila må hete en.html.
for (const f of fs.readdirSync(pub, { recursive: true })) {
  if (!f.endsWith('/index.html')) continue;
  const til = join(pub, `${dirname(f)}.html`);
  if (fs.existsSync(til)) { console.error(`Både ${f} og ${dirname(f)}.html finnes`); process.exit(1); }
  fs.renameSync(join(pub, f), til);
}

// «/assets/(css|js)/(.*)» → ['/assets/css/*', '/assets/js/*']
const stier = (s) => {
  const m = s.match(/\(([^()]*\|[^()]*)\)/);
  return m ? m[1].split('|').flatMap((d) => stier(s.replace(m[0], d))) : [s.replaceAll('(.*)', '*')];
};
const headers = (v.headers ?? []).flatMap((r) => stier(r.source).map((s) => [s, ...r.headers.map((h) => `  ${h.key}: ${h.value}`)].join('\n')));
// Bare pages.dev-adressene skjules for Google. Kundens eget domene treffes ikke, så ingenting må fjernes ved bytte av domene.
const vert = process.argv.find((a) => a.startsWith('--vert='))?.slice(7);
if (vert) for (const v of [vert, `:versjon.${vert}`]) headers.push(`https://${v}/*\n  X-Robots-Tag: noindex, nofollow`);
fs.writeFileSync(join(pub, '_headers'), headers.join('\n') + '\n');
fs.writeFileSync(join(pub, '_redirects'), (v.redirects ?? []).flatMap((r) => [r.source, `${r.source}/`].map((s) => `${s} ${r.destination} ${r.statusCode ?? (r.permanent ? 308 : 307)}`)).join('\n') + '\n');

// Samme mellomledd som i akershus-landskap/landingssider/functions/api/kontakt.js, pluss req.query (meta-lead.js).
const ledd = (navn) => `import handler from '../../api/${navn}';

export async function onRequest({ request, env }) {
  globalThis.process = { env }; // koden leser process.env
  const headers = Object.fromEntries(request.headers);
  headers['x-real-ip'] = request.headers.get('cf-connecting-ip') || '';
  const req = { method: request.method, headers, query: Object.fromEntries(new URL(request.url).searchParams), body: request.method === 'POST' ? await request.text() : undefined };
  const res = { statusCode: 200, h: new Headers({ 'X-Content-Type-Options': 'nosniff' }), setHeader(k, v) { this.h.set(k, v); }, end(b) { this.b = b; } };
  await handler(req, res);
  return new Response(res.b ?? null, { status: res.statusCode, headers: res.h });
}
`;
const api = join(repo, 'api');
if (fs.existsSync(api)) {
  fs.cpSync(api, join(ut, 'api'), { recursive: true });
  fs.mkdirSync(join(ut, 'functions/api'), { recursive: true });
  for (const f of fs.readdirSync(api)) if (f.endsWith('.js') && !f.startsWith('_')) fs.writeFileSync(join(ut, 'functions/api', f), ledd(f));
}
console.log(`✓ ${ut}: ${fs.readdirSync(pub, { recursive: true }).length} filer, ${headers.length} header-regler, ${(v.redirects ?? []).length} omdirigeringer, API: ${fs.existsSync(api) ? fs.readdirSync(join(ut, 'functions/api')).join(', ') : 'ingen'}`);
