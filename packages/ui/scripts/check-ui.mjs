#!/usr/bin/env node
/**
 * Looks for cut off and overflowing parts in the gallery (/kit/components), in a real browser.
 *
 *   1. every component exported by the kit is shown in the gallery
 *   2. content: no text shaved off, nothing past the edge of its case, no sideways scrolling page,
 *      controls in one row are equally high
 *   3. popups: each menu, picker and panel is opened in frames that clip, in a dialog, in a drawer
 *      and in the corner of the window; context menu, menu in a panel, tooltip, toast. It has to be whole, in front, and at its control. Escape
 *      closes it and nothing else, and the focus goes back.
 *
 * Playwright is not a dependency of the kit. Point PLAYWRIGHT at any playwright or playwright-core
 * package (its folder), and CHROMIUM at a browser if that copy has none of its own:
 *
 *   npm run dev
 *   PLAYWRIGHT=/path/to/node_modules/playwright-core CHROMIUM=/usr/bin/chromium \
 *     node scripts/check-ui.mjs --base http://localhost:5173
 *
 * --width 390,1440   --theme light   --page forms,overlays   --only content|popups   --shots <folder>
 */
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] ?? ''] : [])).filter((x) => x.length));
const list = (v, d) => (v ? v.split(',') : d);
const BASE = (args.base ?? 'http://localhost:5173').replace(/\/$/, '');
const WIDTHS = list(args.width, ['1920', '1440', '1024', '390']).map(Number);
const THEME = args.theme ?? 'true-dark';
const pages = readFileSync(join(here, '../src/demo/gallery/pages.ts'), 'utf8');
const PAGES = list(args.page, [...pages.matchAll(/id: '(\w+)'/g)].map((m) => m[1]));
if (args.shots) mkdirSync(args.shots, { recursive: true });

let faults = 0;
const seen = new Set();
function fault(where, what) {
  const line = `${where}: ${what}`;
  if (seen.has(line)) return;
  seen.add(line);
  faults += 1;
  console.log(`  ${line}`);
}

/* ---------- 1: everything is in the gallery ---------- */
function exported() {
  const index = readFileSync(join(here, '../src/lib/index.ts'), 'utf8');
  return [...index.matchAll(/default as (\w+)/g)].map((m) => m[1]);
}
function gallerySource() {
  const root = join(here, '../src/routes');
  const read = (d) => readdirSync(d, { withFileTypes: true }).map((e) => (e.isDirectory() ? read(join(d, e.name)) : e.name.endsWith('.svelte') ? readFileSync(join(d, e.name), 'utf8') : '')).join('\n');
  return read(root);
}
console.log('Components in the gallery');
const source = gallerySource();
for (const name of exported()) if (!new RegExp(`<${name}[\\s/>]`).test(source)) fault('gallery', `${name} is exported but not shown`);

/* ---------- Browser ---------- */
const lib = process.env.PLAYWRIGHT;
const entry = lib ? ['index.mjs', 'index.js'].map((f) => join(lib, f)).find(existsSync) : null;
const playwright = await import(entry ? pathToFileURL(entry).href : 'playwright-core').catch(() => {
  console.error('Playwright was not found. Set PLAYWRIGHT to the folder of a playwright-core package.');
  process.exit(2);
});
const browser = await (playwright.chromium ?? playwright.default.chromium).launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});

async function open(page, theme, width, height = 900) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  await context.addCookies([{ name: 'aelytud_theme', value: theme, url: BASE }]);
  const tab = await context.newPage();
  tab.on('pageerror', (e) => fault(`${page} ${width}`, `script error: ${e.message.split('\n')[0]}`));
  await tab.goto(`${BASE}/kit/components/${page}`, { waitUntil: 'load' });
  await tab.waitForSelector('[data-case]');
  await tab.evaluate(() => document.fonts.ready);
  await tab.waitForTimeout(900);
  return { tab, close: () => context.close() };
}

