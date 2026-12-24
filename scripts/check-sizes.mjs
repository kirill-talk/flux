import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE_FILE = path.join(ROOT, 'scripts', 'size-baseline.txt');
export const LIMIT = 400;
const EXTS = new Set(['.js', '.jsx', '.ts', '.tsx', '.kt', '.py']);
const IGNORE_SEGMENTS = ['/node_modules/', '/dist/', '/build/', '/.gradle/', '/android/build/'];

function trackedFiles() {
  const out = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  return out.split('\0').filter(Boolean);
}

function isCheckedSource(rel) {
  const norm = `/${rel}`;
  if (!EXTS.has(path.extname(rel))) return false;
  return !IGNORE_SEGMENTS.some((seg) => norm.includes(seg));
}

function loadBaseline() {
  const map = new Map();
  if (!fs.existsSync(BASELINE_FILE)) return map;
  for (const line of fs.readFileSync(BASELINE_FILE, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.lastIndexOf(':');
    if (idx > 0) map.set(trimmed.slice(0, idx), Number(trimmed.slice(idx + 1)));
  }
  return map;
}

function countLines(absPath) {
  const text = fs.readFileSync(absPath, 'utf8');
  if (!text) return 0;
  return text.endsWith('\n') ? text.split('\n').length - 1 : text.split('\n').length;
}

const baseline = loadBaseline();
const failures = [];
const legacyLeft = [];
let checked = 0;

for (const rel of trackedFiles()) {
  if (!isCheckedSource(rel)) continue;
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) continue;
  checked += 1;
  const lines = countLines(abs);
  const cap = baseline.get(rel);
  if (cap !== undefined) {
    if (lines > cap) failures.push(`${rel}: ${lines} lines (legacy cap ${cap} — cannot grow)`);
    if (lines <= LIMIT) legacyLeft.push(`${rel} (now ${lines} <= ${LIMIT}, remove from baseline)`);
  } else if (lines > LIMIT) {
    failures.push(`${rel}: ${lines} lines (> ${LIMIT})`);
  }
}

console.log(`check-sizes: scanned ${checked} source files (limit ${LIMIT} lines, ${baseline.size} legacy in baseline)`);
if (failures.length) {
  console.error('check-sizes FAILED:');
  for (const f of failures) console.error(`  ${f}`);
  process.exit(1);
}
console.log('check-sizes: OK');
