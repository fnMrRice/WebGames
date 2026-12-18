// Fixed positions for regression tests of specific hint techniques only.
const fs = require('node:fs');
const ts = require('typescript');
module.exports = ['bank', 'jigsaw-bank'].map(name =>
  ts.transpile(fs.readFileSync(require.resolve('../src/' + name + '.ts'), 'utf8'),
    {target: ts.ScriptTarget.ES2022})).join('\n');