/* ---------- 2: content ---------- */
function measureContent() {
  const out = [];
  const name = (el) => `${el.tagName.toLowerCase()}${[...el.classList].filter((c) => !c.startsWith('svelte-')).slice(0, 3).map((c) => `.${c}`).join('')}`;
  const hidden = (el) => !el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const scrolls = (el, axis) => /auto|scroll/.test(getComputedStyle(el)[axis]);
  if (document.documentElement.scrollWidth > window.innerWidth + 1) out.push(['page', `scrolls sideways (${document.documentElement.scrollWidth} px)`]);
  for (const box of document.querySelectorAll('[data-case]')) {
    const spec = box.closest('[data-spec]')?.dataset.spec ?? '';
    const where = `${spec}, ${box.dataset.case}`;
    const edge = box.getBoundingClientRect();
    for (const el of box.querySelectorAll('*')) {
      if (el.closest('svg, canvas, pre, [aria-hidden="true"], .u-ascii, .u-sr, .u-sr-only, .uplot, .u-topo') || hidden(el)) continue;
      const css = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const text = el.matches('input, textarea') ? '' : [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).join('');
      const clips = /hidden|clip/.test(css.overflowX);
      if (text && clips && css.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 1) out.push([where, `${name(el)} cuts off "${text.slice(0, 30)}" without an ellipsis`]);
      if (text && /hidden|clip/.test(css.overflowY) && css.webkitLineClamp === 'none' && el.scrollHeight > el.clientHeight + 3) out.push([where, `${name(el)} cuts "${text.slice(0, 30)}" at the bottom (${el.scrollHeight} in ${el.clientHeight} px)`]);
      if (r.right > edge.right + 3) {
        let p = el.parentElement;
        let free = true;
        for (; p && p !== box; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible' || getComputedStyle(p).position === 'fixed') { free = false; break; }
        if (free && css.position !== 'fixed' && css.position !== 'absolute') out.push([where, `${name(el)} runs ${Math.round(r.right - edge.right)} px past its place`]);
      }
      // A letter that leaves a box which does not scroll and does not shorten.
      if (text && !clips && !scrolls(el, 'overflowX') && css.display !== 'inline' && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) out.push([where, `"${text.slice(0, 30)}" is wider than ${name(el)}`]);
    }
    for (const row of box.querySelectorAll('*')) {
      if (getComputedStyle(row).display !== 'flex' || !getComputedStyle(row).flexDirection.startsWith('row')) continue;
      const controls = [...row.children].filter((c) => c.matches('.u-btn, .u-input:not(.u-textarea, .u-tags), .u-select, .u-seg') && !hidden(c)).map((c) => ({ c, r: c.getBoundingClientRect() }));
      for (const a of controls) for (const b of controls) if (a.r.top < b.r.bottom && b.r.top < a.r.bottom && a.r.height - b.r.height > 1) out.push([where, `${name(a.c)} (${Math.round(a.r.height)} px) and ${name(b.c)} (${Math.round(b.r.height)} px) stand in one row`]);
    }
  }
  return out;
}

async function content() {
  for (const width of WIDTHS) {
    console.log(`Content at ${width} px`);
    for (const page of PAGES) {
      const { tab, close } = await open(page, THEME, width);
      for (const [where, what] of await tab.evaluate(measureContent)) fault(`${page} ${width}, ${where}`, what);
      await close();
    }
  }
}

/* ---------- 3: popups ---------- */
const TRIGGERS = 'button[aria-expanded]:not([disabled]), input[role="combobox"]:not([disabled]), [aria-haspopup]:not([disabled])';

/** The popup opened last, unless it is a toast or a dialog. */
function measurePopup(before) {
  const open = [...document.querySelectorAll('[popover]:popover-open')].filter((n) => !n.dataset.checked && !n.matches('.u-toast-viewport, .u-scrim, .u-tooltip-pop') && !n.querySelector('[role="dialog"][aria-modal="true"]') && !n.matches('[aria-modal="true"]'));
  const node = open.at(-1);
  if (!node || open.length <= before) return { missing: true };
  const problems = [];
  const r = node.getBoundingClientRect();
  if (r.width < 40 || r.height < 24) problems.push(`is only ${Math.round(r.width)} × ${Math.round(r.height)} px`);
  for (const [side, over] of [['left', -r.left], ['top', -r.top], ['right', r.right - innerWidth], ['bottom', r.bottom - innerHeight]]) if (over > 1) problems.push(`leaves the window by ${Math.round(over)} px at the ${side}`);
  const spots = [[0.5, 0.5], [0.08, 0.08], [0.92, 0.08], [0.08, 0.92], [0.92, 0.92]].map(([x, y]) => [r.left + r.width * x, r.top + r.height * y]);
  const covered = spots.filter(([x, y]) => { const hit = document.elementFromPoint(x, y); return hit && !node.contains(hit); });
  if (covered.length) problems.push(`is covered or cut at ${covered.length} of 5 spots`);
  const control = document.querySelector('[data-checking]')?.getBoundingClientRect();
  if (control) {
    const dy = Math.max(control.top - r.bottom, r.top - control.bottom);
    const dx = Math.max(control.left - r.right, r.left - control.right);
    if (dy > 24 || dx > 24) problems.push(`is ${Math.round(Math.max(dx, dy))} px away from its control`);
  }
  if (node.hasAttribute('data-away')) problems.push('hides although its control is in view');
  for (const el of [node, ...node.querySelectorAll('*')]) {
    const css = getComputedStyle(el);
    if (el.closest('svg') || !el.checkVisibility()) continue;
    const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
    if (/hidden|clip/.test(css.overflowX) && css.textOverflow !== 'ellipsis' && text && el.scrollWidth > el.clientWidth + 1) problems.push(`cuts off "${el.textContent.trim().slice(0, 24)}"`);
    if (/auto|scroll/.test(css.overflowX) && el.scrollWidth > el.clientWidth + 1 && !el.matches('.u-seg, .u-tabs')) problems.push(`scrolls sideways (${el.className.toString().slice(0, 40)})`);
  }
  return { problems, box: [r.x, r.y, r.width, r.height].map(Math.round) };
}
const countOpen = () => [...document.querySelectorAll('[popover]:popover-open')].filter((n) => !n.matches('.u-toast-viewport, .u-scrim, .u-tooltip-pop') && !n.querySelector('[role="dialog"][aria-modal="true"]') && !n.matches('[aria-modal="true"]')).length;

async function drive(tab, frame, where, inDialog) {
  const triggers = frame.locator(TRIGGERS);
  const total = await triggers.count();
  for (let i = 0; i < total; i += 1) {
    const trigger = triggers.nth(i);
    if (!(await trigger.isVisible())) continue;
    if (await trigger.evaluate((el) => Boolean(el.closest('[popover]:not(.u-scrim, .u-dialog, .u-drawer)')) && !el.closest('[aria-modal="true"]'))) continue;
    const label = await trigger.evaluate((el) => (el.getAttribute('aria-label') || el.closest('.u-field')?.querySelector('label, .u-field-label')?.textContent || el.textContent || el.className).trim().replace(/\s+/g, ' ').slice(0, 30));
    const name = `${where}, "${label}"`;
    await trigger.scrollIntoViewIfNeeded();
    await trigger.evaluate((el) => el.setAttribute('data-checking', ''));
    const before = await tab.evaluate(countOpen);
    await trigger.click({ timeout: 2000 }).catch((e) => fault(name, `cannot be clicked: ${e.message.split('\n')[0]}`));
    await tab.waitForTimeout(130);
    const found = await tab.evaluate(measurePopup, before);
    if (found.missing) fault(name, 'opens nothing');
    else {
      for (const p of found.problems) fault(name, p);
      if (args.shots && found.problems.length) await tab.screenshot({ path: join(args.shots, `${name.replace(/[^\w]+/g, '-')}.png`) });
      await tab.keyboard.press('Escape');
      await tab.waitForTimeout(130);
      if ((await tab.evaluate(countOpen)) > before) fault(name, 'stays open after Escape');
      if (inDialog && (await tab.locator(inDialog).count()) === 0) {
        fault(name, 'Escape closed the dialog around it');
        return;
      }
      const back = await trigger.evaluate((el) => { const box = el.closest('.u-dropdown, .u-field, .u-acct, .u-switcher-wrap, .u-notif') ?? el.parentElement; return box.contains(document.activeElement); });
      if (!back) fault(name, 'does not give the focus back');
      // A press beside it closes it, too.
      await trigger.click();
      await tab.waitForTimeout(90);
      await tab.evaluate(() => { const at = document.querySelector('[data-checking]').closest('[aria-modal="true"]') ?? document.body; at.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
      await tab.waitForTimeout(130);
      if ((await tab.evaluate(countOpen)) > before) { fault(name, 'stays open after a press beside it'); await tab.keyboard.press('Escape'); }
    }
    await trigger.evaluate((el) => el.removeAttribute('data-checking'));
  }
  return total;
}

/** Things that are no plain "press the control": context menu, corner, menu in a panel, tooltip, toast. */
async function special(tab, width) {
  const whole = async (where, selector) => {
    const said = await tab.evaluate((css) => {
      const node = [...document.querySelectorAll(css)].at(-1);
      if (!node) return 'does not open';
      const r = node.getBoundingClientRect();
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) return 'leaves the window';
      const tip = node.matches(".u-tooltip-pop");
      if (tip) node.style.pointerEvents = "auto";
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (tip) node.style.pointerEvents = "";
      return node.contains(hit) ? '' : `is covered by ${hit?.className}`;
    }, selector);
    if (said) fault(`${where} at ${width}`, said);
    return !said;
  };
  const gone = async (where, selector) => { if (await tab.locator(selector).count()) fault(`${where} at ${width}`, 'stays open after Escape'); };

  await tab.locator('[data-corner]').click();
  await tab.waitForTimeout(150);
  await whole('corner menu', '.corner .u-menu');
  await tab.keyboard.press('Escape');
  await tab.waitForTimeout(200);
  await gone('corner menu', '.corner .u-menu');

  const area = tab.locator('[data-ctx]');
  await area.scrollIntoViewIfNeeded();
  await area.click({ button: 'right' });
  await tab.waitForTimeout(150);
  await whole('context menu', '.u-ctx-menu');
  await tab.keyboard.press('Escape');
  await tab.waitForTimeout(200);
  await gone('context menu', '.u-ctx-menu');

  // A select in a popover: it lies over it, and Escape closes one after the other.
  const popover = tab.locator('[data-spec="Dropdown"] button', { hasText: 'Popover' });
  await popover.scrollIntoViewIfNeeded();
  await popover.click();
  await tab.waitForTimeout(200);
  const panel = '[data-spec="Dropdown"] .u-pop:popover-open';
  await tab.locator(`${panel} .u-select`).first().click();
  await tab.waitForTimeout(150);
  await whole('select in a popover', `${panel} [popover]:popover-open`);
  await tab.keyboard.press('Escape');
  await tab.waitForTimeout(200);
  await gone('select in a popover', `${panel} [popover]:popover-open`);
  if (!(await tab.locator(panel).count())) fault(`select in a popover at ${width}`, 'Escape closed the popover, too');
  await tab.keyboard.press('Escape');
  await tab.waitForTimeout(200);
  await gone('popover', panel);

  const tips = tab.locator('[data-spec="Tooltip"] button');
  for (let i = 0; i < (await tips.count()); i += 1) {
    await tab.mouse.move(2, 400);
    await tips.nth(i).scrollIntoViewIfNeeded();
    await tips.nth(i).hover();
    await tab.waitForTimeout(700);
    await whole(`tooltip ${i + 1}`, '.u-tooltip-pop');
  }
  await tab.mouse.move(2, 400);

  // Toasts lie over a dialog that opens after them, and pressing one leaves it open.
  await tab.locator('[data-open="toast"]').click();
  await tab.locator('[data-open="confirm"]').click();
  await tab.waitForTimeout(350);
  if (await whole('toast over a dialog', '.u-toast')) {
    await tab.locator('.u-toast button').last().click();
    await tab.waitForTimeout(200);
    if (!(await tab.locator('[role="alertdialog"], .u-dialog[aria-modal="true"]').count())) fault(`toast at ${width}`, 'pressing it closes the dialog');
  }
  await tab.keyboard.press('Escape');
  await tab.waitForTimeout(300);
}

async function popups() {
  for (const width of WIDTHS) {
    const { tab, close } = await open('overlays', THEME, width, width < 500 ? 760 : 860);
    console.log(`Popups at ${width} px`);
    let tried = 0;
    await special(tab, width);
    // Without the toasts of that round, which lie over menus on purpose.
    await tab.reload({ waitUntil: 'load' });
    await tab.waitForTimeout(1200);
    const frames = tab.locator('[data-clip]');
    for (let i = 0; i < (await frames.count()); i += 1) tried += await drive(tab, frames.nth(i), `frame ${i + 1} at ${width}`);
    tried += await drive(tab, tab.locator('[data-spec="Dropdown"]'), `row at ${width}`);
    for (const [key, node] of [['dialog', '.u-dialog[aria-modal="true"], [role="dialog"][aria-modal="true"]'], ['drawer-sm', '[role="dialog"][aria-modal="true"]'], ['drawer-left', '[role="dialog"][aria-modal="true"]']]) {
      await tab.locator(`[data-open="${key}"]`).click();
      await tab.waitForTimeout(400);
      tried += (await drive(tab, tab.locator(node).last(), `${key} at ${width}`, node)) ?? 0;
      await tab.keyboard.press('Escape');
      await tab.waitForTimeout(400);
      if (await tab.locator(node).count()) fault(`${key} at ${width}`, 'stays open after Escape');
    }
    console.log(`  ${tried} controls opened`);
    await close();
  }
}

if (args.only !== 'popups') await content();
if (args.only !== 'content') await popups();
await browser.close();
console.log(faults ? `\n${faults} faults` : '\nNo faults');
process.exit(faults ? 1 : 0);
