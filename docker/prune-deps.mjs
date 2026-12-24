// Убирает из папки `pnpm deploy` пакеты, которые не нужны в рантайме.
//
// Зачем: у @prisma/client есть НЕОБЯЗАТЕЛЬНЫЕ peer-зависимости `prisma` (CLI)
// и `typescript`. В монорепе pnpm связывает их с клиентом, и `deploy --prod`
// тащит в образ весь CLI Prisma (Studio, движки миграций, встроенный Postgres…),
// хотя приложению он не нужен.
//
// Как: идём по графу зависимостей от `dependencies` приложения. Переходим только
// по dependencies, optionalDependencies и ОБЯЗАТЕЛЬНЫМ peerDependencies.
// Всё в node_modules/.pnpm, до чего не дошли, удаляем.
//
// Использование: node prune-deps.mjs /prod/worker

import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? '.');
const nm = path.join(root, 'node_modules');
const store = path.join(nm, '.pnpm');

const readPkg = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));

/** Имена, по которым идём дальше: всё, кроме devDependencies и необязательных peer'ов. */
function runtimeDeps(pkg) {
  const peerMeta = pkg.peerDependenciesMeta ?? {};
  const peers = Object.keys(pkg.peerDependencies ?? {}).filter((n) => !peerMeta[n]?.optional);
  return [
    ...Object.keys(pkg.dependencies ?? {}),
    ...Object.keys(pkg.optionalDependencies ?? {}),
    ...peers,
  ];
}

/** Папка node_modules, в которой лежит пакет (у scoped-пакетов на уровень выше). */
function parentNodeModules(pkgDir, name) {
  return name.startsWith('@') ? path.dirname(path.dirname(pkgDir)) : path.dirname(pkgDir);
}

/** Как Node нашёл бы зависимость `name` из пакета `pkgDir` (для раскладки pnpm). */
function resolveDep(pkgDir, pkgName, name) {
  const candidates = [
    path.join(pkgDir, 'node_modules', name),
    path.join(parentNodeModules(pkgDir, pkgName), name),
    path.join(store, 'node_modules', name), // общий hoist pnpm
  ];
  for (const c of candidates) {
    try {
      return fs.realpathSync(c);
    } catch {}
  }
  return null; // необязательная зависимость под другую платформу и т.п.
}

/** "…/.pnpm/<entry>/node_modules/…" → "<entry>" */
function storeEntry(realPath) {
  const rel = path.relative(store, realPath);
  return rel.startsWith('..') ? null : rel.split(path.sep)[0];
}

const keep = new Set();
const seen = new Set();
const queue = [];

for (const name of runtimeDeps(readPkg(root))) {
  const p = resolveDep(root, '', name) ?? (() => { try { return fs.realpathSync(path.join(nm, name)); } catch { return null; } })();
  if (p) queue.push([p, name]);
}

while (queue.length) {
  const [dir, name] = queue.pop();
  if (seen.has(dir)) continue;
  seen.add(dir);

  const entry = storeEntry(dir);
  if (entry) keep.add(entry);

  let pkg;
  try {
    pkg = readPkg(dir);
  } catch {
    continue;
  }
  for (const dep of runtimeDeps(pkg)) {
    const p = resolveDep(dir, name, dep);
    if (p) queue.push([p, dep]);
  }
}

let removed = 0;
for (const entry of fs.readdirSync(store)) {
  if (entry === 'node_modules' || entry.startsWith('.') || keep.has(entry)) continue;
  fs.rmSync(path.join(store, entry), { recursive: true, force: true });
  removed++;
}

// ссылки в общем hoist, которые теперь ведут в никуда
const hoist = path.join(store, 'node_modules');
function dropDangling(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir)) {
    const p = path.join(dir, e);
    const st = fs.lstatSync(p);
    if (st.isSymbolicLink()) {
      if (!fs.existsSync(p)) fs.unlinkSync(p);
    } else if (st.isDirectory() && e.startsWith('@')) {
      dropDangling(p);
      if (fs.readdirSync(p).length === 0) fs.rmdirSync(p);
    }
  }
}
dropDangling(hoist);

console.log(`prune-deps: kept ${keep.size} packages, removed ${removed}`);
