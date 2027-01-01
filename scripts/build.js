// Сборка: src/*.js -> обфусцированный inline-скрипт внутри *.html
// Запуск: npm run build
// ВНИМАНИЕ: обфускация — это не защита секретов. Реальная защита — правила RTDB
// (database.rules.json) и серверная проверка прав (Cloud Functions).
const fs = require('fs');
const path = require('path');
const JavaScriptObfuscator = require('javascript-obfuscator');

const ROOT = path.resolve(__dirname, '..');
const TARGETS = [
  { name: 'index', reserved: [] },
  { name: 'bot', reserved: ['^deleteBot$', '^copyToken$'] },
  { name: 'mirrors', reserved: [] },
];

for (const t of TARGETS) {
  const src = fs.readFileSync(path.join(ROOT, 'src', t.name + '.js'), 'utf8');
  const tpl = fs.readFileSync(path.join(ROOT, 'src', t.name + '.template.html'), 'utf8');
  // IIFE: локальные имена не попадают в глобальную область и переименовываются
  const wrapped = '(function(){\n' + src + '\n})();';
  const result = JavaScriptObfuscator.obfuscate(wrapped, {
    compact: true,
    identifierNamesGenerator: 'hexadecimal',
    renameGlobals: false,
    stringArray: true,
    stringArrayEncoding: ['base64'],
    stringArrayThreshold: 0.75,
    stringArrayRotate: true,
    stringArrayShuffle: true,
    splitStrings: false,
    controlFlowFlattening: false,
    deadCodeInjection: false,
    selfDefending: false,
    debugProtection: false,
    unicodeEscapeSequence: false,
    reservedNames: t.reserved,
  });
  const html = tpl.replace('<!-- INJECT_OBFUSCATED_JS -->', () => '<script>' + result.getObfuscatedCode() + '</script>');
  fs.writeFileSync(path.join(ROOT, t.name + '.html'), html);
  console.log('built', t.name + '.html', html.length, 'bytes');
}
