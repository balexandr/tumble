// CSS Modules rename animation names per file, so a module can only use
// @keyframes defined in that same file. A name defined anywhere else
// (e.g. index.css) silently never plays.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(__dirname, '../src');
const KEYWORDS = new Set(['none', 'infinite', 'both', 'forwards', 'backwards', 'alternate', 'reverse',
  'normal', 'paused', 'running', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'linear', 'initial', 'inherit']);

function moduleFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? moduleFiles(p) : p.endsWith('.module.css') ? [p] : [];
  });
}

function animationNames(css) {
  const names = new Set();
  for (const [, value] of css.matchAll(/animation(?:-name)?\s*:([^;}]+)/g)) {
    const cleaned = value.replace(/[a-z-]+\([^)]*\)/g, ' '); // drop cubic-bezier(...) etc.
    for (const tok of cleaned.split(/[\s,]+/)) {
      if (/^[a-zA-Z_][\w-]*$/.test(tok) && !KEYWORDS.has(tok)) names.add(tok);
    }
  }
  return names;
}

describe('CSS module animations', () => {
  for (const file of moduleFiles(SRC)) {
    it(`${path.relative(SRC, file)} defines every keyframe it uses`, () => {
      const css = fs.readFileSync(file, 'utf8');
      const defined = new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]));
      const missing = [...animationNames(css)].filter((n) => !defined.has(n));
      expect(missing).toEqual([]);
    });
  }
});
