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
