#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

interface Violation {
  file: string;
  line: number;
  rule: string;
  snippet: string;
}

const TARGET_EXTENSIONS = new Set(['.svelte', '.css', '.ts']);
const IGNORE_DIRS = new Set(['node_modules', 'dist', '.svelte-kit', 'build', '.git', 'target']);

function walk(dir: string, out: string[]): void {
  if (!fs.existsSync(dir)) return;
  const stat = fs.statSync(dir);
  if (stat.isFile()) {
    if (TARGET_EXTENSIONS.has(path.extname(dir))) {
      out.push(dir);
    }
    return;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (entry.isFile() && TARGET_EXTENSIONS.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
}

function lintFile(filePath: string): Violation[] {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  const violations: Violation[] = [];
  const ext = path.extname(filePath);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    const prev = i > 0 ? (lines[i - 1] ?? '') : '';
    if (prev.includes('kronos-lint-disable-next-line') || line.includes('kronos-lint-disable-line')) {
      continue;
    }

    if (/transition\s*:\s*all\b/i.test(line)) {
      violations.push({
        file: filePath,
        line: i + 1,
        rule: 'no-transition-all',
        snippet: line.trim()
      });
    }

    if (/\buppercase\b|\btracking-(?:tighter|tight|normal|wide|wider|widest|\[)/.test(line)) {
      // Allow CSS text-transform: capitalize or string data; flag Tailwind classes / CSS uppercase
      if (/class=|text-transform\s*:\s*uppercase/.test(line) || (ext === '.svelte' && /["'` ][a-z0-9-: ]*\b(uppercase|tracking-)/.test(line))) {
        violations.push({
          file: filePath,
          line: i + 1,
          rule: 'no-uppercase-or-tracking',
          snippet: line.trim()
        });
      }
    }

    if (ext === '.css' && /outline\s*:\s*(?:none|0)\b/.test(line) && !/focus-visible/.test(line)) {
      violations.push({
        file: filePath,
        line: i + 1,
        rule: 'no-outline-none',
        snippet: line.trim()
      });
    }

    const zMatch = line.match(/z-index\s*:\s*(\d+)/);
    if (zMatch && zMatch[1] && Number(zMatch[1]) > 50) {
      violations.push({
        file: filePath,
        line: i + 1,
        rule: 'max-z-index-50',
        snippet: line.trim()
      });
    }

    // Disallow raw hex colors in app styles/components (tokens.json/tokens.css are outside app src)
    if (
      (ext === '.css' || ext === '.svelte') &&
      // (?<!&) skips numeric HTML entities such as &#160; (a non-breaking space).
      /(?<!&)#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/.test(line) &&
      !/<!doctype|xmlns|url\(|href=|#__|\bid=/.test(line)
    ) {
      violations.push({
        file: filePath,
        line: i + 1,
        rule: 'no-raw-hex',
        snippet: line.trim()
      });
    }
  }

  return violations;
}

function main(): void {
  const args = process.argv.slice(2).filter((a) => a !== '--');
  const targets = args.length > 0 ? args : [process.cwd()];
  const files: string[] = [];

  for (const target of targets) {
    walk(path.resolve(process.cwd(), target), files);
  }

  const allViolations = files.flatMap(lintFile);
  if (allViolations.length === 0) {
    console.log(`[kronos-lint] Checked ${files.length} files: 0 violations.`);
    return;
  }

  for (const v of allViolations) {
    console.error(`${v.file}:${v.line} [${v.rule}] ${v.snippet}`);
  }
  console.error(`[kronos-lint] Found ${allViolations.length} violation(s) across ${files.length} files.`);
  process.exit(1);
}

main();
