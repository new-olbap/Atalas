// node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { drain } = require('./server.js');

test('drain émet seulement les lignes complètes, même coupées au milieu d’un caractère', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'claude-sys-')), 't.jsonl'), out = [];
  const e = Buffer.from('é'); // 2 octets
  fs.writeFileSync(file, Buffer.concat([Buffer.from('a\nb'), e.subarray(0, 1)]));
  drain(file, l => out.push(l));
  assert.deepStrictEqual(out, ['a']);
  fs.appendFileSync(file, Buffer.concat([e.subarray(1), Buffer.from('c\n')]));
  drain(file, l => out.push(l));
  drain(file, l => out.push(l)); // rien de nouveau
  assert.deepStrictEqual(out, ['a', 'béc']);
});

test('/say refuse les autres sites et passe le message à claude par stdin', { skip: process.platform === 'win32' }, async () => {
  const { spawn } = require('child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-sys-')), port = 4791, url = `http://localhost:${port}/say`;
  // Faux claude : refuse de reprendre la session (comme le vrai quand elle est vide), accepte d'en ouvrir une neuve.
  fs.writeFileSync(path.join(dir, 'claude'), `#!/bin/sh\necho "$@" >> "${dir}/calls"\ncase "$*" in *--resume*) echo "No conversation found" >&2; exit 1;; esac\necho "$@" > "${dir}/args"\ncat > "${dir}/stdin"\n`, { mode: 0o755 });
  fs.writeFileSync(path.join(dir, 's.jsonl'), JSON.stringify({ sessionId: '11111111-2222-3333-4444-555555555555', cwd: dir }) + '\n');
  const srv = spawn(process.execPath, [path.join(__dirname, 'server.js'), dir], { env: { ...process.env, PORT: port, PATH: dir + ':' + process.env.PATH } });
  try {
    await new Promise(ok => srv.stdout.once('data', ok));
    assert.strictEqual((await fetch(url, { method: 'POST', body: 'x', headers: { origin: 'http://evil.example' } })).status, 403);
    assert.strictEqual((await fetch(url, { method: 'POST', body: 'x' })).status, 403); // sans Origin
    assert.strictEqual((await fetch(url, { method: 'POST', body: 'salut "; rm -rf /', headers: { origin: `http://localhost:${port}` } })).status, 202);
    await new Promise(ok => setTimeout(ok, 500));
    assert.strictEqual(fs.readFileSync(path.join(dir, 'stdin'), 'utf8'), 'salut "; rm -rf /');
    assert.strictEqual(fs.readFileSync(path.join(dir, 'args'), 'utf8').trim(), '-p --permission-mode acceptEdits');
    assert.strictEqual(fs.readFileSync(path.join(dir, 'calls'), 'utf8').trim().split('\n').length, 2); // reprise refusée, puis session neuve
  } finally { srv.kill(); }
});
