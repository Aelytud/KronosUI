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

/** Widgets the kit already has; a second implementation in an app drifts away from it. */
const OWN_WIDGETS: [RegExp, string][] = [
  [/type=["']range["']/, 'Slider'],
  [/type=["']radio["']|role=["']radio(?:group)?["']/, 'RadioGroup, ChoiceGrid or Segmented'],
  [/role=["']switch["']/, 'Switch'],
  [/role=["'](?:combobox|listbox)["']/, 'Combobox or Select'],
  [/role=["']tab(?:list)?["']/, 'Tabs'],
  [/role=["']menu["']/, 'Dropdown or ContextMenu'],
  [/<dialog\b|role=["'](?:alert)?dialog["']/, 'Dialog, ConfirmDialog or Drawer'],
  [/<table\b/, 'Table'],
  [/<select\b/, 'Select'],
  [/gravatar\.com/, 'Avatar']
];

/** Class names of things that open over the page. */
const FLOATING_NAME_RE = /[.\w-]*(?:menu|dropdown|popover|popup|pop|flyout|suggest(?:ions?)?|tooltip|panel-open)(?![\w])/i;

/**
 * A menu placed by hand (`position: absolute` below its button) is cut off by the first card that
 * hides its overflow. The kit's popups and the `anchored` action sit above everything.
 */
function handMadePopups(css: string, firstLine: number): { line: number; snippet: string }[] {
  const out: { line: number; snippet: string }[] = [];
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
  for (const m of plain.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    const [selector, body] = [m[1] ?? '', m[2] ?? ''];
    if (!/position\s*:\s*(?:absolute|fixed)/.test(body)) continue;
    // Marks and lines inside a menu are drawn that way, too; the menu itself is the last name.
    const isPopup = selector.split(',').some((s) => {
      const last = s.trim().split(/[\s>+~]+/).at(-1) ?? '';
      return !last.includes('::') && FLOATING_NAME_RE.test(last.replace(/:global|[()]/g, ''));
    });
    const hangs = /(?:^|[;\s])(?:top|bottom)\s*:\s*(?:100%|calc\(\s*100%)/.test(body) && /z-index\s*:/.test(body);
    if (!isPopup && !hangs) continue;
    const at = (m.index ?? 0) + (selector.length - selector.trimStart().length);
    out.push({ line: firstLine + plain.slice(0, at).split('\n').length - 1, snippet: `${selector.trim().replace(/\s+/g, ' ')} { position: ... }` });
  }
  return out;
}

const SPACING_PROP_RE =
  /\b(?:row-gap|column-gap|gap|padding(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?|margin(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?)\s*:\s*([^;}{]+)/gi;

function hasRawSpacingPx(cssLine: string): boolean {
  SPACING_PROP_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = SPACING_PROP_RE.exec(cssLine)) !== null) {
    const val = m[1] ?? '';
    // Strip var(--foo, 32px) fallback values before checking for raw pixel literals.
    const withoutVars = val.replace(/var\([^)]*\)/g, '');
    if (/(?<![\w-])(?:[3-9]|[1-9]\d+)px\b/.test(withoutVars)) {
      return true;
    }
  }
  return false;
}

function lintFile(filePath: string): Violation[] {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  const violations: Violation[] = [];
  const ext = path.extname(filePath);

  const styles =
    ext === '.css'
      ? [{ css: content, line: 1 }]
      : ext === '.svelte'
        ? [...content.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => ({ css: m[1] ?? '', line: content.slice(0, (m.index ?? 0) + m[0].indexOf('>') + 1).split('\n').length }))
        : [];
  for (const { css, line } of styles) {
    for (const found of handMadePopups(css, line)) {
      if ([found.line - 2, found.line - 1].some((i) => /kronos-lint-disable/.test(lines[i] ?? ''))) continue;
      violations.push({ file: filePath, line: found.line, rule: 'no-hand-made-popup (use Dropdown, Popover or the anchored action)', snippet: found.snippet });
    }
  }

  let inStyle = false;
  let inScript = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    const prev = i > 0 ? (lines[i - 1] ?? '') : '';

    if (ext === '.svelte') {
      if (/<style\b/i.test(line)) inStyle = true;
      if (/<script\b/i.test(line)) inScript = true;
    }

    const disabled =
      prev.includes('kronos-lint-disable-next-line') || line.includes('kronos-lint-disable-line');

    if (!disabled) {
      if (/transition\s*:\s*all\b/i.test(line)) {
        violations.push({
          file: filePath,
          line: i + 1,
          rule: 'no-transition-all',
          snippet: line.trim()
        });
      }

      if (/\buppercase\b|\btracking-(?:tighter|tight|normal|wide|wider|widest|\[)/.test(line)) {
        if (
          /class=|text-transform\s*:\s*uppercase/.test(line) ||
          (ext === '.svelte' && /["'` ][a-z0-9-: ]*\b(uppercase|tracking-)/.test(line))
        ) {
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

      // A hairline drawn outside its box sits 1px off everything it should line up with.
      if (
        (ext === '.css' || ext === '.svelte') &&
        /box-shadow\s*:/.test(line) &&
        /(?<!inset )(?<![\w.] )(?<![\w.])0 0 0 1px (?!transparent|currentColor|var\(--bg-)/.test(line.replace(/inset 0 0 0 1px/g, ''))
      ) {
        violations.push({ file: filePath, line: i + 1, rule: 'no-outer-hairline (use inset 0 0 0 1px)', snippet: line.trim() });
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

      if (
        (ext === '.css' || ext === '.svelte') &&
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

      const own = ext === '.svelte' && !inScript && !inStyle ? OWN_WIDGETS.find(([re]) => re.test(line)) : undefined;
      if (own) {
        violations.push({ file: filePath, line: i + 1, rule: `use-kit-component (${own[1]})`, snippet: line.trim() });
      }

      if (/\b(?:KpiStrip|KpiItem)\b|\.u-kpis?\b/.test(line)) {
        violations.push({
          file: filePath,
          line: i + 1,
          rule: 'no-banned-kpi-strip',
          snippet: line.trim()
        });
      }

      if (ext === '.svelte' && !inStyle && !inScript) {
        if (
          /style\s*=\s*["'][^"']*(?:\b(?:row-gap|column-gap|gap|padding(?:-[a-z-]+)?|margin(?:-[a-z-]+)?|font-size)\s*:|display\s*:\s*(?:flex|grid))/.test(
            line
          )
        ) {
          violations.push({
            file: filePath,
            line: i + 1,
            rule: 'no-inline-layout-style',
            snippet: line.trim()
          });
        }

        if (/<details\b/i.test(line)) {
          violations.push({
            file: filePath,
            line: i + 1,
            rule: 'no-native-details',
            snippet: line.trim()
          });
        }

        if (/<table\b/.test(line)) {
          violations.push({
            file: filePath,
            line: i + 1,
            rule: 'no-raw-table-tag',
            snippet: line.trim()
          });
        }
      }

      if ((ext === '.css' || (ext === '.svelte' && inStyle)) && hasRawSpacingPx(line)) {
        violations.push({
          file: filePath,
          line: i + 1,
          rule: 'no-raw-spacing-px',
          snippet: line.trim()
        });
      }
    }

    if (ext === '.svelte') {
      if (/<\/style>/i.test(line)) inStyle = false;
      if (/<\/script>/i.test(line)) inScript = false;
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
