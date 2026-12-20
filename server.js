#!/usr/bin/env node
// Dashboard live de Claude : suit les transcripts de Claude Code et les pousse au navigateur (SSE).
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');

const DIR = process.argv[2] || path.join(os.homedir(), '.claude', 'projects');
const PORT = Number(process.env.PORT) || 4777;
const offsets = new Map(), partial = new Map(), clients = new Set(), recent = [];

function emit(line) {
  recent.push(line);
  if (recent.length > 300) recent.shift();
  for (const c of clients) c.write(`data: ${line}\n\n`);
}

// Lit les octets ajoutés à `file` depuis le dernier appel et émet chaque ligne complète.
function drain(file, onLine = emit) {
  let size;
  try { size = fs.statSync(file).size; } catch { return; }
  let from = offsets.get(file) ?? 0;
  if (size < from) from = 0; // fichier tronqué
  if (size === from) return;
  const buf = Buffer.alloc(size - from), fd = fs.openSync(file, 'r');
  fs.readSync(fd, buf, 0, buf.length, from);
  fs.closeSync(fd);
  offsets.set(file, size);
  // On ne décode que jusqu'au dernier \n : un caractère UTF-8 coupé reste en attente dans `partial`.
  const data = Buffer.concat([partial.get(file) || Buffer.alloc(0), buf]);
  const end = data.lastIndexOf(10) + 1;
  partial.set(file, data.subarray(end));
  data.toString('utf8', 0, end).split('\n').filter(Boolean).forEach(onLine);
}

async function proxy(target, res) {
  const u = new URL(target);
  if (!/^https?:$/.test(u.protocol)) throw new Error('http(s) uniquement');
  const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0' } });
  const type = r.headers.get('content-type') || 'text/html';
  let body = Buffer.from(await r.arrayBuffer());
  if (type.includes('html')) body = `<base href="${r.url.replace(/"/g, '%22')}">` + body;
  // CSP sandbox : la page distante n'exécute aucun script et n'a jamais l'origine du dashboard.
  res.writeHead(200, { 'content-type': type, 'content-security-policy': 'sandbox' });
  res.end(body);
}

function start() {
  if (!fs.existsSync(DIR)) {
    console.error(`Dossier introuvable : ${DIR}\nLance Claude Code une fois, ou passe le dossier des transcripts en argument.`);
    process.exit(1);
  }
  // Les sessions passées sont ignorées ; seule la plus récente est rejouée (ses 2 derniers Mo).
  let newest, newestM = 0;
  for (const f of fs.readdirSync(DIR, { recursive: true })) {
    if (!f.endsWith('.jsonl')) continue;
    const file = path.join(DIR, f), s = fs.statSync(file);
    offsets.set(file, s.size);
    if (s.mtimeMs > newestM) { newestM = s.mtimeMs; newest = file; }
  }
  if (newest) { offsets.set(newest, Math.max(0, offsets.get(newest) - 2e6)); drain(newest); }
  // shortcut: fs.watch récursif ne marche pas sur certains disques réseau, passer à un setInterval(drain) si rien n'arrive.
  fs.watch(DIR, { recursive: true }, (_, f) => f && f.endsWith('.jsonl') && drain(path.join(DIR, f)));

  http.createServer((req, res) => {
    // Refuse tout Host non local : sans ça un site malveillant lirait les transcripts par DNS rebinding.
    if (!/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host || '')) return res.writeHead(403).end();
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
      for (const l of recent) res.write(`data: ${l}\n\n`);
      clients.add(res);
      req.on('close', () => clients.delete(res));
    } else if (url.pathname === '/proxy') {
      proxy(url.searchParams.get('url'), res).catch(e => res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' }).end(`Page inaccessible : ${e.message}`));
    } else if (url.pathname === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
    } else res.writeHead(404).end();
  }).listen(PORT, '127.0.0.1', () => console.log(`CLAUDE.SYS → http://localhost:${PORT}  (suit ${DIR})`));
}

if (require.main === module) start();
module.exports = { drain };
