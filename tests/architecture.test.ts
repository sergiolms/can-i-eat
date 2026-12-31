import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import ts from 'typescript';
import { describe, it, expect } from 'vitest';

const root = resolve('src');
function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? files(join(dir, entry.name))
      : /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')
        ? [join(dir, entry.name)]
        : [],
  );
}
function imports(file: string) {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const names: string[] = [];
  function visit(node: ts.Node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    )
      names.push(node.moduleSpecifier.text);
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length === 1 &&
      ts.isStringLiteral(node.arguments[0])
    )
      names.push(node.arguments[0].text);
    ts.forEachChild(node, visit);
  }
  visit(source);
  return names.filter((name) => name.startsWith('.'));
}
function resolveModule(file: string, specifier: string) {
  const base = resolve(dirname(file), specifier);
  return [base + '.ts', base + '.tsx', join(base, 'index.ts'), join(base, 'index.tsx')].find(
    existsSync,
  );
}
const rel = (file: string) => relative(root, file).split(sep);
const graph = new Map(
  files(root).map((file) => [
    file,
    imports(file).flatMap((name) => {
      const target = resolveModule(file, name);
      return target ? [target] : [];
    }),
  ]),
);

describe('vertical slice boundaries', () => {
  it('allows cross-feature imports only through public APIs and prevents reverse dependencies', () => {
    const invalid: string[] = [];
    for (const [file, targets] of graph)
      for (const target of targets) {
        const from = rel(file),
          to = rel(target);
        const cross = to[0] === 'features' && (from[0] !== 'features' || from[1] !== to[1]);
        if (
          (from[0] === 'shared' && to[0] !== 'shared') ||
          (from[0] === 'features' && to[0] === 'app') ||
          (cross && to[2] !== 'index.ts')
        )
          invalid.push(from.join('/') + ' → ' + to.join('/'));
      }
    expect(invalid).toEqual([]);
  });
  it('keeps the dependency graph acyclic, including lazy modules', () => {
    const complete = new Set<string>(),
      active = new Set<string>(),
      cycles: string[] = [];
    function walk(file: string, path: string[]) {
      if (active.has(file)) {
        cycles.push([...path, file].map((f) => rel(f).join('/')).join(' → '));
        return;
      }
      if (complete.has(file)) return;
      active.add(file);
      for (const target of graph.get(file) || []) walk(target, [...path, file]);
      active.delete(file);
      complete.add(file);
    }
    for (const file of graph.keys()) walk(file, []);
    expect(cycles).toEqual([]);
  });
});
