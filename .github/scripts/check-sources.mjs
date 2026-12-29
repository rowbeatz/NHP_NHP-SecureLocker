// Syntax check for sources that ship as is: node .github/scripts/check-sources.mjs [--known=<file>]
// .gs parses alone and together (Apps Script loads one shared scope); .js passes `node --check`;
// .html has balanced tags, and its inline scripts and Apps Script scriptlets parse; .json parses.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import vm from 'node:vm';

// --known=<file>: broken before this check existed, listed in BUILD.md. Reported, not fatal.
// Once such a file passes, the check fails until the flag is removed.
const known = process.argv.slice(2).filter((a) => a.startsWith('--known=')).map((a) => a.slice(8));
const SKIP = new Set(['.git', 'node_modules', 'dist', '.wrangler']);
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
const OPTIONAL_END = new Set('li p td th tr tbody thead tfoot option dt dd'.split(' '));
const errors = [];
let checks = 0;

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  SKIP.has(e.name) ? [] : e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);

function attempt(label, fn) {
  checks++;
  try { fn(); } catch (e) { errors.push(`${label}: ${e.message} (${(e.stack ?? '').split('\n')[0]})`); }
}
const parseJs = (label, code) => attempt(label, () => new vm.Script(code, { filename: label }));

function checkTags(html) {
  const stack = [];
  const text = html.replace(/<!--[\s\S]*?-->|(<(script|style)\b[^>]*>)[\s\S]*?(<\/\2>)/gi, '$1$3');
  for (const [, close, raw, , self] of text.matchAll(/<(\/?)([a-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^"'>])*?)(\/?)>/gi)) {
    const tag = raw.toLowerCase();
    if (VOID.has(tag) || self) continue;
    if (!close) { stack.push(tag); continue; }
    while (stack.length && stack.at(-1) !== tag && OPTIONAL_END.has(stack.at(-1))) stack.pop();
    if (stack.pop() !== tag) throw new Error(`</${tag}> does not match the open tag`);
  }
  const open = stack.filter((t) => !OPTIONAL_END.has(t));
  if (open.length) throw new Error(`not closed: ${open.join(', ')}`);
}

const files = walk('.');
const scopes = new Map();
for (const file of files) {
  const ext = extname(file);
  if (ext === '.json') attempt(file, () => JSON.parse(readFileSync(file, 'utf8')));
  if (ext === '.js') {
    attempt(file, () => {
      try { execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' }); } catch (e) {
        throw new Error(String(e.stderr).match(/^\w*Error: .*$/m)?.[0] ?? e.message);
      }
    });
  }
  if (ext === '.gs') {
    const code = readFileSync(file, 'utf8');
    parseJs(file, code);
    if (!known.includes(file)) scopes.set(dirname(file), `${scopes.get(dirname(file)) ?? ''}${code}\n;`);
  }
  if (ext === '.html') {
    const source = readFileSync(file, 'utf8');
    const scriptlets = [...source.matchAll(/<\?(!?=)?([\s\S]*?)\?>/g)].map(([, out, code]) => (out ? `(${code.replace(/;\s*$/, '')});` : code));
    if (scriptlets.length) parseJs(`${file} (scriptlets)`, `(function () {${scriptlets.join('\n')}\n})`);
    const html = source.replace(/<\?!?=[\s\S]*?\?>/g, '0').replace(/<\?[\s\S]*?\?>/g, '');
    attempt(`${file} (tags)`, () => checkTags(html));
    for (const [, attrs, code] of html.matchAll(/<!--[\s\S]*?-->|<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (attrs !== undefined && !/\bsrc=|type=["'](?:module|application\/)/i.test(attrs)) parseJs(`${file} (inline script)`, code);
    }
  }
}
for (const [dir, code] of scopes) parseJs(`${dir} (all scripts together)`, code);

const isAbout = (e, k) => e.startsWith(`${k} `) || e.startsWith(`${k}:`);
const isKnown = (e) => known.some((k) => isAbout(e, k));
const fatal = errors.filter((e) => !isKnown(e));
for (const k of known) if (!errors.some((e) => isAbout(e, k))) fatal.push(`${k}: passes now, remove --known=${k}`);
if (!checks) fatal.push('nothing was checked');
for (const e of errors.filter(isKnown)) console.log(`KNOWN ${e}`);
for (const e of fatal) console.error(`FAIL ${e}`);
console.log(`${checks} checks, ${fatal.length} failed, ${errors.filter(isKnown).length} known`);
process.exit(fatal.length ? 1 : 0);
