// Only explicitly marked controls can receive a shortcut. Never infer destructive actions from text.
export function keyboardActions(
  actions: readonly (readonly [string, string])[],
  globalKeys: readonly string[] = []
) {
  const help = document.createElement('dialog');
  help.className = 'key-guide';
  help.setAttribute('aria-label', 'Keyboard shortcuts');
  const shortcuts = [
    ['Arrows / WASD', 'Move focus'],
    ['E / Enter', 'Select'],
    ['Q', 'Close or go back'],
    ['Tab / Shift + Tab', 'Next / previous field'],
    ['Shift + K', 'Keyboard shortcuts'],
    ...actions
  ] as const;
  for (const [keys, label] of shortcuts) {
    const row = document.createElement('p');
    const kbd = document.createElement('kbd');
    kbd.textContent = keys;
    row.append(kbd, label);
    help.append(row);
  }
  const close = document.createElement('button');
  close.textContent = 'Close';
  close.onclick = () => help.close();
  help.append(close);
  document.body.append(help);
  function key(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    const el = event.target;
    if (!(el instanceof HTMLElement) || el.isContentEditable ||
        el.closest('input, textarea, select, [role="textbox"], [role="combobox"], [data-nav="off"], iframe, .xterm, .cm-editor')) return;
    const k = event.key.toLowerCase();
    if (event.shiftKey && k === 'k' && !event.repeat) {
      event.preventDefault();
      if (help.open) help.close();
      else if (!document.querySelector('[aria-modal="true"], dialog[open]')) help.showModal();
      return;
    }
    if (event.shiftKey) return;
    if (help.open && k === 'q') {
      event.preventDefault();
      help.close();
      return;
    }
    if (event.repeat && ['e','q','r','x','c','f','y'].includes(k)) {
      event.preventDefault();
      return;
    }
    if (!['r','x','c','f','y'].includes(k)) return;
    const popup = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], dialog[open]';
    const modal = [...document.querySelectorAll<HTMLElement>(popup)].filter(n => n.getClientRects().length).at(-1);
    if (modal && !modal.contains(el)) return;
    const local = el.closest('[data-key-scope],tr');
    const scope = (globalKeys.includes(k) ? null : local) ?? modal ?? document.body;
    const matches = [...scope.querySelectorAll<HTMLElement>('[aria-keyshortcuts~="' + k.toUpperCase() + '"]')]
      .filter(n => !n.matches(':disabled,[aria-disabled="true"]') && !n.closest('[inert],[aria-hidden="true"]')
        && n.getClientRects().length && getComputedStyle(n).visibility === 'visible'
        && (!n.closest('[data-key-scope],tr') || n.closest('[data-key-scope],tr') === scope));
    const action = matches.length === 1 ? matches[0] : undefined;
    if (!action || (modal && !modal.contains(action))) return;
    event.preventDefault();
    action.focus();
    action.click();
  }
  window.addEventListener('keydown', key, true);
  return () => {
    help.remove();
    window.removeEventListener('keydown', key, true);
  };
}
