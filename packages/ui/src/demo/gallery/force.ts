/**
 * Shows pointer and keyboard states without a pointer: every rule of the kit with `:hover`,
 * `:focus-visible` or `:active` is added a second time for elements inside `[data-force]`.
 */
const STATES = { hover: ':hover', focus: ':focus-visible', active: ':active' } as const;
export type Forced = keyof typeof STATES;

function selectorFor(selector: string, state: Forced): string | null {
  const pseudo = STATES[state];
  if (!selector.includes(pseudo)) return null;
  return selector.replaceAll(pseudo, `:is([data-force="${state}"] *)`);
}

function extend(list: CSSRuleList, sheet: CSSStyleSheet | CSSGroupingRule): void {
  for (let i = list.length - 1; i >= 0; i--) {
    const rule = list[i];
    if (rule instanceof CSSStyleRule) {
      for (const state of Object.keys(STATES) as Forced[]) {
        const selector = selectorFor(rule.selectorText, state);
        // The whole text, because a rule can hold nested ones (@supports, @media).
        if (selector) sheet.insertRule(selector + rule.cssText.slice(rule.cssText.indexOf('{')), i + 1);
      }
    } else if (rule instanceof CSSGroupingRule) extend(rule.cssRules, rule);
  }
}

const done = new WeakSet<CSSStyleSheet>();
export function installForcedStates(): void {
  for (const sheet of document.styleSheets) {
    if (done.has(sheet)) continue;
    done.add(sheet);
    try {
      extend(sheet.cssRules, sheet);
    } catch {
      // A sheet from another origin cannot be read.
    }
  }
}
