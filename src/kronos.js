/* @ds-bundle: {"format":4,"namespace":"Kronos","components":[{"name":"Button"},{"name":"Segmented"},{"name":"Input"},{"name":"Select"},{"name":"Textarea"},{"name":"Checkbox"},{"name":"RadioGroup"},{"name":"Slider"},{"name":"NumberInput"},{"name":"MultiSelect"},{"name":"DatePicker"},{"name":"TimePicker"},{"name":"DateRangePicker"},{"name":"FileDrop"},{"name":"Status"},{"name":"Method"},{"name":"Progress"},{"name":"Tabs"},{"name":"Steps"},{"name":"Pagination"},{"name":"Accordion"},{"name":"Tooltip"},{"name":"PageHeader"},{"name":"IconRail"},{"name":"Sidebar"},{"name":"StatusLine"},{"name":"Tree"},{"name":"Table"},{"name":"Inspector"},{"name":"KpiStrip"},{"name":"AreaChart"},{"name":"BarChart"},{"name":"BarList"},{"name":"Donut"},{"name":"UptimeBar"},{"name":"Panel"},{"name":"Card"},{"name":"Topology"},{"name":"Timeline"},{"name":"Callout"},{"name":"CodeBlock"},{"name":"Menu"},{"name":"CommandMenu"},{"name":"Dialog"},{"name":"Toast"},{"name":"EmptyState"},{"name":"ThemePicker"},{"name":"Skeleton"},{"name":"LoadingBar"},{"name":"Switch"},{"name":"CopyValue"},{"name":"ErrorState"},{"name":"ConfirmDialog"},{"name":"LogView"},{"name":"ShortcutHelp"},{"name":"AsciiField"},{"name":"MetricList"}]} */
(function () {
  var React = window.React;
  var h = React.createElement;
  function cx() { return Array.prototype.filter.call(arguments, Boolean).join(' '); }
  function omit(o, keys) { var r = Object.assign({}, o); keys.forEach(function (k) { delete r[k]; }); return r; }
  var uid = 0;
  function useId(given) { var r = React.useRef(null); if (!r.current) r.current = given || 'u-' + (++uid); return r.current; }
  function useOutside(ref, onOut) {
    React.useEffect(function () {
      function f(e) { if (ref.current && !ref.current.contains(e.target)) onOut(); }
      function k(e) { if (e.key === 'Escape') onOut(); }
      document.addEventListener('mousedown', f); document.addEventListener('keydown', k);
      return function () { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k); };
    }, []);
  }


  /* ---------- keyboard: one registry for every shortcut that is shown ---------- */
  var IS_MAC = (function () { try { var p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent; return /mac|iphone|ipad/i.test(p); } catch (e) { return false; } })();
  var KEYMAP = { escape: 'esc', ' ': 'space', arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right', return: 'enter', del: 'delete' };
  function normStep(s) {
    var parts = String(s).toLowerCase().split('+').map(function (x) { return x.trim(); }).filter(Boolean);
    var key = parts.pop(); if (key === '') key = '+';
    var mods = ['mod', 'alt', 'shift'].filter(function (m) { return parts.indexOf(m) >= 0; });
    return mods.concat([KEYMAP[key] || key]).join('+');
  }
  function parseCombo(c) { return String(c).trim().split(/\s+/).map(normStep); }
  function eventStep(e) {
    var k = (e.key || '').toLowerCase(); k = KEYMAP[k] || k;
    var mods = [];
    if (IS_MAC ? e.metaKey : e.ctrlKey) mods.push('mod');
    if (e.altKey) mods.push('alt');
    if (e.shiftKey && k.length > 1) mods.push('shift');
    return mods.concat([k]).join('+');
  }
  var HOTKEYS = [], pending = null, pendingTimer = null;
  function typing(t) { return t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName)); }
  if (typeof document !== 'undefined' && !window.__kronosKeys) {
    window.__kronosKeys = true;
    document.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || e.isComposing) return;
      var step = eventStep(e), inField = typing(e.target);
      var list = HOTKEYS.slice().reverse().filter(function (hk) { return !hk.disabled(); });
      function allowed(hk, s) { return !inField || hk.inInput || s.indexOf('mod+') === 0 || s === 'esc'; }
      if (pending) {
        var p = pending; pending = null; clearTimeout(pendingTimer);
        for (var i = 0; i < list.length; i++) { var s = list[i].steps; if (s.length === 2 && s[0] === p && s[1] === step) { e.preventDefault(); list[i].run(e); return; } }
      }
      for (var j = 0; j < list.length; j++) { var hk = list[j]; if (hk.steps.length === 1 && hk.steps[0] === step && allowed(hk, step)) { e.preventDefault(); hk.run(e); return; } }
      if (!inField && list.some(function (hk) { return hk.steps.length === 2 && hk.steps[0] === step; })) { pending = step; pendingTimer = setTimeout(function () { pending = null; }, 900); }
    });
  }
  function useHotkeys(pairs, deps) {
    var ref = React.useRef(pairs); ref.current = pairs;
    var key = pairs.map(function (p) { return p && p[0]; }).join('|');
    React.useEffect(function () {
      var regs = ref.current.map(function (p, i) {
        if (!p || !p[0]) return null;
        var hk = { combo: p[0], label: p[2] && p[2].label, group: p[2] && p[2].group, steps: parseCombo(p[0]), inInput: p[2] && p[2].inInput, disabled: function () { var q = ref.current[i]; return !q || (q[2] && q[2].when && !q[2].when()); }, run: function (e) { var q = ref.current[i]; if (q) q[1](e); } };
        HOTKEYS.push(hk); return hk;
      });
      return function () { regs.forEach(function (r) { var k = HOTKEYS.indexOf(r); if (k >= 0) HOTKEYS.splice(k, 1); }); };
    }, [key].concat(deps || []));
  }
  function textOf(n) { if (n == null || n === false) return ''; if (typeof n === 'string' || typeof n === 'number') return String(n); if (Array.isArray(n)) return n.map(textOf).join(''); return n.props ? textOf(n.props.children) : ''; }
  function useHotkey(combo, fn, opts) { useHotkeys([combo ? [combo, fn, opts] : null]); }

  var KEY_GLYPH = {
    mod: ['M4.5 4.5h3v3h-3z', 'M4.5 4.5V3.2a1.3 1.3 0 1 0-1.3 1.3h1.3', 'M7.5 4.5V3.2a1.3 1.3 0 1 1 1.3 1.3H7.5', 'M4.5 7.5v1.3a1.3 1.3 0 1 1-1.3-1.3h1.3', 'M7.5 7.5v1.3a1.3 1.3 0 1 0 1.3-1.3H7.5'],
    shift: ['M6 1.8l4.2 4.6H8.1v3.8H3.9V6.4H1.8z'],
    alt: ['M1.5 3h2.8l3.2 6h3', 'M7.5 3h3'],
    enter: ['M9.8 2.2v3.9a1.6 1.6 0 0 1-1.6 1.6H2.4', 'M4.4 5.7l-2 2 2 2'],
    backspace: ['M4.2 2.6h6.3v6.8H4.2L1.5 6z', 'M5.8 4.4l2.6 3.2', 'M8.4 4.4L5.8 7.6'],
    up: ['M6 10V2', 'M3 5l3-3 3 3'], down: ['M6 2v8', 'M3 7l3 3 3-3'], left: ['M10 6H2', 'M5 3L2 6l3 3'], right: ['M2 6h8', 'M7 3l3 3-3 3']
  };
  var KEY_TEXT = { esc: 'Esc', space: 'Space', tab: 'Tab', delete: 'Del', pageup: 'PgUp', pagedown: 'PgDn', home: 'Home', end: 'End' };
  function keyLabel(k) {
    if (k === 'mod' && !IS_MAC) return 'Ctrl';
    if (k === 'alt' && !IS_MAC) return 'Alt';
    if (k === 'shift' && !IS_MAC) return 'Shift';
    if (KEY_GLYPH[k]) return h('svg', { className: 'u-key-glyph', viewBox: '0 0 12 12', role: 'img', 'aria-label': k === 'mod' ? 'Command' : k }, KEY_GLYPH[k].map(function (p, i) { return h('path', { key: i, d: p }); }));
    return KEY_TEXT[k] || (k.length === 1 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1));
  }
  function Kbd(props) {
    var combo = props.combo || (typeof props.children === 'string' ? props.children : null);
    if (!combo) return h('kbd', { className: 'u-kbd' }, props.children);
    var steps = parseCombo(combo);
    return h('kbd', { className: cx('u-kbd', props.className), title: props.title },
      steps.map(function (s, i) {
        var keys = s.split('+'), out = [];
        keys.forEach(function (k, j) { if (j && !IS_MAC) out.push(h('span', { key: 'p' + j, className: 'u-kbd-plus' }, '+')); out.push(h('span', { key: j, className: 'u-kbd-key' }, keyLabel(k))); });
        return h('span', { key: i, className: 'u-kbd-step' }, out);
      }));
  }
  function usePresence(open, exitMs) {
    var st = React.useState(open ? 'open' : 'closed'), state = st[0];
    React.useEffect(function () {
      if (open) { st[1]('open'); return; }
      if (state === 'closed') return;
      st[1]('closing');
      var t = setTimeout(function () { st[1]('closed'); }, exitMs || 120);
      return function () { clearTimeout(t); };
    }, [open]);
    return { mounted: open || state !== 'closed', closing: !open && state === 'closing' };
  }

  /* Icons label actions only: 16px, 1.5 stroke. Never decoration on cards or nav. */
  var PATHS = {
    search: ['M11 11l3 3', 'M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10z'],
    plus: ['M8 3v10', 'M3 8h10'],
    chevron: ['M6 4l4 4-4 4'],
    'chevron-down': ['M4 6l4 4 4-4'],
    'chevrons-up-down': ['M5 6l3-3 3 3', 'M5 10l3 3 3-3'],
    copy: ['M5.5 5.5h8v8h-8z', 'M10.5 5.5v-3h-8v8h3'],
    check: ['M3 8.5l3 3 7-7'],
    x: ['M4 4l8 8', 'M12 4l-8 8'],
    more: ['M2.6 8a.9 .9 0 1 0 1.8 0a.9 .9 0 1 0 -1.8 0', 'M7.1 8a.9 .9 0 1 0 1.8 0a.9 .9 0 1 0 -1.8 0', 'M11.6 8a.9 .9 0 1 0 1.8 0a.9 .9 0 1 0 -1.8 0'],
    terminal: ['M1.5 2.5h13v11h-13z', 'M4 6l2 2-2 2', 'M8 10h4'],
    external: ['M9 2.5h4.5V7', 'M13.5 2.5L7 9', 'M11.5 9.5v4h-9v-9h4'],
    refresh: ['M13.5 3v3.5H10', 'M13 6.5A5.5 5.5 0 1 0 13.5 9'],
    trash: ['M2.5 4h11', 'M6 4V2.5h4V4', 'M4 4l.75 9.5h6.5L12 4'],
    power: ['M8 1.5v6', 'M4.5 4a5 5 0 1 0 7 0'],
    filter: ['M2 3h12l-4.5 5.5V13l-3-1.5v-3z'],
    'arrow-right': ['M3 8h10', 'M9 4l4 4-4 4'],
    'arrow-up': ['M8 13V3', 'M4 7l4-4 4 4'],
    'arrow-down': ['M8 3v10', 'M4 9l4 4 4-4'],
    home: ['M2 7l6-5 6 5', 'M3.5 6v8h9V6'],
    server: ['M2 2.5h12v4.5H2z', 'M2 9h12v4.5H2z', 'M4.5 4.75h.01', 'M4.5 11.25h.01'],
    box: ['M8 1.5l6 3.25v6.5L8 14.5l-6-3.25v-6.5z', 'M2 4.75L8 8l6-3.25', 'M8 8v6.5'],
    network: ['M8 2v4', 'M3 10V8h10v2', 'M2 10h3v4H2z', 'M6.5 10h3v4h-3z', 'M11 10h3v4h-3z'],
    database: ['M2.5 3.5C2.5 2.4 5 1.5 8 1.5s5.5.9 5.5 2-2.5 2-5.5 2-5.5-.9-5.5-2z', 'M2.5 3.5v9c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2v-9', 'M2.5 8c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2'],
    activity: ['M1.5 8h3l2-5 3 10 2-5h3'],
    chart: ['M2 13.5h12', 'M4 11V7', 'M8 11V3', 'M12 11V6'],
    shield: ['M8 1.5l5.5 2v4c0 3.5-2.5 6-5.5 7-3-1-5.5-3.5-5.5-7v-4z'],
    settings: ['M8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', 'M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4'],
    folder: ['M1.5 4V12.5h13V5.5H7.5L6 4z'],
    calendar: ['M2.5 3.5h11v10h-11z', 'M2.5 6.5h11', 'M5.5 2v3', 'M10.5 2v3'],
    clock: ['M8 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12z', 'M8 4.8V8l2.2 1.4'],
    upload: ['M8 10.5V2.5', 'M5 5.5l3-3 3 3', 'M2.5 10.5v3h11v-3'],
    'chevron-left': ['M10 4L6 8l4 4'],
    minus: ['M3 8h10'],
    book: ['M2.5 2.5h4.5a1.5 1.5 0 0 1 1 .5 1.5 1.5 0 0 1 1-.5h4.5v10h-4.5a1.5 1.5 0 0 0-1 .5 1.5 1.5 0 0 0-1-.5H2.5z', 'M8 3v10']
  };
  function Icon(props) {
    var d = PATHS[props.name] || PATHS.more;
    return h('svg', { className: cx('u-icon', 'u-i-' + props.name, props.className), viewBox: '0 0 16 16', 'aria-hidden': 'true' },
      d.map(function (p, i) { return h('path', { key: i, d: p }); }));
  }

  /* ---------- actions ---------- */
  function Button(props) {
    var variant = props.variant || 'secondary', size = props.size || 'md';
    var rest = omit(props, ['variant', 'size', 'icon', 'iconRight', 'block', 'loading', 'className', 'children', 'label', 'shortcut', 'tooltip', 'tooltipSide', 'tooltipOpen', '_tip']);
    var iconOnly = props.icon && !props.children;
    var ref = React.useRef(null);
    useHotkey(props.shortcut, function () { if (ref.current && !ref.current.disabled) { ref.current.focus({ preventScroll: true }); ref.current.click(); ref.current.classList.add('is-pressed'); setTimeout(function () { ref.current && ref.current.classList.remove('is-pressed'); }, 140); } }, { label: props.tooltip || props.label || textOf(props.children), group: 'Actions' });
    var btn = h('button', Object.assign({ ref: ref, type: 'button', 'aria-label': iconOnly ? props.label : undefined, 'aria-keyshortcuts': props.shortcut ? String(props.shortcut).replace(/mod/g, IS_MAC ? 'Meta' : 'Control') : undefined, 'aria-busy': props.loading ? 'true' : undefined }, rest, {
      disabled: props.disabled || props.loading,
      className: cx('u-btn', 'u-btn-' + variant, size === 'sm' && 'u-btn-sm', iconOnly && 'u-btn-icon', props.block && 'u-btn-block', props.loading && 'is-loading', props.className)
    }), props.icon ? h(Icon, { name: props.icon }) : null, props.children,
      props.iconRight ? h(Icon, { name: props.iconRight }) : null);
    var tipLabel = props.tooltip != null ? props.tooltip : (iconOnly ? props.label : null);
    if (props.tooltip === false || (!tipLabel && !props.shortcut)) return btn;
    return h(Tooltip, { label: tipLabel, shortcut: props.shortcut, side: props.tooltipSide, open: props.tooltipOpen, block: props.block }, btn);
  }

  /* ---------- forms ---------- */
  function Field(props) {
    return h('div', { className: cx('u-field', props.className) },
      props.label ? h('label', { className: 'u-field-label', htmlFor: props.id }, props.label, props.optional ? h('span', { className: 'u-field-optional' }, '(optional)') : null) : null,
      props.children,
      (props.error || props.hint) ? h('div', { id: props.id + '-hint', className: cx('u-field-hint', props.error && 'is-error') }, props.error || props.hint) : null);
  }
  function Input(props) {
    var id = useId(props.id);
    var rest = omit(props, ['label', 'hint', 'error', 'icon', 'suffix', 'className', 'id', 'optional', 'mono', 'hotkey']);
    useHotkey(props.hotkey, function () { var el = document.getElementById(id); if (el) { el.focus(); el.select && el.select(); } }, { label: 'Focus ' + (props.label || props.placeholder || 'field').toString().toLowerCase(), group: 'Navigation' });
    var suffix = props.suffix != null ? props.suffix : null;
    return h(Field, { id: id, label: props.label, hint: props.hint, error: props.error, optional: props.optional, className: props.className },
      h('div', { className: cx('u-input', props.error && 'is-error', props.disabled && 'is-disabled') },
        props.icon ? h(Icon, { name: props.icon }) : null,
        h('input', Object.assign({ id: id, 'aria-keyshortcuts': props.hotkey ? String(props.hotkey).replace(/mod/g, IS_MAC ? 'Meta' : 'Control') : undefined, className: props.mono ? 'is-mono' : undefined, spellCheck: props.mono ? false : undefined, 'aria-describedby': (props.hint || props.error) ? id + '-hint' : undefined, 'aria-invalid': props.error ? 'true' : undefined }, rest)),
        suffix ? h('span', { className: 'u-input-suffix' }, suffix) : null));
  }

  function Menu(props) {
    function run(it) { if (it.disabled) return; if (it.onSelect) it.onSelect(); if (props.onSelect) props.onSelect(it); }
    useHotkeys(props.items.filter(function (it) { return it.shortcut; }).map(function (it) { return [it.shortcut, function () { run(it); }, { label: textOf(it.label), group: 'Menu' }]; }));
    return h('div', { className: cx('u-menu', props.attached && 'is-attached', props.mono && 'is-mono', props.closing && 'is-closing', props.className), role: props.role || 'menu', style: props.style,
      onKeyDown: function (e) {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        var items = Array.prototype.slice.call(e.currentTarget.querySelectorAll('.u-menu-item:not(:disabled)'));
        var i = items.indexOf(document.activeElement); e.preventDefault();
        var n = items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]; if (n) n.focus();
      } },
      props.items.map(function (it, i) {
        if (it.separator) return h('div', { key: i, className: 'u-menu-sep', role: 'separator' });
        if (it.heading) return h('div', { key: i, className: 'u-menu-heading' }, it.heading);
        var item = h('button', { key: i, type: 'button', role: it.checked != null ? 'menuitemradio' : 'menuitem', 'aria-checked': it.checked != null ? !!it.checked : undefined, disabled: it.disabled, 'aria-keyshortcuts': it.shortcut ? String(it.shortcut).replace(/mod/g, IS_MAC ? 'Meta' : 'Control') : undefined,
          className: cx('u-menu-item', it.danger && 'is-danger', it.active && 'is-active'), onClick: function () { run(it); } },
          h('span', { className: 'u-menu-label' }, it.label, it.hint ? h('span', { className: 'u-menu-hint' }, it.hint) : null),
          it.checked != null ? h('span', { className: 'u-menu-check' }, it.checked ? h(Icon, { name: 'check' }) : null) : null);
        return it.shortcut ? h(Tooltip, { key: i, shortcut: it.shortcut, side: 'right', block: true }, item) : item;
      }));
  }
  function useAttachFit(ref, mounted) {
    var LE = React.useLayoutEffect || React.useEffect;
    LE(function () {
      var el = ref.current; if (!el || !mounted) return;
      var t = el.firstElementChild, p = el.lastElementChild;
      if (t && p && t !== p) el.classList.toggle('is-wider', p.offsetWidth > t.offsetWidth + 1);
    }, [mounted]);
  }
  function Dropdown(props) {
    var st = React.useState(!!props.defaultOpen), open = st[0], setOpen = st[1];
    var ref = React.useRef(null), pr = usePresence(open, 130), attached = props.attached !== false;
    useOutside(ref, function () { setOpen(false); });
    useAttachFit(ref, pr.mounted);
    return h('div', { className: cx('u-dropdown', props.align === 'end' && 'is-end', attached && 'is-attached', (open || pr.closing) && 'is-open', pr.closing && 'is-closing', props.className), ref: ref },
      props.trigger(open, function () { setOpen(!open); }),
      pr.mounted ? h(Menu, { items: props.items, attached: attached, mono: props.mono, closing: pr.closing, role: props.role || (attached && props.listbox ? 'listbox' : 'menu'), onSelect: function (it) { setOpen(false); if (props.onSelect) props.onSelect(it); } }) : null);
  }
  function Select(props) {
    var id = useId(props.id);
    var st = React.useState(props.defaultValue != null ? props.defaultValue : (props.options[0] && props.options[0].value));
    var value = props.value != null ? props.value : st[0];
    var cur = props.options.filter(function (o) { return o.value === value; })[0];
    function pick(v) { st[1](v); if (props.onChange) props.onChange(v); }
    return h(Field, { id: id, label: props.label, hint: props.hint, error: props.error, className: props.className },
      h(Dropdown, { defaultOpen: props.defaultOpen, attached: true, listbox: true, mono: props.mono,
        items: props.options.map(function (o) { return { label: o.label, hint: o.hint, checked: o.value === value, active: o.value === value, onSelect: function () { pick(o.value); } }; }),
        trigger: function (open, toggle) {
          return h('button', { id: id, type: 'button', 'aria-haspopup': 'listbox', 'aria-expanded': open, disabled: props.disabled, className: cx('u-input', 'u-select', open && 'is-open', props.error && 'is-error'), onClick: toggle },
            h('span', { className: cx('u-select-value', !cur && 'is-placeholder', props.mono && 'is-mono') }, cur ? cur.label : (props.placeholder || 'Select')),
            h(Icon, { name: 'chevron-down', className: 'u-select-chev' }));
        } }));
  }
  function Checkbox(props) {
    var id = useId(props.id);
    var st = React.useState(!!props.defaultChecked);
    var checked = props.checked != null ? props.checked : st[0];
    function toggle(e) { st[1](e.target.checked); if (props.onChange) props.onChange(e.target.checked); }
    return h('label', { className: cx('u-check', props.disabled && 'is-disabled'), htmlFor: id },
      h('input', { id: id, type: 'checkbox', checked: checked, disabled: props.disabled, onChange: toggle }),
      h('span', { className: 'u-check-box', 'aria-hidden': 'true' }, h(Icon, { name: 'check' })),
      h('span', { className: 'u-check-text' },
        h('span', { className: 'u-check-label' }, props.label),
        props.description ? h('span', { className: 'u-check-desc' }, props.description) : null));
  }

  /* ---------- plain-text status ---------- */
  function Count(props) { return h('span', { className: 'u-count' }, props.children); }
  var STATUS_GLYPH = {
    success: ['M8 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12z', 'M5.6 8.1l1.7 1.7 3.1-3.5'],
    warning: ['M8 2.3l5.9 10.4H2.1z', 'M8 6.6v2.4', 'M8 11h.01'],
    danger: ['M8 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12z', 'M6.2 6.2l3.6 3.6', 'M9.8 6.2l-3.6 3.6'],
    info: ['M12.9 9.2A5 5 0 0 1 4 11', 'M3.1 6.8A5 5 0 0 1 12 5', 'M12.3 2.6V5H9.9', 'M3.7 13.4V11h2.4'],
    none: ['M8 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12z', 'M6.5 6.5h3v3h-3z'],
    note: ['M8 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12z', 'M8 7.5v3.5', 'M8 5.2h.01']
  };
  function Status(props) {
    if (props.mono) return h('span', { className: cx('u-code-status', props.tone && 'is-' + props.tone, props.className) }, props.children);
    var g = STATUS_GLYPH[props.glyph || props.tone || 'none'];
    return h('span', { className: cx('u-status', props.tone && 'is-' + props.tone, props.quiet && 'is-quiet', props.className) },
      h('svg', { className: 'u-status-glyph', viewBox: '0 0 16 16', 'aria-hidden': 'true' }, g.map(function (p, i) { return h('path', { key: i, d: p }); })),
      props.children ? h('span', { className: 'u-status-label' }, props.children) : null);
  }
  function Method(props) {
    var m = String(props.children || '').toUpperCase();
    return h('span', { className: cx('u-method', m === 'DELETE' && 'is-danger') }, m);
  }
  function Num(props) {
    return h('span', { className: 'u-num' }, props.value, props.unit ? h('span', { className: 'u-unit' }, ' ' + props.unit) : null);
  }
  function Progress(props) {
    var max = props.max || 100, pct = Math.max(0, Math.min(100, (props.value / max) * 100));
    return h('div', { className: 'u-progress' },
      h('div', { className: 'u-progress-head' }, h('span', null, props.label), h('span', { className: 'u-num u-progress-meta' }, props.meta)),
      h('div', { className: 'u-progress-track', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': props.value, 'aria-label': props.label },
        h('div', { className: 'u-progress-fill', style: { width: pct + '%' } })));
  }

  /* ---------- navigation ---------- */
  function useIndicator(ref, sel, deps) {
    var st = React.useState(null);
    var LE = React.useLayoutEffect || React.useEffect;
    LE(function () {
      if (!ref.current) return;
      var el = ref.current.querySelector(sel);
      if (!el) { st[1](null); return; }
      st[1]({ x: el.offsetLeft, w: el.offsetWidth, first: !st[0] });
    }, deps);
    return st[0];
  }
  function Tabs(props) {
    var st = React.useState(props.defaultValue || (props.items[0] && props.items[0].value));
    var value = props.value !== undefined ? props.value : st[0];
    var ref = React.useRef(null), ind = useIndicator(ref, '.u-tab.is-active', [value, props.items.length]);
    function pick(v) { st[1](v); if (props.onChange) props.onChange(v); }
    function key(e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var i = props.items.findIndex(function (it) { return it.value === value; }), n = props.items[(i + (e.key === 'ArrowRight' ? 1 : -1) + props.items.length) % props.items.length];
      pick(n.value); e.preventDefault(); setTimeout(function () { var b = ref.current && ref.current.querySelector('.u-tab.is-active'); if (b) b.focus(); });
    }
    return h('div', { ref: ref, className: cx('u-tabs', props.className), role: 'tablist', onKeyDown: key },
      props.items.map(function (it) {
        var active = it.value === value;
        return h('button', { key: it.value, type: 'button', role: 'tab', tabIndex: active ? 0 : -1, 'aria-selected': active, className: cx('u-tab', active && 'is-active'), onClick: function () { pick(it.value); } },
          it.label, it.count != null ? h(Count, null, it.count) : null);
      }),
      ind ? h('span', { className: cx('u-tab-ink', ind.first && 'is-first'), 'aria-hidden': 'true', style: { transform: 'translateX(' + ind.x + 'px)', width: ind.w + 'px' } }) : null);
  }
  function Breadcrumbs(props) {
    return h('nav', { className: 'u-crumbs', 'aria-label': 'Breadcrumb' }, props.items.map(function (it, i) {
      var last = i === props.items.length - 1;
      return h(React.Fragment, { key: i },
        i > 0 ? h('span', { className: 'u-crumb-sep', 'aria-hidden': 'true' }, '/') : null,
        last ? h('span', { className: 'u-crumb is-current', 'aria-current': 'page' }, it.label) : h('a', { className: 'u-crumb', href: it.href || '#' }, it.label));
    }));
  }
  function Meta(props) {
    return h('div', { className: 'u-meta' }, props.items.map(function (it, i) {
      return h('span', { key: i, className: cx('u-meta-item', it.tone && 'is-' + it.tone) },
        it.value != null ? h('span', { className: 'u-meta-value' }, it.value) : null,
        it.label ? h('span', { className: 'u-meta-label' }, it.label) : null);
    }));
  }
  function PageHeader(props) {
    return h('header', { className: cx('u-page-head', props.tabs && 'has-tabs') },
      h('div', { className: 'u-page-head-row' },
        h('div', { className: 'u-page-head-text' },
          props.breadcrumbs ? h(Breadcrumbs, { items: props.breadcrumbs }) : null,
          h('h1', { className: 'u-page-title' }, props.title),
          props.meta ? h(Meta, { items: props.meta }) : null,
          props.description ? h('p', { className: 'u-page-desc' }, props.description) : null),
        props.actions ? h('div', { className: 'u-page-actions' }, props.actions) : null),
      props.tabs ? h(Tabs, props.tabs) : null);
  }

  function Sidebar(props) {
    return h('nav', { className: cx('u-sidebar', props.className), 'aria-label': props.label || 'Main' },
      props.header ? h('div', { className: 'u-sidebar-head' }, props.header) : null,
      h('div', { className: 'u-sidebar-body' }, props.children),
      props.footer ? h('div', { className: 'u-sidebar-foot' }, props.footer) : null);
  }
  function NavGroup(props) {
    return h('div', { className: 'u-nav-group' }, props.title ? h('div', { className: 'u-nav-group-title' }, props.title) : null, props.children);
  }
  function NavItem(props) {
    var ref = React.useRef(null);
    useHotkey(props.shortcut, function () { if (ref.current) { ref.current.focus(); ref.current.click(); } }, { label: 'Go to ' + textOf(props.children), group: 'Navigation' });
    var link = h('a', { ref: ref, href: props.href || '#', className: cx('u-nav-item', props.active && 'is-active'), 'aria-current': props.active ? 'page' : undefined, 'aria-keyshortcuts': props.shortcut, onClick: function (e) { if (!props.href) e.preventDefault(); if (props.onClick) props.onClick(e); } },
      h('span', { className: 'u-nav-label' }, props.children),
      props.count != null ? h(Count, null, props.count) : null);
    return props.shortcut ? h(Tooltip, { shortcut: props.shortcut, side: 'right', block: true }, link) : link;
  }
  function WorkspaceSwitcher(props) {
    return h('button', { type: 'button', className: 'u-switcher', onClick: props.onClick },
      h('span', { className: 'u-wordmark' }, props.name),
      props.sub ? h('span', { className: 'u-switcher-sub' }, props.sub) : null,
      h(Icon, { name: 'chevrons-up-down' }));
  }
  function UserRow(props) {
    return h('button', { type: 'button', className: 'u-user', onClick: props.onClick },
      h('span', { className: 'u-user-name' }, props.name),
      props.email ? h('span', { className: 'u-user-sub' }, props.email) : null);
  }

  /* The signature: a tmux-style status line at the bottom of every app. */
  function StatusLine(props) {
    return h('footer', { className: 'u-statusline', role: 'status' },
      h('span', { className: 'u-sl-session' }, props.session || 'app'),
      (props.left || []).map(function (s, i) { return h('span', { key: 'l' + i, className: cx('u-sl-seg', s.tone && 'is-' + s.tone, s.active && 'is-active') }, s.text); }),
      h('span', { className: 'u-sl-fill' }),
      (props.right || []).map(function (s, i) { return h('span', { key: 'r' + i, className: cx('u-sl-seg', s.tone && 'is-' + s.tone) }, s.text); }));
  }

  var TREE_INDENT = 16;
  function Tree(props) {
    var kids = React.Children.toArray(props.children);
    var depths = kids.map(function (c) { return (c && c.props && c.props.depth) || 0; });
    var rows = kids.map(function (c, r) {
      if (!React.isValidElement(c)) return c;
      var d = depths[r], g = [];
      for (var L = 1; L <= d; L++) {
        var next = -1;
        for (var s = r + 1; s < depths.length; s++) { if (depths[s] <= L) { next = depths[s]; break; } }
        var cont = next === L;
        g.push(L === d ? (cont ? 'tee' : 'end') : (cont ? 'pass' : 'none'));
      }
      return React.cloneElement(c, { _guides: g });
    });
    return h('div', { className: cx('u-tree', props.className), role: 'tree' }, rows);
  }
  function TreeRow(props) {
    var depth = props.depth || 0, guides = [];
    var g = props._guides || [];
    g.forEach(function (t, i) {
      if (t === 'none') return;
      guides.push(h('span', { key: i, 'aria-hidden': true, className: cx('u-tree-guide', 'is-' + t), style: { left: 14 + i * TREE_INDENT + 'px' } }));
    });
    return h('div', { role: 'treeitem', tabIndex: 0, 'aria-selected': !!props.active, 'aria-level': depth + 1, className: cx('u-tree-row', props.active && 'is-active', props.muted && 'is-muted'), style: { paddingLeft: 10 + depth * TREE_INDENT + 'px' }, onClick: props.onClick },
      guides,
      props.method ? h(Method, null, props.method) : null,
      h('span', { className: 'u-tree-label' }, props.children),
      props.meta != null ? (typeof props.meta === 'string' || typeof props.meta === 'number' ? h('span', { className: 'u-tree-meta' }, props.meta) : props.meta) : null);
  }

  /* ---------- data ---------- */
  function Table(props) {
    var cols = props.columns;
    var so = React.useState(props.defaultSort || null), sort = so[0];
    var se = React.useState(props.defaultSelected || []), picked = se[0];
    var rows = props.rows.slice();
    if (sort) { var c0 = cols.filter(function (c) { return c.key === sort.key; })[0]; var get = c0 && c0.sortValue || function (r) { return r[sort.key]; };
      rows.sort(function (a, b) { var x = get(a), y = get(b); return (x > y ? 1 : x < y ? -1 : 0) * (sort.dir === 'asc' ? 1 : -1); }); }
    function toggleSort(c) { if (!c.sortable) return; so[1](sort && sort.key === c.key ? { key: c.key, dir: sort.dir === 'asc' ? 'desc' : 'asc' } : { key: c.key, dir: c.num ? 'desc' : 'asc' }); }
    var ids = rows.map(function (r, i) { return r.id != null ? r.id : i; });
    var all = props.selectable && ids.length && ids.every(function (id) { return picked.indexOf(id) >= 0; });
    function pick(id) { se[1](picked.indexOf(id) >= 0 ? picked.filter(function (x) { return x !== id; }) : picked.concat([id])); }
    function rowKey(e) {
      var tr = e.target.closest && e.target.closest('tr'); if (!tr || e.target !== tr) return;
      var k = e.key;
      if (k === 'ArrowDown' || k === 'j' || k === 'ArrowUp' || k === 'k') { e.preventDefault(); var n = (k === 'ArrowDown' || k === 'j') ? tr.nextElementSibling : tr.previousElementSibling; if (n) n.focus(); }
      else if (k === 'Enter' && props.onRowClick) { e.preventDefault(); tr.click(); }
      else if ((k === 'x' || k === ' ') && props.selectable) { e.preventDefault(); var c = tr.querySelector('.u-td-check'); if (c) c.click(); }
    }
    var focusable = !!(props.onRowClick || props.selectable);
    return h('div', { className: cx('u-table-wrap', props.className) },
      props.selectable && picked.length ? h('div', { className: 'u-table-bulk' }, h('span', { className: 'u-table-bulk-count' }, picked.length + ' selected'), h('span', { className: 'u-spacer' }), props.bulk || null, h(Button, { size: 'sm', variant: 'ghost', onClick: function () { se[1]([]); } }, 'Clear')) : null,
      h('table', { className: cx('u-table', props.dense && 'is-dense', props.selectable && 'is-selectable') },
        h('thead', null, h('tr', null,
          props.selectable ? h('th', { className: 'u-td-check' }, h('span', { role: 'checkbox', tabIndex: 0, 'aria-checked': all ? 'true' : picked.length ? 'mixed' : 'false', 'aria-label': 'Select all', className: cx('u-check-box', 'u-check-box-sm', (all || picked.length) && 'is-on', !all && picked.length && 'is-mixed'), onClick: function () { se[1](all ? [] : ids); } }, h(Icon, { name: all ? 'check' : 'minus' }))) : null,
          cols.map(function (c) {
            var s = sort && sort.key === c.key ? sort.dir : null;
            return h('th', { key: c.key, className: cx(c.num && 'is-num', c.sortable && 'is-sortable', s && 'is-sorted'), style: { width: c.width }, 'aria-sort': s ? (s === 'asc' ? 'ascending' : 'descending') : undefined, onClick: function () { toggleSort(c); } },
              c.sortable ? h('span', { className: 'u-th-sort' }, c.label, h('svg', { viewBox: '0 0 8 12', className: cx('u-sort-mark', s && 'is-' + s), 'aria-hidden': 'true' }, h('path', { d: 'M1 4.5L4 1.5 7 4.5', className: 'u-sort-up' }), h('path', { d: 'M1 7.5L4 10.5 7 7.5', className: 'u-sort-down' }))) : c.label);
          }),
          props.rowActions ? h('th', { className: 'u-td-actions', 'aria-label': 'Actions' }) : null)),
        props.loading ? h('tbody', { 'aria-busy': true }, Array.apply(null, Array(props.loadingRows || 5)).map(function (_, i) {
          return h('tr', { key: 'sk' + i, className: 'is-skeleton' },
            props.selectable ? h('td', { className: 'u-td-check' }, h(Skeleton, { shape: 'block', width: 14, height: 14 })) : null,
            cols.map(function (c, k) { return h('td', { key: c.key, className: cx(c.num && 'is-num') }, h(Skeleton, { shape: 'block', height: 10, width: c.num ? 36 + ((i + k) % 3) * 8 : k === 0 ? 96 + ((i * 37) % 48) : 56 + ((i * 23 + k * 11) % 40) })); }),
            props.rowActions ? h('td', { className: 'u-td-actions' }) : null);
        })) :
        h('tbody', { onKeyDown: rowKey }, rows.length ? rows.map(function (r, i) {
          var id = ids[i], on = picked.indexOf(id) >= 0;
          return h('tr', { key: id, tabIndex: focusable ? 0 : undefined, 'aria-selected': props.selectable ? on : undefined, className: cx(props.onRowClick && 'is-clickable', props.selected === id && 'is-selected', on && 'is-picked'), onClick: props.onRowClick ? function () { props.onRowClick(r); } : undefined },
            props.selectable ? h('td', { className: 'u-td-check', onClick: function (e) { e.stopPropagation(); pick(id); } }, h('span', { role: 'checkbox', 'aria-checked': on, tabIndex: 0, className: cx('u-check-box', 'u-check-box-sm', on && 'is-on') }, h(Icon, { name: 'check' }))) : null,
            cols.map(function (c) {
              var v = c.render ? c.render(r) : r[c.key];
              return h('td', { key: c.key, className: cx(c.mono && 'is-mono', c.muted && 'is-muted', c.num && 'is-num') }, v);
            }),
            props.rowActions ? h('td', { className: 'u-td-actions' }, props.rowActions(r)) : null);
        }) : h('tr', null, h('td', { colSpan: cols.length + (props.selectable ? 1 : 0) + (props.rowActions ? 1 : 0), className: 'u-table-empty' }, props.empty || 'Nothing here yet.')))));
  }
  function KeyValue(props) {
    return h('dl', { className: 'u-kv', 'aria-busy': props.loading || undefined }, props.items.map(function (it, i) {
      return h(React.Fragment, { key: i }, h('dt', null, it.label), h('dd', { className: cx(it.mono && 'is-mono') }, props.loading ? h(Skeleton, { shape: 'block', height: 10, width: 48 + (i * 29) % 56 }) : it.value));
    }));
  }
  function Section(props) {
    return h('section', { className: 'u-section' },
      h('div', { className: 'u-section-head' }, h('h2', { className: 'u-section-title' }, props.title), props.aside ? h('span', { className: 'u-section-aside' }, props.aside) : null),
      props.children);
  }
  function Inspector(props) {
    return h('aside', { className: 'u-inspector', 'aria-label': props.title },
      h('div', { className: 'u-inspector-head' },
        h('div', { className: 'u-inspector-title' }, h('span', { className: 'u-inspector-name' }, props.title), props.status || null),
        props.subtitle ? h('div', { className: 'u-inspector-sub' }, props.subtitle) : null,
        props.actions ? h('div', { className: 'u-inspector-actions' }, props.actions) : null),
      props.children);
  }

  function Card(props) {
    var Tag = props.onClick ? 'button' : 'div';
    return h(Tag, { type: props.onClick ? 'button' : undefined, className: cx('u-card', props.onClick && 'is-clickable', props.className), style: props.style, onClick: props.onClick },
      h('div', { className: 'u-card-row' }, h('span', { className: 'u-card-title' }, props.title), props.aside || null),
      props.description ? h('div', { className: 'u-card-desc' }, props.description) : null,
      props.children);
  }

  /* ---------- feedback ---------- */
  var TONE_WORD = { info: 'Note', warning: 'Warning', danger: 'Error', success: 'Done' };
  function Callout(props) {
    var tone = props.tone || 'info';
    return h('div', { className: 'u-callout', role: tone === 'danger' ? 'alert' : 'note' },
      h(Status, { tone: tone, glyph: tone === 'info' ? 'note' : undefined, className: 'u-callout-word' }, props.word || TONE_WORD[tone]),
      h('div', { className: 'u-callout-text' }, props.children),
      props.action ? h('div', { className: 'u-callout-action' }, props.action) : null);
  }
  function CodeBlock(props) {
    var st = React.useState(false);
    function copy() {
      try { navigator.clipboard.writeText(props.code); } catch (e) {}
      st[1](true); setTimeout(function () { st[1](false); }, 1500);
    }
    return h('div', { className: 'u-code' },
      h('pre', null, h('code', null, props.code)),
      h('button', { type: 'button', className: 'u-code-copy', onClick: copy }, st[0] ? 'Copied' : 'Copy'));
  }
  function Dialog(props) {
    var pr = usePresence(props.open !== false, 130);
    useHotkey(props.onClose && props.open !== false ? 'esc' : null, function () { props.onClose(); });
    if (!pr.mounted) return null;
    var panel = h('div', { className: 'u-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'u-dlg-t' },
      h('h2', { id: 'u-dlg-t', className: 'u-dialog-title' }, props.title),
      props.description ? h('p', { className: 'u-dialog-desc' }, props.description) : null,
      props.children ? h('div', { className: 'u-dialog-body' }, props.children) : null,
      props.footer ? h('div', { className: 'u-dialog-foot' }, props.footer) : null);
    return h('div', { className: cx('u-scrim', props.inline && 'is-inline', pr.closing && 'is-closing'), onMouseDown: function (e) { if (e.target === e.currentTarget && props.onClose) props.onClose(); } }, panel);
  }
  function Toast(props) {
    return h('div', { className: 'u-toast', role: 'status' },
      h('div', { className: 'u-toast-body' },
        props.tone ? h(Status, { tone: props.tone }, props.title) : h('span', { className: 'u-toast-title' }, props.title),
        props.description ? h('span', { className: 'u-toast-desc' }, props.description) : null),
      props.action || null,
      props.onClose ? h(Button, { variant: 'ghost', size: 'sm', icon: 'x', label: 'Dismiss', onClick: props.onClose }) : null);
  }
  function EmptyState(props) {
    return h('div', { className: cx('u-empty', props.backdrop && 'has-backdrop') },
      props.backdrop ? h(AsciiField, { pattern: props.backdrop === true ? 'contours' : props.backdrop, fade: 'left', seed: 3 }) : null,
      h('p', { className: 'u-empty-text' }, h('span', { className: 'u-empty-title' }, props.title), props.description ? ' ' + props.description : null),
      props.action ? h('div', { className: 'u-empty-action' }, props.action) : null);
  }

  function CommandMenu(props) {
    var st = React.useState(''), q = st[0];
    var act = React.useState(0), ai = act[0];
    var op = React.useState(!props.overlay), open = props.overlay ? op[0] : true;
    var pr = usePresence(open, 130), inputRef = React.useRef(null), listRef = React.useRef(null);
    useHotkey(props.overlay ? (props.hotkey || 'mod+k') : null, function () { op[1](!op[0]); st[1](''); act[1](0); }, { inInput: true, label: 'Command menu', group: 'General' });
    var groups = props.groups.map(function (g) {
      return { title: g.title, items: g.items.filter(function (it) { return !q || (it.label + ' ' + (it.hint || '')).toLowerCase().indexOf(q.toLowerCase()) >= 0; }) };
    }).filter(function (g) { return g.items.length; });
    var flat = [].concat.apply([], groups.map(function (g) { return g.items; }));
    function run(it) { if (!it) return; if (it.onRun) it.onRun(); if (props.onRun) props.onRun(it); if (props.overlay) op[1](false); }
    React.useEffect(function () { if (open && props.overlay && inputRef.current) inputRef.current.focus(); }, [open]);
    React.useEffect(function () {
      if (!props.overlay) return;
      function o() { op[1](true); st[1](''); act[1](0); }
      window.addEventListener('kronos:command', o); return function () { window.removeEventListener('kronos:command', o); };
    }, []);
    React.useEffect(function () { var el = listRef.current && listRef.current.querySelector('.u-cmd-item.is-active'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); }, [ai, q]);
    function key(e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); act[1]((ai + 1) % Math.max(1, flat.length)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); act[1]((ai - 1 + flat.length) % Math.max(1, flat.length)); }
      else if (e.key === 'Enter') { e.preventDefault(); run(flat[ai]); }
      else if (e.key === 'Escape' && props.overlay) { e.preventDefault(); op[1](false); }
    }
    var k = -1;
    var panel = h('div', { className: cx('u-cmd', pr.closing && 'is-closing', props.className), role: 'dialog', 'aria-label': 'Command menu', onKeyDown: key },
      h('div', { className: 'u-cmd-input' }, h(Icon, { name: 'search' }),
        h('input', { ref: inputRef, autoFocus: props.autoFocus, role: 'combobox', 'aria-expanded': true, placeholder: props.placeholder || 'Type a command or search', value: q, onChange: function (e) { st[1](e.target.value); act[1](0); } }),
        h(Kbd, { combo: 'esc' })),
      h('div', { className: 'u-cmd-list', ref: listRef, role: 'listbox' }, groups.length ? groups.map(function (g) {
        return h('div', { key: g.title, className: 'u-cmd-group', role: 'group', 'aria-label': g.title },
          h('div', { className: 'u-cmd-group-title' }, g.title),
          g.items.map(function (it) {
            k++; var idx = k, active = idx === ai;
            return h('button', { key: it.label, type: 'button', role: 'option', 'aria-selected': active, tabIndex: -1, className: cx('u-cmd-item', active && 'is-active'), onMouseMove: function () { if (ai !== idx) act[1](idx); }, onClick: function () { run(it); } },
              h('span', { className: 'u-cmd-label' }, it.label),
              it.hint ? h('span', { className: 'u-cmd-hint' }, it.hint) : null,
              it.shortcut ? h(Kbd, { combo: it.shortcut }) : null);
          }));
      }) : h('div', { className: 'u-cmd-empty' }, 'Nothing matches “' + q + '”.')),
      h('div', { className: 'u-cmd-foot' },
        h('span', null, h(Kbd, { combo: 'up' }), h(Kbd, { combo: 'down' }), 'move'),
        h('span', null, h(Kbd, { combo: 'enter' }), 'run'),
        h('span', null, h(Kbd, { combo: props.hotkey || 'mod+k' }), props.overlay ? 'close' : 'open anywhere')));
    if (!props.overlay) return panel;
    if (!pr.mounted) return null;
    return h('div', { className: cx('u-cmd-scrim', pr.closing && 'is-closing'), onMouseDown: function (e) { if (e.target === e.currentTarget) op[1](false); } }, panel);
  }



  /* ---------- shell additions ---------- */
  function IconRail(props) {
    return h('nav', { className: 'u-rail', 'aria-label': 'Apps' },
      props.logo ? h('div', { className: 'u-rail-logo' }, props.logo) : null,
      h('div', { className: 'u-rail-items' }, props.items.map(function (it) {
        return h(Tooltip, { key: it.label, label: it.label, shortcut: it.shortcut, side: 'right' }, h('a', { href: '#', className: cx('u-rail-item', it.active && 'is-active'), 'aria-label': it.label, 'aria-current': it.active ? 'page' : undefined },
          h(Icon, { name: it.icon }), it.alert ? h('span', { className: 'u-rail-alert', 'aria-hidden': 'true' }) : null));
      })),
      props.footer ? h('div', { className: 'u-rail-foot' }, props.footer) : null);
  }
  function Segmented(props) {
    var st = React.useState(props.defaultValue || props.items[0].value);
    var value = props.value != null ? props.value : st[0];
    var ref = React.useRef(null), ind = useIndicator(ref, '.u-seg-item.is-on', [value, props.items.length]);
    function pick(v) { st[1](v); if (props.onChange) props.onChange(v); }
    function key(e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var i = props.items.findIndex(function (it) { return it.value === value; }), n = props.items[(i + (e.key === 'ArrowRight' ? 1 : -1) + props.items.length) % props.items.length];
      pick(n.value); e.preventDefault(); setTimeout(function () { var b = ref.current && ref.current.querySelector('.u-seg-item.is-on'); if (b) b.focus(); });
    }
    return h('div', { ref: ref, className: cx('u-seg', props.block && 'is-block'), role: 'radiogroup', onKeyDown: key },
      ind ? h('span', { className: cx('u-seg-thumb', ind.first && 'is-first'), 'aria-hidden': 'true', style: { transform: 'translateX(' + ind.x + 'px)', width: ind.w + 'px' } }) : null,
      props.items.map(function (it) {
        var on = it.value === value;
        return h('button', { key: it.value, type: 'button', role: 'radio', tabIndex: on ? 0 : -1, 'aria-checked': on, className: cx('u-seg-item', on && 'is-on'), onClick: function () { pick(it.value); } }, it.label);
      }));
  }

  /* ---------- data viz ---------- */
  function fmt(v, d) { return typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: d == null ? 1 : d }) : v; }
  function Delta(props) {
    var up = props.value >= 0, good = props.goodWhen === 'down' ? !up : up;
    return h('span', { className: cx('u-delta', props.neutral ? '' : (good ? 'is-good' : 'is-bad')) }, h(Icon, { name: up ? 'arrow-up' : 'arrow-down', className: 'u-delta-arrow' }), fmt(Math.abs(props.value), props.digits) + (props.unit || ' %'), props.period ? h('span', { className: 'u-delta-period' }, props.period) : null);
  }
  function monoPath(pts) {
    var n = pts.length; if (n < 3) return pts.map(function (q, i) { return (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' ');
    var dx = [], m = [], t = [];
    for (var i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]; }
    t[0] = m[0]; t[n - 1] = m[n - 2];
    for (i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : 3 * (dx[i - 1] + dx[i]) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
    var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (i = 0; i < n - 1; i++) { var h3 = dx[i] / 3; d += ' C' + (pts[i][0] + h3).toFixed(1) + ' ' + (pts[i][1] + t[i] * h3).toFixed(1) + ' ' + (pts[i + 1][0] - h3).toFixed(1) + ' ' + (pts[i + 1][1] - t[i + 1] * h3).toFixed(1) + ' ' + pts[i + 1][0].toFixed(1) + ' ' + pts[i + 1][1].toFixed(1); }
    return d;
  }
  var sparkSeq = 0;
  function Sparkline(props) {
    var d = props.data, w = props.width || 112, hgt = props.height || 28, n = d.length;
    var uid = React.useRef('u-sp' + (++sparkSeq)).current;
    var c = props.tone ? 'var(--' + props.tone + ')' : 'var(--data-1)';
    var min = props.min != null ? props.min : Math.min.apply(null, d), max = Math.max.apply(null, d), span = max - min || 1;
    if (props.kind === 'bars') {
      var gap = 2, bw = (w - gap * (n - 1)) / n, top = Math.max.apply(null, d) || 1, lo = props.min != null ? props.min : 0;
      return h('svg', { className: 'u-spark is-bars', width: w, height: hgt, viewBox: '0 0 ' + w + ' ' + hgt, role: 'img', 'aria-label': props.label || 'Trend' },
        d.map(function (v, i) {
          var bh = Math.max(2, (v - lo) / ((top - lo) || 1) * hgt), last = i === n - 1, bad = props.target != null && v < props.target;
          return h('rect', { key: i, x: (i * (bw + gap)).toFixed(1), y: (hgt - bh).toFixed(1), width: bw.toFixed(1), height: bh.toFixed(1), rx: Math.min(1.5, bw / 2), className: cx('u-spark-bar', last && 'is-last', bad && 'is-flag'), style: bad ? { fill: 'var(--danger)' } : last ? { fill: c } : null });
        }));
    }
    var py = 3, px = 3;
    var pts = d.map(function (v, i) { return [px + i * (w - 2 * px) / (n - 1), py + (1 - (v - min) / span) * (hgt - 2 * py)]; });
    var path = monoPath(pts), last = pts[n - 1];
    return h('svg', { className: 'u-spark', width: w, height: hgt, viewBox: '0 0 ' + w + ' ' + hgt, role: 'img', 'aria-label': props.label || 'Trend' },
      h('defs', null, h('linearGradient', { id: uid, x1: 0, x2: 0, y1: 0, y2: 1 }, h('stop', { offset: '0%', stopColor: c, stopOpacity: .2 }), h('stop', { offset: '100%', stopColor: c, stopOpacity: 0 }))),
      h('path', { d: path + ' L' + last[0].toFixed(1) + ' ' + hgt + ' L' + px + ' ' + hgt + ' Z', fill: 'url(#' + uid + ')', className: 'u-spark-area' }),
      h('path', { d: path, className: 'u-spark-line', style: { stroke: c } }),
      h('circle', { cx: last[0], cy: last[1], r: 2.75, className: 'u-spark-dot', style: { fill: c } }));
  }
  function Kpi(props) {
    if (props.loading) return h('div', { className: 'u-kpi', 'aria-busy': true },
      h('div', { className: 'u-kpi-row' }, h('span', { className: 'u-kpi-label' }, props.label)),
      h(Skeleton, { shape: 'block', className: 'u-kpi-skel', width: 120, height: 28 }),
      h(Skeleton, { shape: 'block', width: 96, height: 10 }));
    return h('div', { className: 'u-kpi' },
      h('div', { className: 'u-kpi-row' },
        h('span', { className: 'u-kpi-label' }, props.label),
        props.trend ? h(Sparkline, { data: props.trend, kind: props.trendKind, tone: props.trendTone, min: props.trendMin, target: props.trendTarget, width: 80, height: 22, label: props.label + ' trend' }) : null),
      h('span', { className: 'u-kpi-value' }, props.value, props.unit ? h('span', { className: 'u-kpi-unit' }, (props.unit.charAt(0) === '/' ? '' : '\u00a0') + props.unit) : null),
      props.delta != null ? h(Delta, { value: props.delta, goodWhen: props.goodWhen, period: props.period, unit: props.deltaUnit, digits: props.digits }) : (props.note ? h('span', { className: 'u-kpi-note' }, props.note) : null));
  }
  function MetricList(props) {
    return h('div', { className: 'u-metrics', role: 'table', 'aria-label': props.label || 'Metrics' }, props.items.map(function (m, i) {
      return h('div', { key: i, className: 'u-metric', role: 'row' },
        h('div', { className: 'u-metric-text', role: 'cell' },
          h('span', { className: 'u-metric-label' }, m.status ? h(Status, { tone: m.status.tone, quiet: true }) : null, m.label),
          m.description ? h('span', { className: 'u-metric-desc' }, m.description) : null),
        h('div', { className: 'u-metric-trend', role: 'cell' }, m.trend ? h(Sparkline, { data: m.trend, kind: m.trendKind, tone: m.trendTone, min: m.trendMin, target: m.trendTarget, width: 112, height: 28, label: m.label + ' trend' }) : null),
        h('div', { className: 'u-metric-now', role: 'cell' },
          h('span', { className: 'u-metric-value' }, m.value, m.unit ? h('span', { className: 'u-metric-unit' }, (String(m.unit).charAt(0) === '/' ? '' : ' ') + m.unit) : null),
          m.delta != null ? h(Delta, { value: m.delta, goodWhen: m.goodWhen, period: m.period, unit: m.deltaUnit, digits: m.digits }) : (m.note ? h('span', { className: 'u-metric-desc' }, m.note) : null)));
    }));
  }
  function KpiStrip(props) { return h('div', { className: 'u-kpis' }, props.items.map(function (k, i) { return h(Kpi, Object.assign({ key: i }, k)); })); }

  function niceScale(v, n) {
    var raw = (v || 1) / (n || 4), e = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / e;
    var step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e, max = Math.ceil((v || 1) / step) * step, t = [];
    for (var x = 0; x <= max + step / 2; x += step) t.push(+x.toFixed(6));
    return { max: max, ticks: t };
  }
  function niceMax(v) { var e = Math.pow(10, Math.floor(Math.log10(v || 1))), f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }
  function useWidth(ref, fallback) {
    var st = React.useState(fallback), LE = React.useLayoutEffect || React.useEffect;
    LE(function () {
      var el = ref.current; if (!el) return;
      st[1](Math.max(120, Math.round(el.getBoundingClientRect().width)));
      var raf = requestAnimationFrame(function () { raf = requestAnimationFrame(function () { el.classList.add('is-live'); }); });
      var ro = new ResizeObserver(function (e) { st[1](Math.max(120, Math.round(e[0].contentRect.width))); });
      ro.observe(el); return function () { cancelAnimationFrame(raf); ro.disconnect(); };
    }, []);
    return st[0];
  }
  var chartSeq = 0;
  function seriesColor(s, k) { return s.color || (s.muted ? 'var(--data-muted)' : 'var(--series-' + ((k % 5) + 1) + ')'); }
  function tickW(t, unit) { return String(fmt(t, 0) + (unit ? ' ' + unit : '')).length * 7.2 + 14; }
  function ChartEmpty(props) {
    return h('div', { className: 'u-chart-empty', style: { height: props.height } },
      h(AsciiField, { pattern: 'grain', fade: 'edges', seed: 13, opacity: .14 }),
      h('p', null, h('span', { className: 'u-empty-title' }, props.title || 'No data in this range.'), props.description ? ' ' + props.description : null));
  }
  function seriesEmpty(series) { return !series || !series.length || series.every(function (s) { return !s.data || !s.data.length; }); }
  function AreaChart(props) { return props.loading ? h(ChartSkeleton, { height: props.height || 220, label: props.label }) : seriesEmpty(props.series) ? h(ChartEmpty, { height: props.height || 220, title: props.emptyTitle, description: props.emptyDescription }) : h(AreaChartBody, props); }
  function AreaChartBody(props) {
    var ref = React.useRef(null), W = useWidth(ref, props.width || 600), H = props.height || 220;
    var uid = React.useRef('u-ts' + (++chartSeq)).current;
    var all = props.series, n = all[0].data.length;
    var off = React.useState({}), hidden = off[0];
    var fo = React.useState(null), focus = fo[0];
    var shown = all.map(function (s, k) { return { s: s, k: k }; }).filter(function (o) { return !hidden[o.k]; });
    var peak = Math.max.apply(null, (shown.length ? shown : [{ s: all[0] }]).map(function (o) { return Math.max.apply(null, o.s.data); }).concat((props.thresholds || []).map(function (t) { return t.value; })));
    var sc = niceScale(peak), max = sc.max, ticks = sc.ticks;
    var axisW = Math.max.apply(null, ticks.map(function (t) { return tickW(t, props.unit); }));
    var pad = { l: axisW, r: 12, t: 16, b: 26 }, iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    var x = function (i) { return pad.l + i * iw / (n - 1); }, y = function (v) { return pad.t + ih - v / max * ih; };
    var hov = React.useState(null), hi = hov[0];
    function onMove(e) { var r = e.currentTarget.getBoundingClientRect(); var i = Math.round((e.clientX - r.left - pad.l) / iw * (n - 1)); hov[1](Math.max(0, Math.min(n - 1, i))); }
    var labels = props.labels || [];
    var stats = function (d) { var sum = 0, mx = -Infinity, mn = Infinity; d.forEach(function (v) { sum += v; if (v > mx) mx = v; if (v < mn) mn = v; }); return { min: mn, max: mx, mean: sum / d.length, last: d[d.length - 1] }; };
    var u = props.unit ? ' ' + props.unit : '';
    var legendMode = props.legend === false ? null : (props.legend || (all.length > 1 || props.thresholds ? 'table' : null));
    var th = (props.thresholds || []).slice().sort(function (a, b) { return a.value - b.value; });
    function toggle(k, e) {
      var next = Object.assign({}, hidden);
      if (e && (e.metaKey || e.ctrlKey)) { next[k] = !next[k]; }
      else { var solo = all.every(function (_, j) { return j === k ? !hidden[j] : hidden[j]; }); next = {}; if (!solo) all.forEach(function (_, j) { if (j !== k) next[j] = true; }); }
      off[1](next);
    }
    return h('div', { className: cx('u-chart', 'u-ts', focus != null && 'has-focus'), ref: ref },
      h('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': props.label, onMouseMove: onMove, onMouseLeave: function () { hov[1](null); } },
        h('defs', null, all.map(function (s, k) { return h('linearGradient', { key: k, id: uid + '-g' + k, x1: 0, x2: 0, y1: 0, y2: 1 }, h('stop', { offset: '0%', stopColor: seriesColor(s, k), stopOpacity: s.muted ? 0 : (all.length > 1 ? .14 : .22) }), h('stop', { offset: '100%', stopColor: seriesColor(s, k), stopOpacity: 0 })); })),
        th.map(function (t, k) { var top = k + 1 < th.length ? y(th[k + 1].value) : pad.t; return h('rect', { key: 'tb' + k, x: pad.l, y: top, width: iw, height: Math.max(0, y(t.value) - top), className: 'u-th-band is-' + t.tone }); }),
        ticks.map(function (t, k) { return h('g', { key: 'y' + k }, h('line', { x1: pad.l, x2: W - pad.r, y1: y(t), y2: y(t), className: cx('u-grid', t === 0 && 'is-base') }), h('text', { x: pad.l - 8, y: y(t) + 4, className: 'u-axis', textAnchor: 'end' }, fmt(t, 0) + (props.unit && t !== 0 ? ' ' + props.unit : ''))); }),
        labels.map(function (l, i) { return l ? h('g', { key: 'x' + i }, i > 0 && i < n - 1 ? h('line', { x1: x(i), x2: x(i), y1: pad.t, y2: pad.t + ih, className: 'u-grid is-v' }) : null, h('text', { x: x(i), y: H - 6, className: 'u-axis', textAnchor: i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' }, l)) : null; }),
        th.map(function (t, k) { return h('g', { key: 'tl' + k, className: 'u-th is-' + t.tone }, h('line', { x1: pad.l, x2: W - pad.r, y1: y(t.value), y2: y(t.value) }), t.label ? h('text', { x: W - pad.r - 4, y: y(t.value) - 5, textAnchor: 'end' }, t.label) : null); }),
        shown.slice().reverse().map(function (o) {
          var s = o.s, k = o.k, c = seriesColor(s, k);
          var d = s.data.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join(' ');
          var dim = focus != null && focus !== k;
          return h('g', { key: k, className: cx('u-ts-series', dim && 'is-dim') },
            s.muted || props.fill === false ? null : h('path', { d: d + ' L' + x(n - 1) + ' ' + y(0) + ' L' + x(0) + ' ' + y(0) + ' Z', fill: 'url(#' + uid + '-g' + k + ')', className: 'u-area' }),
            h('path', { d: d, className: cx('u-line', s.muted && 'is-muted'), style: { stroke: c } }));
        }),
        (props.annotations || []).map(function (a, k) { return h('g', { key: 'an' + k, className: 'u-annot' }, h('line', { x1: x(a.at), x2: x(a.at), y1: pad.t, y2: pad.t + ih }), h('path', { d: 'M' + (x(a.at) - 4) + ' ' + (pad.t + ih) + ' l4 -6 l4 6 z' }), a.label ? h('text', { x: x(a.at) + 6, y: pad.t + 10 }, a.label) : null); }),
        hi != null ? h('g', null, h('line', { x1: x(hi), x2: x(hi), y1: pad.t, y2: pad.t + ih, className: 'u-crosshair' }),
          shown.map(function (o) { return h('circle', { key: o.k, cx: x(hi), cy: y(o.s.data[hi]), r: 3.5, className: 'u-hover-dot', style: { fill: seriesColor(o.s, o.k) } }); })) : null),
      hi != null ? h('div', { className: 'u-tip', style: x(hi) > W / 2 ? { right: (W - x(hi) + 12) + 'px', top: pad.t + 'px' } : { left: (x(hi) + 12) + 'px', top: pad.t + 'px' } },
        h('div', { className: 'u-tip-title' }, (props.tipLabel && props.tipLabel(hi)) || labels[hi] || ''),
        shown.slice().sort(function (a, b) { return b.s.data[hi] - a.s.data[hi]; }).map(function (o) { return h('div', { key: o.k, className: 'u-tip-row' }, h('i', { className: 'u-key', style: { background: seriesColor(o.s, o.k) } }), h('span', null, o.s.name), h('b', null, fmt(o.s.data[hi]) + u)); }),
        th.filter(function (t) { return shown.some(function (o) { return o.s.data[hi] >= t.value; }); }).slice(-1).map(function (t) { return h('div', { key: 't', className: 'u-tip-th is-' + t.tone }, 'Above ' + (t.label || fmt(t.value) + u)); })) : null,
      legendMode === 'table' ? h('table', { className: 'u-ts-legend' },
        h('thead', null, h('tr', null, h('th', null, 'Series'), h('th', null, 'Min'), h('th', null, 'Mean'), h('th', null, 'Max'), h('th', null, 'Last'))),
        h('tbody', null, all.map(function (s, k) {
          var st = stats(s.data);
          return h('tr', { key: k, className: cx(hidden[k] && 'is-off', focus === k && 'is-focus'), onMouseEnter: function () { if (!hidden[k]) fo[1](k); }, onMouseLeave: function () { fo[1](null); }, onClick: function (e) { toggle(k, e); }, title: undefined },
            h('td', null, h('span', { className: 'u-ts-name' }, h('i', { className: cx('u-key', s.muted && 'is-dashed'), style: { background: seriesColor(s, k) } }), s.name)),
            [st.min, st.mean, st.max, st.last].map(function (v, j) { return h('td', { key: j, className: 'is-num' }, fmt(v) + u); }));
        }))) : null);
  }
  function BarChart(props) { return props.loading ? h(ChartSkeleton, { height: props.height || 160, label: props.label }) : (!props.data || !props.data.length) ? h(ChartEmpty, { height: props.height || 160, title: props.emptyTitle, description: props.emptyDescription }) : h(BarChartBody, props); }
  function BarChartBody(props) {
    var ref = React.useRef(null), W = useWidth(ref, props.width || 400), H = props.height || 160;
    var uid = React.useRef('u-bc' + (++chartSeq)).current;
    var d = props.data, n = d.length, th = (props.thresholds || []).slice().sort(function (a, b) { return a.value - b.value; });
    var vals = d.map(function (q) { return q.value; });
    var sc = niceScale(Math.max.apply(null, vals.concat(th.map(function (t) { return t.value; }))), 2), max = sc.max;
    var axisW = Math.max.apply(null, sc.ticks.map(function (t) { return tickW(t, props.unit); }));
    var pad = { l: axisW, r: 4, t: 10, b: 22 }, iw = W - pad.l - pad.r, ih = H - pad.t - pad.b, base = pad.t + ih;
    var band = iw / n, bw = Math.max(2, Math.min(32, band * .8));
    var hov = React.useState(null), hi = hov[0];
    var y = function (v) { return pad.t + ih - v / max * ih; };
    var color = props.color || 'var(--series-1)';
    function toneOf(v) { var t = null; th.forEach(function (x) { if (v >= x.value) t = x.tone; }); return t; }
    function colorOf(v) { var t = toneOf(v); return t ? 'var(--' + t + ')' : color; }
    var u = props.unit ? ' ' + props.unit : '';
    var mean = vals.reduce(function (a, b) { return a + b; }, 0) / n, peak = Math.max.apply(null, vals);
    var tones = [null].concat(th.map(function (t) { return t.tone; })).filter(function (t, i, a) { return a.indexOf(t) === i; });
    return h('div', { className: cx('u-chart', 'u-bars', hi != null && 'has-focus'), ref: ref },
      h('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': props.label, onMouseLeave: function () { hov[1](null); } },
        h('defs', null, tones.map(function (t) { var c = t ? 'var(--' + t + ')' : color; return h('linearGradient', { key: t || 'base', id: uid + '-' + (t || 'base'), x1: 0, x2: 0, y1: 0, y2: 1 }, h('stop', { offset: '0%', stopColor: c, stopOpacity: .55 }), h('stop', { offset: '100%', stopColor: c, stopOpacity: .12 })); })),
        th.map(function (t, k) { var top = k + 1 < th.length ? y(th[k + 1].value) : pad.t; return h('rect', { key: 'tb' + k, x: pad.l, y: top, width: iw, height: Math.max(0, y(t.value) - top), className: 'u-th-band is-' + t.tone }); }),
        sc.ticks.map(function (t, k) { return h('g', { key: k }, h('line', { x1: pad.l, x2: W - pad.r, y1: y(t), y2: y(t), className: cx('u-grid', t === 0 && 'is-base') }), h('text', { x: pad.l - 8, y: y(t) + 4, className: 'u-axis', textAnchor: 'end' }, fmt(t, 0) + (props.unit && t !== 0 ? ' ' + props.unit : ''))); }),
        d.map(function (q, i) { var show = (props.every ? i % props.every === 0 : true) && q.label; return show && i > 0 ? h('line', { key: 'v' + i, x1: pad.l + (i + .5) * band, x2: pad.l + (i + .5) * band, y1: pad.t, y2: base, className: 'u-grid is-v' }) : null; }),
        d.map(function (q, i) {
          var bh = Math.max(2, q.value / max * ih), bx = pad.l + i * band + (band - bw) / 2, by = base - bh, t = toneOf(q.value), c = colorOf(q.value), on = hi === i;
          return h('g', { key: i, className: cx('u-bar', on && 'is-hover'), onMouseEnter: function () { hov[1](i); } },
            h('rect', { x: pad.l + i * band, y: pad.t, width: band, height: ih, className: cx('u-bar-hit', on && 'is-on') }),
            h('path', { d: 'M' + bx + ' ' + base + ' V' + by + ' H' + (bx + bw) + ' V' + base + ' Z', fill: 'url(#' + uid + '-' + (t || 'base') + ')', className: 'u-bar-body' }),
            h('path', { d: 'M' + bx + ' ' + (by + .75) + ' H' + (bx + bw), className: 'u-bar-edge', style: { stroke: c } }),
            (props.every ? i % props.every === 0 : true) && q.label ? h('text', { x: bx + bw / 2, y: H - 6, className: 'u-axis', textAnchor: 'middle' }, q.label) : null);
        }),
        th.map(function (t, k) { return h('g', { key: 'tl' + k, className: 'u-th is-' + t.tone }, h('line', { x1: pad.l, x2: W - pad.r, y1: y(t.value), y2: y(t.value) }), t.label ? h('text', { x: W - pad.r - 4, y: y(t.value) - 5, textAnchor: 'end' }, t.label) : null); })),
      hi != null ? h('div', { className: 'u-tip', style: pad.l + hi * band > W / 2 ? { right: (W - pad.l - hi * band + 8) + 'px', top: '4px' } : { left: (pad.l + (hi + 1) * band + 8) + 'px', top: '4px' } },
        h('div', { className: 'u-tip-title' }, d[hi].tip || d[hi].label),
        h('div', { className: 'u-tip-row' }, h('i', { className: 'u-key', style: { background: colorOf(d[hi].value) } }), h('span', null, props.series || props.label), h('b', null, fmt(d[hi].value) + u)),
        toneOf(d[hi].value) ? h('div', { className: 'u-tip-th is-' + toneOf(d[hi].value) }, 'Above ' + (th.filter(function (t) { return d[hi].value >= t.value; }).slice(-1)[0].label || '')) : null) : null,
      props.legend === false ? null : h('div', { className: 'u-bars-legend' },
        h('span', { className: 'u-bars-name' }, h('i', { className: 'u-key', style: { background: color } }), props.series || props.label),
        [['Mean', mean], ['Max', peak], ['Last', vals[n - 1]]].map(function (p) { return h('span', { key: p[0], className: 'u-bars-stat' }, h('span', null, p[0]), fmt(p[1]) + u); })));
  }
  function BarList(props) {
    var max = Math.max.apply(null, props.items.map(function (i) { return i.value; }));
    return h('ol', { className: 'u-barlist' }, props.items.map(function (it, i) {
      return h('li', { key: it.label },
        h('div', { className: 'u-barlist-row' }, h('span', { className: 'u-barlist-rank' }, i + 1), h('span', { className: 'u-barlist-label' }, it.label), h('span', { className: 'u-barlist-value' }, it.display || fmt(it.value))),
        h('div', { className: 'u-barlist-track' }, h('div', { className: cx('u-barlist-fill', i === 0 && 'is-main'), style: { width: (it.value / max * 100) + '%' } })));
    }));
  }
  function Donut(props) {
    var size = props.size || 120, sw = props.stroke || 10, r = (size - sw) / 2, c = 2 * Math.PI * r, pct = Math.max(0, Math.min(1, props.value / (props.max || 100)));
    return h('div', { className: 'u-donut', style: { width: size, height: size } },
      h('svg', { width: size, height: size, viewBox: '0 0 ' + size + ' ' + size, role: 'img', 'aria-label': props.label + ': ' + props.center },
        h('circle', { cx: size / 2, cy: size / 2, r: r, className: 'u-donut-track', strokeWidth: sw }),
        h('circle', { cx: size / 2, cy: size / 2, r: r, className: 'u-donut-fill', strokeWidth: sw, strokeDasharray: (c * pct) + ' ' + c, transform: 'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')' })),
      h('div', { className: 'u-donut-center' }, h('span', { className: 'u-donut-value' }, props.center), props.sub ? h('span', { className: 'u-donut-sub' }, props.sub) : null));
  }
  var DAYN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function UptimeBar(props) {
    var STATE = { up: 'Operational', degraded: 'Degraded', down: 'Outage', none: 'No data' };
    var TONE = { up: 'success', degraded: 'warning', down: 'danger', none: null };
    var days = props.days.map(function (d) { return typeof d === 'string' ? { state: d } : d; });
    var end = props.end ? new Date(props.end) : new Date();
    var hv = React.useState(null), hi = hv[0], ref = React.useRef(null);
    function dateOf(i) { var d = new Date(end); d.setDate(d.getDate() - (days.length - 1 - i)); return DAYN[d.getDay()] + ' ' + d.getDate() + ' ' + MONN[d.getMonth()]; }
    function onMove(e) {
      var r = e.currentTarget.getBoundingClientRect(), i = Math.floor((e.clientX - r.left) / r.width * days.length);
      hv[1](Math.max(0, Math.min(days.length - 1, i)));
    }
    var tip = null;
    if (hi != null && ref.current) {
      var d = days[hi], w = ref.current.getBoundingClientRect().width, cx0 = (hi + .5) * w / days.length;
      var detail = d.note || (d.state === 'up' ? (d.uptime || '100 %') + ' uptime' : d.state === 'none' ? 'Not monitored yet' : (d.duration || (d.state === 'down' ? 'Down' : 'Slow')) + (d.uptime ? ' · ' + d.uptime : ''));
      tip = h('div', { className: 'u-uptime-tip', style: { left: Math.max(90, Math.min(w - 90, cx0)) + 'px' } },
        h('div', { className: 'u-tip-title' }, dateOf(hi)),
        h('div', { className: 'u-uptime-tip-state' }, TONE[d.state] ? h(Status, { tone: TONE[d.state] }, STATE[d.state]) : h('span', null, STATE[d.state])),
        h('div', { className: 'u-uptime-tip-detail' }, detail));
    }
    return h('div', { className: cx('u-uptime', hi != null && 'has-focus') },
      h('div', { className: 'u-uptime-head' }, h('span', { className: 'u-name' }, props.label), h('span', { className: 'u-uptime-pct' }, props.percent)),
      h('div', { className: 'u-uptime-ticks', ref: ref, role: 'img', 'aria-label': props.label + ' uptime ' + props.percent, onMouseMove: onMove, onMouseLeave: function () { hv[1](null); } },
        days.map(function (d, i) { return h('span', { key: i, className: cx('u-tick', 'is-' + d.state, hi === i && 'is-hover') }); })),
      tip,
      h('div', { className: 'u-uptime-axis' }, h('span', null, props.from || days.length + ' days ago'), h('span', null, 'today')));
  }
  function Panel(props) {
    var head = (props.title || props.aside || props.menu) ? h('div', { className: 'u-panel-head' },
      h('h2', { className: 'u-panel-title' }, props.title),
      (props.aside || props.menu) ? h('div', { className: 'u-panel-aside' }, props.aside || null,
        props.menu ? h('div', { className: 'u-panel-menu' }, h(Dropdown, { align: 'end', items: props.menu, trigger: function (open, toggle) { return h(Button, { size: 'sm', variant: 'ghost', icon: 'more', label: (props.title || 'Panel') + ' actions', onClick: toggle, 'aria-expanded': open }); } })) : null) : null) : null;
    return h('section', { className: cx('u-panel', props.menu && 'has-menu', props.loading && 'is-loading', props.className), style: props.style, 'aria-busy': props.loading || undefined }, props.loading ? h(LoadingBar, { className: 'u-panel-loadbar', label: (props.title || 'Panel') + ' loading' }) : null, head, props.children);
  }


  /* ---------- themes ---------- */
  var THEMES = [
    { id: 'graphite', name: 'Graphite', note: 'Warm charcoal, monochrome' }, { id: 'ink', name: 'Ink', note: 'Neutral black, signal red' }, { id: 'coal', name: 'Coal', note: 'Cool slate, ice blue' },
    { id: 'paper', name: 'Paper', note: 'Warm paper, monochrome' }, { id: 'ash', name: 'Ash', note: 'Pale ash, red' }, { id: 'frost', name: 'Frost', note: 'Frost white, teal' }];
  function ThemePicker(props) {
    var st = React.useState(props.value || document.documentElement.getAttribute('data-theme') || 'graphite');
    function pick(id) { st[1](id); if (props.apply !== false) document.documentElement.setAttribute('data-theme', id); if (props.onChange) props.onChange(id); }
    return h('div', { className: 'u-themes', role: 'radiogroup', 'aria-label': 'Theme' }, (props.themes || THEMES).map(function (t) {
      var on = st[0] === t.id;
      return h('button', { key: t.id, type: 'button', role: 'radio', 'aria-checked': on, className: cx('u-theme', on && 'is-on'), onClick: function () { pick(t.id); } },
        h('span', { className: 'u-theme-prev', 'data-theme': t.id },
          h('span', { className: 'u-tp-rail' }), h('span', { className: 'u-tp-pane' }, h('span', { className: 'u-tp-l1' }), h('span', { className: 'u-tp-l2' }), h('span', { className: 'u-tp-chart' }, [5, 8, 6, 11, 9, 14].map(function (v, i) { return h('i', { key: i, style: { height: v * 2 + 'px' }, className: i === 5 ? 'is-main' : '' }); }))),
          h('span', { className: 'u-tp-sl' })),
        h('span', { className: 'u-theme-text' }, h('span', { className: 'u-theme-name' }, t.name), h('span', { className: 'u-theme-note' }, t.note)));
    }));
  }


  /* ---------- more form controls ---------- */
  function Textarea(props) {
    var id = useId(props.id);
    var st = React.useState(props.defaultValue || '');
    var rest = omit(props, ['label', 'hint', 'error', 'className', 'id', 'optional', 'mono', 'maxLength', 'rows', 'defaultValue', 'onChange']);
    var len = (props.value != null ? props.value : st[0]).length;
    return h(Field, { id: id, label: props.label, hint: props.hint, error: props.error, optional: props.optional, className: props.className },
      h('div', { className: cx('u-input', 'u-textarea', props.error && 'is-error', props.disabled && 'is-disabled') },
        h('textarea', Object.assign({ id: id, rows: props.rows || 4, maxLength: props.maxLength, className: props.mono ? 'is-mono' : undefined, defaultValue: props.value == null ? props.defaultValue : undefined,
          onChange: function (e) { st[1](e.target.value); if (props.onChange) props.onChange(e); } }, rest)),
        props.maxLength ? h('span', { className: 'u-textarea-count' }, len + ' / ' + props.maxLength) : null));
  }
  function RadioGroup(props) {
    var st = React.useState(props.defaultValue != null ? props.defaultValue : props.options[0].value);
    var value = props.value != null ? props.value : st[0];
    var name = useId(props.name);
    return h('fieldset', { className: cx('u-radios', props.inline && 'is-inline') },
      props.label ? h('legend', { className: 'u-field-label' }, props.label) : null,
      props.options.map(function (o) {
        return h('label', { key: o.value, className: cx('u-radio', o.disabled && 'is-disabled') },
          h('input', { type: 'radio', name: name, value: o.value, checked: value === o.value, disabled: o.disabled, onChange: function () { st[1](o.value); if (props.onChange) props.onChange(o.value); } }),
          h('span', { className: 'u-radio-mark', 'aria-hidden': 'true' }),
          h('span', { className: 'u-check-text' }, h('span', { className: 'u-check-label' }, o.label), o.description ? h('span', { className: 'u-check-desc' }, o.description) : null));
      }));
  }
  function Ticker(props) {
    var text = String(props.value), prev = React.useRef({ text: text, at: 0, anim: false });
    var p = prev.current;
    if (p.text !== text) {
      var now = Date.now();
      /* only a single, deliberate change fades; dragging or wheel scrolling updates instantly */
      p.anim = now - p.at > 300; p.at = now; p.text = text;
    }
    return h('span', { className: cx('u-ticker', props.className) }, h('span', { key: p.anim ? text : 'v', className: cx('u-ticker-val', p.anim && 'is-new') }, text));
  }
  function Slider(props) {
    var id = useId(props.id), min = props.min || 0, max = props.max == null ? 100 : props.max;
    var st = React.useState(props.defaultValue != null ? props.defaultValue : min);
    var v = props.value != null ? props.value : st[0], pct = (v - min) / (max - min) * 100;
    return h('div', { className: 'u-field' },
      props.label ? h('div', { className: 'u-slider-head' }, h('label', { className: 'u-field-label', htmlFor: id }, props.label), h('span', { className: 'u-slider-value' }, h(Ticker, { value: props.format ? props.format(v) : v }), props.unit ? h('span', { className: 'u-slider-unit' }, props.unit) : null)) : null,
      h('input', { id: id, type: 'range', className: 'u-slider', min: min, max: max, step: props.step || 1, value: v, style: { '--pct': pct + '%' }, onChange: function (e) { var n = +e.target.value; st[1](n); if (props.onChange) props.onChange(n); } }),
      props.marks ? h('div', { className: 'u-slider-marks', 'aria-hidden': true }, props.marks.map(function (m) {
        var p = (parseFloat(m) - min) / (max - min), st = p <= 0 ? { left: 0 } : p >= 1 ? { right: 0 } : { left: 'calc(4px + (100% - 8px) * ' + p + ')', transform: 'translateX(-50%)' };
        return h('span', { key: m, style: st }, m);
      })) : null);
  }
  function NumberInput(props) {
    var id = useId(props.id), step = props.step || 1;
    var st = React.useState(props.defaultValue != null ? props.defaultValue : 0);
    var v = props.value != null ? props.value : st[0];
    var inRef = React.useRef(null), last = React.useRef(0);
    function set(n) { if (props.min != null) n = Math.max(props.min, n); if (props.max != null) n = Math.min(props.max, n); st[1](n); if (props.onChange) props.onChange(n); }
    /* stepping fades the value in place like the Slider; held keys and fast clicks update instantly */
    function stepTo(n) {
      var now = Date.now(), el = inRef.current;
      if (el && el.animate && now - last.current > 300 && n !== v) el.animate([{ opacity: .25 }, { opacity: 1 }], { duration: 120, easing: 'cubic-bezier(.23,1,.32,1)' });
      last.current = now; set(n);
    }
    function onKey(e) { if (e.key === 'ArrowUp') { e.preventDefault(); stepTo(v + step); } else if (e.key === 'ArrowDown') { e.preventDefault(); stepTo(v - step); } }
    return h(Field, { id: id, label: props.label, hint: props.hint, error: props.error },
      h('div', { className: 'u-input u-number' },
        h('button', { type: 'button', className: 'u-number-btn', 'aria-label': 'Decrease', disabled: props.min != null && v <= props.min, onClick: function () { stepTo(v - step); } }, h(Icon, { name: 'minus' })),
        h('input', { id: id, ref: inRef, inputMode: 'numeric', className: 'is-mono', value: v, onKeyDown: onKey, onChange: function (e) { var n = parseFloat(e.target.value); if (!isNaN(n)) set(n); } }),
        props.unit ? h('span', { className: 'u-input-suffix' }, props.unit) : null,
        h('button', { type: 'button', className: 'u-number-btn', 'aria-label': 'Increase', disabled: props.max != null && v >= props.max, onClick: function () { stepTo(v + step); } }, h(Icon, { name: 'plus' }))));
  }
  function MultiSelect(props) {
    var id = useId(props.id);
    var st = React.useState(props.defaultValue || []);
    var sel = props.value || st[0];
    function toggle(v) { var n = sel.indexOf(v) >= 0 ? sel.filter(function (x) { return x !== v; }) : sel.concat([v]); st[1](n); if (props.onChange) props.onChange(n); }
    var labels = props.options.filter(function (o) { return sel.indexOf(o.value) >= 0; }).map(function (o) { return o.label; });
    var ref = React.useRef(null), op = React.useState(!!props.defaultOpen), pr = usePresence(op[0], 130);
    useOutside(ref, function () { op[1](false); });
    return h(Field, { id: id, label: props.label, hint: props.hint },
      h('div', { className: cx('u-dropdown', 'is-attached', (op[0] || pr.closing) && 'is-open', pr.closing && 'is-closing'), ref: ref },
        h('button', { id: id, type: 'button', 'aria-expanded': op[0], className: cx('u-input', 'u-select', op[0] && 'is-open'), onClick: function () { op[1](!op[0]); } },
          h('span', { className: cx('u-select-value', !labels.length && 'is-placeholder', props.mono && 'is-mono') }, labels.length ? (labels.length > 2 ? labels.slice(0, 2).join(', ') + ' +' + (labels.length - 2) : labels.join(', ')) : (props.placeholder || 'None')),
          h(Icon, { name: 'chevron-down', className: 'u-select-chev' })),
        pr.mounted ? h('div', { className: cx('u-menu', 'is-attached', props.mono && 'is-mono', pr.closing && 'is-closing'), role: 'listbox', 'aria-multiselectable': 'true', onKeyDown: function (e) { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); var it = Array.prototype.slice.call(e.currentTarget.querySelectorAll('.u-menu-item')), i = it.indexOf(document.activeElement), n = it[(i + (e.key === 'ArrowDown' ? 1 : -1) + it.length) % it.length]; if (n) n.focus(); } },
          props.options.map(function (o) {
            var on = sel.indexOf(o.value) >= 0;
            return h('button', { key: o.value, type: 'button', role: 'option', 'aria-selected': on, className: 'u-menu-item', onClick: function () { toggle(o.value); } },
              h('span', { className: cx('u-check-box', 'u-check-box-sm', on && 'is-on'), 'aria-hidden': 'true' }, h(Icon, { name: 'check' })),
              h('span', { className: 'u-menu-label' }, o.label, o.hint ? h('span', { className: 'u-menu-hint' }, o.hint) : null));
          }),
          h('div', { className: 'u-menu-sep' }),
          h('div', { className: 'u-menu-foot' }, h('button', { type: 'button', className: 'u-link-btn', onClick: function () { st[1]([]); if (props.onChange) props.onChange([]); } }, 'Clear'), h('span', { className: 'u-count' }, sel.length + ' of ' + props.options.length))) : null));
  }

  /* ---------- date & time ---------- */
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MON3 = MONTHS.map(function (m) { return m.slice(0, 3); });
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d ? d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) : ''; }
  function same(a, b) { return a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function short(d) { return d.getDate() + ' ' + MON3[d.getMonth()]; }
  function Calendar(props) {
    var today = props.today || new Date();
    var base = props.value || (props.range && (props.range[1] || props.range[0])) || today;
    var vm = React.useState(new Date(base.getFullYear(), base.getMonth() + (props.offset || 0), 1)), view = vm[0];
    var first = (view.getDay() + 6) % 7, days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    var cells = [];
    for (var i = 0; i < first; i++) cells.push(null);
    for (var d = 1; d <= days; d++) cells.push(new Date(view.getFullYear(), view.getMonth(), d));
    var r = props.range || [];
    var fc = React.useState(null), focus = fc[0] || props.value || r[1] || r[0] || (view.getMonth() === today.getMonth() ? today : new Date(view.getFullYear(), view.getMonth(), 1));
    var gridRef = React.useRef(null), wantFocus = React.useRef(!!props.autoFocus);
    function inRange(c) { return r[0] && r[1] && c > r[0] && c < r[1]; }
    function move(n) { vm[1](new Date(view.getFullYear(), view.getMonth() + n, 1)); }
    function shift(d) {
      var n = new Date(focus.getFullYear(), focus.getMonth(), focus.getDate() + d);
      if (props.min && n < props.min) return; if (props.max && n > props.max) return;
      fc[1](n); wantFocus.current = true;
      if (n.getMonth() !== view.getMonth() || n.getFullYear() !== view.getFullYear()) vm[1](new Date(n.getFullYear(), n.getMonth(), 1));
    }
    React.useEffect(function () { if (wantFocus.current && gridRef.current) { var b = gridRef.current.querySelector('[data-focus="1"]'); if (b) b.focus(); wantFocus.current = false; } });
    function key(e) {
      var m = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (m) { e.preventDefault(); shift(m); return; }
      if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); var dir = e.key === 'PageUp' ? -1 : 1; var t = new Date(focus.getFullYear(), focus.getMonth() + dir, Math.min(focus.getDate(), 28)); fc[1](t); wantFocus.current = true; vm[1](new Date(t.getFullYear(), t.getMonth(), 1)); return; }
      if (e.key === 'Home') { e.preventDefault(); shift(-((focus.getDay() + 6) % 7)); return; }
      if (e.key === 'End') { e.preventDefault(); shift(6 - (focus.getDay() + 6) % 7); return; }
    }
    return h('div', { className: 'u-cal' },
      h('div', { className: 'u-cal-head' },
        props.hidePrev ? h('span', { className: 'u-cal-nav-ph' }) : h('button', { type: 'button', className: 'u-cal-nav', 'aria-label': 'Previous month', onClick: function () { move(-1); } }, h(Icon, { name: 'chevron-left' })),
        h('span', { className: 'u-cal-title' }, MONTHS[view.getMonth()] + ' ' + view.getFullYear()),
        props.hideNext ? h('span', { className: 'u-cal-nav-ph' }) : h('button', { type: 'button', className: 'u-cal-nav', 'aria-label': 'Next month', onClick: function () { move(1); } }, h(Icon, { name: 'chevron' }))),
      h('div', { className: 'u-cal-grid', role: 'grid', ref: gridRef, onKeyDown: key, 'aria-label': MONTHS[view.getMonth()] + ' ' + view.getFullYear() },
        ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(function (w) { return h('span', { key: w, className: 'u-cal-wd' }, w); }),
        cells.map(function (c, i) {
          if (!c) return h('span', { key: 'e' + i });
          var sel = same(c, props.value) || same(c, r[0]) || same(c, r[1]);
          var dis = (props.min && c < props.min) || (props.max && c > props.max);
          var isF = same(c, focus);
          return h('button', { key: i, type: 'button', disabled: dis, 'aria-selected': sel, tabIndex: isF ? 0 : -1, 'data-focus': isF ? '1' : undefined, 'aria-label': c.toDateString(), className: cx('u-cal-day', sel && 'is-selected', inRange(c) && 'is-in-range', same(c, r[0]) && r[1] && 'is-start', same(c, r[1]) && 'is-end', same(c, today) && 'is-today', props.ghost && same(c, props.ghost) && 'is-ghost', (i % 7) > 4 && 'is-weekend'), 'data-date': c.getTime(), onPointerDown: props.onDragStart && !dis ? function (e) { if (e.button !== 0) return; e.preventDefault(); fc[1](c); props.onDragStart(c, e); } : undefined, onPointerEnter: props.onHover ? function () { props.onHover(c); } : undefined, onClick: function (e) { fc[1](c); if (props.onDragStart && e.detail !== 0) return; if (props.onPick) props.onPick(c); } }, c.getDate());
        })));
  }
  function DatePicker(props) {
    var id = useId(props.id);
    var st = React.useState(props.defaultValue || null), op = React.useState(!!props.defaultOpen);
    var ref = React.useRef(null), pr = usePresence(op[0], 130), byUser = React.useRef(false);
    useOutside(ref, function () { op[1](false); });
    var v = props.value || st[0];
    return h(Field, { id: id, label: props.label, hint: props.hint, error: props.error },
      h('div', { className: cx('u-dropdown', 'is-attached', 'u-date-drop', (op[0] || pr.closing) && 'is-open', pr.closing && 'is-closing'), ref: ref },
        h('button', { id: id, type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': op[0], className: cx('u-input', 'u-select', op[0] && 'is-open'), onClick: function () { byUser.current = true; op[1](!op[0]); } },
          h(Icon, { name: 'calendar' }),
          h('span', { className: cx('u-select-value', 'is-mono', !v && 'is-placeholder') }, v ? iso(v) : 'YYYY-MM-DD'),
          null),
        pr.mounted ? h('div', { className: cx('u-menu', 'is-attached', 'u-date-panel', pr.closing && 'is-closing'), role: 'dialog' },
          h(Calendar, { value: v, today: props.today, min: props.min, max: props.max, autoFocus: byUser.current, onPick: function (d) { st[1](d); op[1](false); if (props.onChange) props.onChange(d); var b = document.getElementById(id); if (b) b.focus(); } }),
          h('div', { className: 'u-pop-foot' }, h('button', { type: 'button', className: 'u-link-btn', onClick: function () { var t = props.today || new Date(); st[1](t); op[1](false); } }, 'Today'),
            h('span', { className: 'u-pop-hint' }, h(Kbd, { combo: 'left' }), h(Kbd, { combo: 'right' }), h(Kbd, { combo: 'up' }), h(Kbd, { combo: 'down' }), 'move', h(Kbd, { combo: 'enter' }), 'pick'))) : null));
  }
  function TimePicker(props) {
    var id = useId(props.id), stepM = props.step || 5;
    var st = React.useState(props.defaultValue || '09:30'), op = React.useState(!!props.defaultOpen);
    var ref = React.useRef(null), pr = usePresence(op[0], 130), byUser = React.useRef(false);
    useOutside(ref, function () { op[1](false); });
    var v = props.value || st[0], hh = v.split(':')[0], mm = v.split(':')[1];
    function colKey(e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      var col = e.target.closest('.u-time-col'); if (!col) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { var other = e.key === 'ArrowRight' ? col.nextElementSibling : col.previousElementSibling; var t = other && (other.querySelector('.is-on') || other.firstChild); if (t) t.focus(); return; }
      var opts = Array.prototype.slice.call(col.children), i = opts.indexOf(e.target), n = opts[Math.max(0, Math.min(opts.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
      if (n) { n.focus(); n.click(); }
    }
    function set(nh, nm) { var n = nh + ':' + nm; st[1](n); if (props.onChange) props.onChange(n); }
    var hours = [], mins = [];
    for (var i = 0; i < 24; i++) hours.push(pad(i));
    for (var j = 0; j < 60; j += stepM) mins.push(pad(j));
    function col(list, cur, onPick, label) {
      return h('div', { className: 'u-time-col', role: 'listbox', 'aria-label': label, onKeyDown: colKey, ref: function (el) { if (el) { var s = el.querySelector('.is-on'); if (s && !el.dataset.done) { el.scrollTo({ top: s.offsetTop - 85, behavior: 'instant' }); el.dataset.done = 1; if (byUser.current && label === 'Hour') s.focus({ preventScroll: true }); } } } },
        list.map(function (x) { return h('button', { key: x, type: 'button', role: 'option', tabIndex: x === cur ? 0 : -1, 'aria-selected': x === cur, className: cx('u-time-opt', x === cur && 'is-on'), onClick: function (e) { var b = e.currentTarget; b.parentNode.scrollTo({ top: b.offsetTop - 85, behavior: 'smooth' }); onPick(x); } }, x); }));
    }
    return h(Field, { id: id, label: props.label, hint: props.hint },
      h('div', { className: cx('u-dropdown', 'is-attached', 'u-time-drop', (op[0] || pr.closing) && 'is-open', pr.closing && 'is-closing'), ref: ref },
        h('button', { id: id, type: 'button', 'aria-expanded': op[0], className: cx('u-input', 'u-select', op[0] && 'is-open'), onClick: function () { byUser.current = true; op[1](!op[0]); } },
          h(Icon, { name: 'clock' }), h('span', { className: 'u-select-value is-mono' }, props.zone ? v + ' ' + props.zone : v)),
        pr.mounted ? h('div', { className: cx('u-menu', 'is-attached', 'u-time-panel', pr.closing && 'is-closing') },
          h('div', { className: 'u-time-head' }, h('span', null, 'Hour'), h('span', null, 'Minute')),
          h('div', { className: 'u-time' },
            col(hours, hh, function (x) { set(x, mm); }, 'Hour'), col(mins, mm, function (x) { set(hh, x); }, 'Minute')),
          h('div', { className: 'u-pop-foot' },
            h('button', { type: 'button', className: 'u-link-btn', onClick: function () { var d = new Date(), m = Math.floor(d.getMinutes() / stepM) * stepM; set(pad(d.getHours()), pad(m)); } }, 'Now'),
            h('span', { className: 'u-pop-hint' }, h(Kbd, { combo: 'up' }), h(Kbd, { combo: 'down' }), h(Kbd, { combo: 'left' }), h(Kbd, { combo: 'right' })))) : null));
  }
  var PRESETS = [{ label: 'Last 24 hours', days: 1 }, { label: 'Last 7 days', days: 7 }, { label: 'Last 30 days', days: 30 }, { label: 'Last 90 days', days: 90 }];
  function DateRangePicker(props) {
    var today = props.today || new Date();
    var st = React.useState(props.defaultValue || [new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7), today]);
    var draft = React.useState(st[0]), op = React.useState(!!props.defaultOpen), ref = React.useRef(null), pr = usePresence(op[0], 130);
    useOutside(ref, function () { op[1](false); });
    var r = draft[0], hv = React.useState(null), dg = React.useState(false);
    function pick(d) { if (!r[0] || r[1]) draft[1]([d, null]); else draft[1](d < r[0] ? [d, r[0]] : [r[0], d]); }
    function order(a, b) { return a <= b ? [a, b] : [b, a]; }
    /* press on a day, hold and drag forwards or backwards (across both months), release to set the range */
    function dragStart(d) {
      var anchor = d, last = d, moved = false;
      dg[1](true); hv[1](null); draft[1]([d, null]);
      function at(e) { var el = document.elementFromPoint(e.clientX, e.clientY); el = el && el.closest && el.closest('[data-date]'); return el && !el.disabled ? new Date(+el.getAttribute('data-date')) : null; }
      function onMove(e) { var x = at(e); if (!x || same(x, last)) return; last = x; moved = moved || !same(x, anchor); draft[1](order(anchor, x)); }
      function onUp(e) {
        document.removeEventListener('pointermove', onMove); document.removeEventListener('pointerup', onUp); document.removeEventListener('pointercancel', onUp);
        dg[1](false);
        if (!moved) { /* a plain click: first click sets the start, the next one the end */
          if (r[0] && !r[1] && !same(r[0], anchor)) draft[1](order(r[0], anchor)); else draft[1]([anchor, null]);
        }
      }
      document.addEventListener('pointermove', onMove); document.addEventListener('pointerup', onUp); document.addEventListener('pointercancel', onUp);
    }
    var shown = !dg[0] && r[0] && !r[1] && hv[0] && !same(hv[0], r[0]) ? order(r[0], hv[0]) : r;
    var previewing = shown !== r;
    function preset(p) { draft[1]([new Date(today.getFullYear(), today.getMonth(), today.getDate() - p.days), today]); }
    var cur = st[0], n = cur[1] ? Math.round((cur[1] - cur[0]) / 864e5) : 0;
    useAttachFit(ref, pr.mounted);
    return h('div', { className: cx('u-dropdown', 'is-attached', (op[0] || pr.closing) && 'is-open', pr.closing && 'is-closing', props.align === 'end' && 'is-end'), ref: ref },
      h('button', { type: 'button', className: cx('u-btn', 'u-btn-secondary', 'u-range-btn'), 'aria-expanded': op[0], onClick: function () { draft[1](st[0]); op[1](!op[0]); } },
        h(Icon, { name: 'calendar' }), h('span', null, short(cur[0]) + ' – ' + (cur[1] ? short(cur[1]) : '…')), h(Icon, { name: 'chevron-down', className: 'u-select-chev' })),
      pr.mounted ? h('div', { className: cx('u-pop', 'u-range-pop', pr.closing && 'is-closing'), role: 'dialog' },
        h('div', { className: 'u-range-body' },
          h('div', { className: 'u-range-presets' }, PRESETS.map(function (p) {
            var on = r[1] && same(r[1], today) && Math.round((r[1] - r[0]) / 864e5) === p.days;
            return h('button', { key: p.label, type: 'button', className: cx('u-menu-item', on && 'is-active'), onClick: function () { preset(p); } }, h('span', { className: 'u-menu-label' }, p.label), on ? h('span', { className: 'u-menu-check' }, h(Icon, { name: 'check' })) : null);
          })),
          h('div', { className: cx('u-range-cals', dg[0] && 'is-dragging', previewing && 'is-preview'), onPointerLeave: function () { hv[1](null); } },
            h(Calendar, { range: shown, today: today, offset: -1, hideNext: true, onPick: pick, onDragStart: dragStart, onHover: function (d) { hv[1](d); }, ghost: previewing ? hv[0] : null, max: today }),
            h(Calendar, { range: shown, today: today, hidePrev: true, onPick: pick, onDragStart: dragStart, onHover: function (d) { hv[1](d); }, ghost: previewing ? hv[0] : null, max: today }))),
        h('div', { className: 'u-pop-foot' },
          h('span', { className: 'u-range-iso' }, iso(r[0]), h(Icon, { name: 'arrow-right' }), r[1] ? iso(r[1]) : 'pick an end date'),
          h('span', { className: 'u-spacer' }),
          h(Button, { size: 'sm', variant: 'ghost', onClick: function () { op[1](false); } }, 'Cancel'),
          h(Button, { size: 'sm', variant: 'primary', shortcut: 'mod+enter', disabled: !r[1], onClick: function () { st[1](r); op[1](false); if (props.onChange) props.onChange(r); } }, 'Apply'))) : null);
  }

  /* ---------- more structure ---------- */
  function FileDrop(props) {
    var dr = React.useState(false);
    return h('div', { className: 'u-field' },
      props.label ? h('span', { className: 'u-field-label' }, props.label) : null,
      h('label', { className: cx('u-drop', dr[0] && 'is-over'), onDragOver: function (e) { e.preventDefault(); dr[1](true); }, onDragLeave: function () { dr[1](false); }, onDrop: function (e) { e.preventDefault(); dr[1](false); } },
        h('input', { type: 'file', multiple: true, accept: props.accept }),
        h(Icon, { name: 'upload' }),
        h('span', null, h('span', { className: 'u-drop-strong' }, props.title || 'Drop files here'), ' or ', h('span', { className: 'u-drop-link' }, 'browse')),
        props.hint ? h('span', { className: 'u-drop-hint' }, props.hint) : null),
      props.files && props.files.length ? h('ul', { className: 'u-files' }, props.files.map(function (f) {
        return h('li', { key: f.name, className: 'u-file' },
          h('div', { className: 'u-file-row' }, h('span', { className: 'u-file-name' }, f.name), h('span', { className: 'u-file-meta' }, f.size), f.state ? h(Status, { tone: f.tone, quiet: true }, f.state) : null),
          f.progress != null && f.progress < 100 ? h('div', { className: 'u-progress-track' }, h('div', { className: 'u-progress-fill is-live', style: { width: f.progress + '%' } })) : null);
      })) : null);
  }
  function Tooltip(props) {
    var ref = React.useRef(null), timer = React.useRef(0), st = React.useState(false), pos = React.useState(null);
    var LE = React.useLayoutEffect || React.useEffect, side = props.side || 'top';
    var child = props.children;
    if (React.isValidElement(child) && child.type === Button && !child.props._tip) {
      return h(Button, Object.assign({}, child.props, { tooltip: props.label, tooltipSide: side, tooltipOpen: props.open, shortcut: child.props.shortcut || props.shortcut }));
    }
    function place() { if (ref.current) pos[1](ref.current.getBoundingClientRect()); }
    function enter(e) {
      if (e && e.type === 'focus') { var t = e.target; if (!(t.matches && t.matches(':focus-visible'))) return; }
      clearTimeout(timer.current);
      timer.current = setTimeout(function () { place(); st[1](true); }, e && e.type === 'focus' ? 0 : 400);
    }
    function leave() { clearTimeout(timer.current); st[1](false); }
    LE(function () { if (props.open) place(); }, [props.open]);
    React.useEffect(function () {
      if (!st[0]) return;
      function off() { leave(); }
      window.addEventListener('scroll', off, true); window.addEventListener('keydown', off, true);
      return function () { window.removeEventListener('scroll', off, true); window.removeEventListener('keydown', off, true); };
    }, [st[0]]);
    React.useEffect(function () { return function () { clearTimeout(timer.current); }; }, []);
    var pop = null, r = pos[0];
    if ((props.open || st[0]) && r && (props.label || props.shortcut)) {
      var style = side === 'right' ? { left: r.right + 8, top: r.top + r.height / 2 } : side === 'bottom' ? { left: r.left + r.width / 2, top: r.bottom + 8 } : { left: r.left + r.width / 2, top: r.top - 8 };
      pop = h('span', { className: cx('u-tooltip-pop', 'is-' + side), role: 'tooltip', style: style }, props.label ? h('span', null, props.label) : null, props.shortcut ? h(Kbd, { combo: props.shortcut }) : null);
      var RD = window.ReactDOM;
      if (RD && RD.createPortal && !props.inline) pop = RD.createPortal(pop, document.body);
    }
    return h('span', { ref: ref, className: cx('u-tooltip', props.block && 'is-block', props.className), onMouseEnter: enter, onMouseLeave: leave, onFocus: enter, onBlur: leave, onMouseDown: leave },
      child, pop);
  }
  function AccItem(props) {
    var it = props.item, st = React.useState(!!it.open), id = useId();
    return h('div', { className: cx('u-acc-item', st[0] && 'is-open') },
      h('button', { type: 'button', className: 'u-acc-sum', 'aria-expanded': st[0], 'aria-controls': id, onClick: function () { st[1](!st[0]); } },
        h('span', { className: 'u-acc-title' }, it.title), h(Icon, { name: 'chevron-down', className: 'u-acc-chev' })),
      h('div', { id: id, className: 'u-acc-panel', role: 'region', 'aria-hidden': !st[0] }, h('div', { className: 'u-acc-inner' }, h('div', { className: 'u-acc-body' }, it.content))));
  }
  function Accordion(props) {
    return h('div', { className: 'u-accordion' }, props.items.map(function (it, i) { return h(AccItem, { key: i, item: it }); }));
  }
  function Pagination(props) {
    var pages = Math.ceil(props.total / props.size), p = props.page || 1, from = (p - 1) * props.size + 1, to = Math.min(props.total, p * props.size);
    var list = [];
    for (var i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - p) <= 1) list.push(i); else if (list[list.length - 1] !== '…') list.push('…');
    return h('nav', { className: 'u-pager', 'aria-label': 'Pagination' },
      h('span', { className: 'u-pager-info' }, h('span', { className: 'u-num' }, from + '–' + to), ' of ', h('span', { className: 'u-num' }, props.total)),
      h('span', { className: 'u-spacer' }),
      h(Button, { size: 'sm', variant: 'ghost', icon: 'chevron-left', label: 'Previous page', disabled: p <= 1 }),
      list.map(function (x, i) { return x === '…' ? h('span', { key: 'g' + i, className: 'u-pager-gap' }, '…') : h('button', { key: x, type: 'button', className: cx('u-pager-page', x === p && 'is-on'), 'aria-current': x === p ? 'page' : undefined }, x); }),
      h(Button, { size: 'sm', variant: 'ghost', icon: 'chevron', label: 'Next page', disabled: p >= pages }));
  }
  function Steps(props) {
    var total = props.items.length, cur = Math.min(props.current, total);
    return h('ol', { className: cx('u-steps', props.vertical && 'is-vertical') }, props.items.map(function (s, i) {
      var state = i < cur ? 'done' : i === cur ? (props.failed ? 'failed' : 'current') : 'todo';
      var live = state === 'current' || state === 'failed';
      var fill = state === 'done' || state === 'failed' ? 1 : state === 'current' ? (s.progress != null ? Math.max(0, Math.min(1, s.progress)) : props.running ? 0 : 1) : 0;
      var pick = state === 'done' && props.onSelect;
      var label = h('span', { className: 'u-step-label' }, s.label,
        state === 'done' ? h(Icon, { key: 'ok', name: 'check', className: 'u-step-mark' }) : state === 'failed' ? h(Icon, { key: 'x', name: 'x', className: 'u-step-mark' }) : null,
        h('span', { className: 'u-sr' }, state === 'done' ? ' (done)' : state === 'current' ? ' (current)' : state === 'failed' ? ' (failed)' : ''));
      return h('li', { key: i, className: cx('u-step', 'is-' + state, state === 'current' && props.running && 'is-running', state === 'current' && s.progress != null && 'has-progress', pick && 'is-pickable'), 'aria-current': live ? 'step' : undefined },
        h('span', { className: 'u-step-bar', 'aria-hidden': 'true' }, h('span', { className: 'u-step-fill', style: props.vertical ? { transform: 'scaleY(' + fill + ')' } : { transform: 'scaleX(' + fill + ')' } })),
        h('span', { className: 'u-step-text' },
          pick ? h('button', { type: 'button', className: 'u-step-pick', onClick: function () { props.onSelect(i); } }, label) : label,
          s.hint ? h('span', { className: 'u-step-hint' }, s.hint) : null,
          live && s.detail ? h('span', { className: 'u-step-detail' }, s.detail) : null));
    }));
  }

  /* ---------- topology ---------- */
  function routePath(pts, r) {
    var d = 'M' + pts[0][0] + ' ' + pts[0][1];
    for (var i = 1; i < pts.length - 1; i++) {
      var p = pts[i - 1], c = pts[i], n = pts[i + 1];
      var din = [Math.sign(c[0] - p[0]), Math.sign(c[1] - p[1])], dout = [Math.sign(n[0] - c[0]), Math.sign(n[1] - c[1])];
      var rr = Math.min(r, Math.abs(c[0] - p[0]) / 2 || r, Math.abs(c[1] - p[1]) / 2 || r, Math.abs(n[0] - c[0]) / 2 || r, Math.abs(n[1] - c[1]) / 2 || r);
      d += ' L' + (c[0] - din[0] * rr) + ' ' + (c[1] - din[1] * rr) + ' Q' + c[0] + ' ' + c[1] + ' ' + (c[0] + dout[0] * rr) + ' ' + (c[1] + dout[1] * rr);
    }
    var l = pts[pts.length - 1];
    return d + ' L' + l[0] + ' ' + l[1];
  }
  function labelPoint(pts) {
    var best = 0, at = [pts[0][0], pts[0][1]];
    for (var i = 1; i < pts.length; i++) { var a = pts[i - 1], b = pts[i], len = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]); if (len > best) { best = len; at = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[1] === b[1] ? 'h' : 'v']; } }
    return at;
  }
  function portLabel(a, b, text, key) {
    var dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]);
    var p = dx ? { x: a[0] + dx * 5, y: a[1] - 6, anchor: dx > 0 ? 'start' : 'end' } : { x: a[0] + 6, y: a[1] + (dy > 0 ? 14 : -6), anchor: 'start' };
    return h('text', { key: key, x: p.x, y: p.y, textAnchor: p.anchor, className: 'u-port' }, text);
  }
  var DEVICE = {
    cloud: ['M4.6 12.5h6.9a3 3 0 0 0 .5-5.96 4 4 0 0 0-7.7.7A2.65 2.65 0 0 0 4.6 12.5z'],
    firewall: ['M2 3h12v10H2z', 'M2 6.33h12', 'M2 9.67h12', 'M6 3v3.33', 'M10 6.33v3.34', 'M6 9.67V13'],
    'switch': ['M1.5 5h13v6h-13z', 'M4 7.5v1', 'M6.5 7.5v1', 'M9 7.5v1', 'M11.5 7.5v1'],
    server: ['M2.5 2.5h11v5h-11z', 'M2.5 8.5h11v5h-11z', 'M5 5h2', 'M5 11h2', 'M11 5h.5', 'M11 11h.5'],
    nas: ['M3.5 1.5h9v13h-9z', 'M5.5 4.5h5', 'M5.5 7h5', 'M5.5 9.5h5', 'M7.5 12h1'],
    cluster: ['M6.5 1.5h3v3h-3z', 'M1.5 11.5h3v3h-3z', 'M11.5 11.5h3v3h-3z', 'M8 4.5v3', 'M3 11.5v-4h10v4'],
    gpu: ['M4 4h8v8H4z', 'M6.5 6.5h3v3h-3z', 'M6 2v2', 'M10 2v2', 'M6 12v2', 'M10 12v2', 'M2 6h2', 'M2 10h2', 'M12 6h2', 'M12 10h2']
  };
  function Topology(props) {
    var hv = React.useState(null), hot = hv[0];
    var hl = React.useState(null), hotLink = hl[0];
    var links = props.links || [];
    var near = {};
    if (hot) { near[hot] = true; links.forEach(function (l) { if (l.from === hot) near[l.to] = true; if (l.to === hot) near[l.from] = true; }); }
    var kids = React.Children.map(props.children, function (c) {
      if (!React.isValidElement(c)) return c;
      var id = c.props.id || c.props.name;
      return React.cloneElement(c, { _dim: !!hot && !near[id], _side: c.props.y + 60 > (props.height || 400) / 2 ? 'top' : 'bottom', _align: c.props.x + 230 > (props.width || 1000) ? 'end' : 'start', _enter: function () { hv[1](id); }, _leave: function () { hv[1](null); } });
    });
    var tipLink = hotLink != null ? links[hotLink] : null;
    return h('div', { className: cx('u-topo', hot && 'has-focus'), style: { width: props.width, height: props.height } },
      (props.zones || []).map(function (z, i) { return h('div', { key: 'z' + i, className: 'u-zone', style: { left: z.x, top: z.y, width: z.w, height: z.h } }, h('span', { className: 'u-zone-label' }, z.label)); }),
      h('svg', { className: 'u-topo-links', width: props.width, height: props.height },
        links.map(function (l, i) {
          var d = routePath(l.points, 8), lp = l.labelAt || labelPoint(l.points), pts = l.points;
          var touches = hot && (l.from === hot || l.to === hot), on = touches || hotLink === i;
          return h('g', { key: i, className: cx('u-link', 'is-' + (l.state || 'idle'), 'is-' + (l.speed || '1g'), hot && !touches && 'is-dim', on && 'is-hot') },
            h('path', { d: d, className: 'u-link-base' }),
            l.state === 'active' ? h('path', { d: d, className: 'u-link-flow', style: { animationDuration: (l.flow || 1.6) + 's' } }) : null,
            h('path', { d: d, className: 'u-link-hit', onMouseEnter: function () { hl[1](i); }, onMouseLeave: function () { hl[1](null); } }),
            l.label ? h('text', { x: lp[2] === 'v' ? lp[0] + 7 : lp[0], y: lp[2] === 'v' ? lp[1] + 4 : lp[1] - 7, textAnchor: lp[2] === 'v' ? 'start' : 'middle', className: 'u-link-label' }, l.label) : null,
            on && l.ports ? [(hotLink === i || l.from === hot) && l.ports[0] ? portLabel(pts[0], pts[1], l.ports[0], 'a') : null, (hotLink === i || l.to === hot) && l.ports[1] ? portLabel(pts[pts.length - 1], pts[pts.length - 2], l.ports[1], 'b') : null] : null);
        })),
      kids,
      tipLink ? (function () { var lp = tipLink.labelAt || labelPoint(tipLink.points); return h('div', { className: 'u-topo-tip', style: { left: lp[0], top: lp[1] + 14 } },
        h('div', { className: 'u-tip-title' }, (tipLink.from || '') + (tipLink.ports ? ' ' + tipLink.ports[0] : '') + '  →  ' + (tipLink.to || '') + (tipLink.ports ? ' ' + tipLink.ports[1] : '')),
        h('div', { className: 'u-topo-tip-main' }, [tipLink.label, tipLink.state === 'degraded' ? 'degraded' : tipLink.state === 'idle' ? 'idle' : null].filter(Boolean).join(' · ')),
        tipLink.rate ? h('div', { className: 'u-topo-tip-rate' }, tipLink.rate) : null); })() : null,
      props.controls ? h('div', { className: 'u-topo-controls' }, props.controls) : null,
      props.legend !== false ? h('div', { className: 'u-topo-legend' }, (props.legend || [{ label: '10G', speed: '10g' }, { label: '1G', speed: '1g' }, { label: 'Virtual', speed: 'virtual' }, { label: 'Degraded', state: 'degraded' }]).map(function (it) {
        return h('span', { key: it.label, className: 'u-topo-key' }, h('svg', { width: 20, height: 6, 'aria-hidden': true }, h('g', { className: cx('u-link', 'is-' + (it.state || 'active'), 'is-' + (it.speed || '1g')) }, h('path', { d: 'M1 3H19', className: 'u-link-base' }))), it.label);
      })) : null);
  }
  function Node(props) {
    var tone = props.status && props.status.tone, alert = tone === 'warning' || tone === 'danger';
    var idle = props.status && !tone;
    var dev = DEVICE[props.kind] || DEVICE.server;
    return h('button', { type: 'button', className: cx('u-node', props.selected && 'is-selected', alert && 'is-' + tone, idle && 'is-idle', props._dim && 'is-dim'), style: Object.assign({ left: props.x, top: props.y }, props.style), onClick: props.onClick, onMouseEnter: props._enter, onMouseLeave: props._leave, onFocus: props._enter, onBlur: props._leave, 'aria-pressed': !!props.selected, 'aria-label': props.name + (props.status ? ', ' + props.status.label : '') },
      h('span', { className: 'u-node-icon' }, h('svg', { viewBox: '0 0 16 16', 'aria-hidden': true }, dev.map(function (p, k) { return h('path', { key: k, d: p }); })),
        alert ? h('span', { className: 'u-node-badge' }, h('svg', { viewBox: '0 0 16 16' }, STATUS_GLYPH[tone].map(function (p, k) { return h('path', { key: k, d: p }); }))) : null),
      h('span', { className: 'u-node-text' }, h('span', { className: 'u-node-name' }, props.name), props.addr ? h('span', { className: 'u-node-addr' }, props.addr) : null),
      h('span', { className: cx('u-node-card', 'is-' + (props._side || 'bottom'), props._align === 'end' && 'is-end'), 'aria-hidden': true },
        h('span', { className: 'u-node-card-head' }, h('span', null, props.kindLabel || props.kind), props.status ? h(Status, { tone: tone }, props.status.label) : h(Status, { tone: 'success' }, 'Up')),
        (props.meters || []).map(function (m) { return h('span', { key: m.label, className: 'u-node-meter' }, h('span', { className: 'u-node-meter-label' }, m.label), h('span', { className: 'u-node-meter-track' }, h('span', { className: cx('u-node-meter-fill', m.value >= 90 ? 'is-danger' : m.value >= 75 ? 'is-warning' : ''), style: { width: m.value + '%' } })), h('span', { className: 'u-node-meter-value' }, m.value + ' %')); }),
        props.facts ? h('span', { className: 'u-node-card-foot' }, props.facts) : null));
  }


  /* ---------- timeline ---------- */
  function Timeline(props) {
    return h('ol', { className: cx('u-timeline', props.dense && 'is-dense') }, props.items.map(function (it, i) {
      return h('li', { key: i, className: cx('u-tl-item', it.tone && 'is-' + it.tone, it.live && 'is-live') },
        h('span', { className: 'u-tl-time' }, it.time),
        h('span', { className: 'u-tl-rail', 'aria-hidden': 'true' }, h('span', { className: 'u-tl-mark' }, h('svg', { viewBox: '0 0 16 16' }, (STATUS_GLYPH[it.glyph || it.tone || 'none']).map(function (p, k) { return h('path', { key: k, d: p }); })))),
        h('span', { className: 'u-tl-body' },
          h('span', { className: 'u-tl-title' }, it.title),
          (function () { var line = [it.detail, it.meta, it.actor].filter(Boolean).join(' · '); return line ? h('span', { className: 'u-tl-detail' }, line) : null; })()));
    }));
  }

  /* ---------- ascii backdrop ---------- */
  function asciiNoise(seed) {
    function hash(x, y) { var s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); }
    function smooth(t) { return t * t * (3 - 2 * t); }
    function value(x, y) {
      var xi = Math.floor(x), yi = Math.floor(y), xf = smooth(x - xi), yf = smooth(y - yi);
      var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
      return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
    }
    return function (x, y) { return value(x, y) * .72 + value(x * 2.03 + 9.1, y * 2.03 + 3.7) * .24 + value(x * 4.1 + 17, y * 4.1 + 11) * .04; };
  }
  /* contour lines of a smooth noise field, one character cell thick; the glyph follows the line's direction.
     other patterns: grain (sparse specks), dither (ordered-dither tone ramp), flow (strokes along a vector field), waves (stacked swells) */
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  var RAMP = ' .:-=+*#';
  function dirGlyph(dx, dy) {
    var th = Math.atan2(-dy, dx); if (th < 0) th += Math.PI; th = th * 180 / Math.PI;
    return th < 22.5 || th >= 157.5 ? '-' : th < 67.5 ? '/' : th < 112.5 ? '|' : '\\';
  }
  function asciiFrame(cols, rows, o) {
    var n = asciiNoise(o.seed || 7), s = o.scale || .028, levels = o.levels || 12, t = o.t || 0, CW = 7.2, CH = 14;
    var pat = o.pattern || 'contours', dense = !!o.dense;
    var band = new Float32Array((cols + 2) * (rows + 2)), W = cols + 2;
    for (var y = -1; y <= rows; y++) for (var x = -1; x <= cols; x++) band[(y + 1) * W + x + 1] = n(x * CW / 10 * s + t, y * CH / 10 * s + t * .4) * levels;
    var out = [];
    for (y = 0; y < rows; y++) {
      var line = '';
      for (x = 0; x < cols; x++) {
        var c = (y + 1) * W + x + 1, b = band[c], v = b / levels;
        if (pat === 'grain') {
          var r = n(x * 1.7 + 40 + t * 3, y * 2.9 + 40), g = v;
          line += g > (dense ? .4 : .5) && r > .58 ? (r > .74 ? '+' : ':') : g > (dense ? .3 : .38) && r > .66 ? '.' : ' ';
          continue;
        }
        if (pat === 'dither') {
          /* a tone that rises towards one side, broken up by the noise field, quantised with a 4x4 Bayer matrix */
          var u = o.from === 'left' ? 1 - x / cols : o.from === 'top' ? 1 - y / rows : o.from === 'bottom' ? y / rows : x / cols;
          var tone = Math.max(0, Math.min(1, u * 1.15 - .25 + (v - .5) * .9)) * (dense ? 1 : .62);
          var lv = tone * (RAMP.length - 1), base = Math.floor(lv), th = BAYER[(y % 4) * 4 + (x % 4)] / 16;
          line += RAMP.charAt(Math.min(RAMP.length - 1, base + (lv - base > th ? 1 : 0)));
          continue;
        }
        if (pat === 'flow') {
          var ang = v * Math.PI * 4, keep = n(x * .35 + 70, y * .9 + 70 + t * 2);
          line += keep > (dense ? .45 : .58) ? dirGlyph(Math.cos(ang) * CH, Math.sin(ang) * CW) : ' ';
          continue;
        }
        if (pat === 'waves') {
          /* stacked swells: each line k is a curve y = k * period + amplitude * noise(x); steep parts are joined with | */
          var per = dense ? 3 : 4, amp = 7, ch = ' ';
          var k0 = Math.floor((y - amp) / per), k1 = Math.ceil((y + amp) / per);
          for (var kk = k0; kk <= k1 && ch === ' '; kk++) {
            var cy = function (xx) { return kk * per + (n(xx * .045 + t * 2, kk * .73 + 5) - .5) * amp * 2; };
            var a0 = cy(x), a1 = cy(x + 1), sl = (cy(x + 1) - cy(x - 1)) / 2;
            if (Math.abs(y - a0) < .5) ch = Math.abs(sl) < .22 ? '-' : Math.abs(sl) > 1.4 ? '|' : sl > 0 ? '\\' : '/';
            else if ((y - a0) * (y - a1) < 0 && Math.abs(a1 - a0) > 1) ch = '|';
          }
          line += ch;
          continue;
        }
        var gx = (band[c + 1] - band[c - 1]) / 2, gy = (band[c + W] - band[c - W]) / 2, gm = Math.sqrt(gx * gx + gy * gy) || 1e-6;
        var f = b - Math.floor(b), dist = Math.min(f, 1 - f) / gm;
        if (dist > (dense ? .9 : .5)) { line += dense && v > .55 && BAYER[(y % 4) * 4 + (x % 4)] / 16 < (v - .55) * 1.4 ? '.' : ' '; continue; }
        line += dirGlyph(-gy / CH, gx / CW);
      }
      out.push(line);
    }
    return out.join('\n');
  }
  function AsciiField(props) {
    var ref = React.useRef(null), pre = React.useRef(null), lens = React.useRef(null);
    React.useEffect(function () {
      var el = ref.current, host = el.parentElement, raf = 0, last = 0, t = 0, dims = [0, 0];
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var still = !props.animate || reduce;
      var useLens = props.lens && !(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      function opts(dense) { return { pattern: props.pattern, seed: props.seed, scale: props.scale, levels: props.levels, from: props.from, t: t, dense: dense }; }
      function draw() {
        if (pre.current) pre.current.textContent = asciiFrame(dims[0], dims[1], opts(false));
        if (useLens && lens.current) lens.current.textContent = asciiFrame(dims[0], dims[1], opts(true));
      }
      function size() { var r = el.getBoundingClientRect(); dims = [Math.ceil(r.width / 7.2) + 1, Math.ceil(r.height / 14) + 1]; draw(); }
      function tick(ts) { raf = requestAnimationFrame(tick); if (document.hidden || ts - last < 120) return; last = ts; t += .012 * (props.speed || 1); draw(); }
      function move(e) { var r = el.getBoundingClientRect(); el.style.setProperty('--mx', (e.clientX - r.left) + 'px'); el.style.setProperty('--my', (e.clientY - r.top) + 'px'); el.classList.add('is-lit'); }
      function leave() { el.classList.remove('is-lit'); }
      var ro = new ResizeObserver(size); ro.observe(el); size();
      if (!still) raf = requestAnimationFrame(tick);
      if (useLens && host) { host.addEventListener('pointermove', move); host.addEventListener('pointerleave', leave); }
      return function () { ro.disconnect(); cancelAnimationFrame(raf); if (host) { host.removeEventListener('pointermove', move); host.removeEventListener('pointerleave', leave); } };
    }, [props.pattern, props.seed, props.scale, props.animate, props.lens, props.from]);
    return h('div', { ref: ref, className: cx('u-asciifield', props.fade && 'is-fade-' + props.fade, props.className), style: Object.assign(props.opacity != null ? { '--af-o': props.opacity } : {}, props.style), 'aria-hidden': 'true' },
      h('pre', { ref: pre, className: 'u-af-base' }), props.lens ? h('pre', { ref: lens, className: 'u-af-lens' }) : null);
  }

  /* ---------- loading ---------- */
  var SKEL_W = ['100%', '92%', '76%', '88%', '64%'];
  function Skeleton(props) {
    var shape = props.shape || 'text';
    if (shape === 'text') {
      var n = props.lines || 1;
      return h('span', { className: cx('u-skel-lines', props.className), 'aria-hidden': true }, Array.apply(null, Array(n)).map(function (_, i) {
        return h('span', { key: i, className: 'u-skel is-text', style: { width: props.width || (n === 1 ? '100%' : i === n - 1 ? '58%' : SKEL_W[i % SKEL_W.length]) } });
      }));
    }
    return h('span', { className: cx('u-skel', 'is-' + shape, props.className), 'aria-hidden': true, style: { width: props.width, height: props.height } });
  }
  function LoadingBar(props) {
    var det = props.value != null;
    return h('div', { className: cx('u-loadbar', det ? 'is-det' : 'is-indet', props.className), role: 'progressbar', 'aria-label': props.label || 'Loading', 'aria-valuemin': det ? 0 : undefined, 'aria-valuemax': det ? 100 : undefined, 'aria-valuenow': det ? props.value : undefined },
      h('span', { className: 'u-loadbar-fill', style: det ? { width: Math.max(0, Math.min(100, props.value)) + '%' } : null }));
  }
  function ChartSkeleton(props) {
    return h('div', { className: 'u-chart-skel', style: { height: props.height || 200 }, 'aria-busy': true, 'aria-label': (props.label || 'Chart') + ' loading' },
      [0, 1, 2, 3].map(function (i) { return h('span', { key: i, className: 'u-chart-skel-row' }, h(Skeleton, { shape: 'block', width: 28, height: 10 }), h('i', null)); }),
      h(Skeleton, { shape: 'block', className: 'u-chart-skel-plot' }));
  }

  /* ---------- switch ---------- */
  function Switch(props) {
    var id = useId(props.id);
    var st = React.useState(!!props.defaultChecked);
    var on = props.checked != null ? props.checked : st[0];
    function flip() { if (props.disabled) return; st[1](!on); if (props.onChange) props.onChange(!on); }
    return h('div', { className: cx('u-switch-row', props.disabled && 'is-disabled') },
      h('span', { className: 'u-check-text' },
        h('label', { className: 'u-check-label', htmlFor: id }, props.label),
        props.description ? h('span', { className: 'u-check-desc' }, props.description) : null),
      h('button', { id: id, type: 'button', role: 'switch', 'aria-checked': on, disabled: props.disabled, className: cx('u-switch', on && 'is-on'), onClick: flip },
        h('span', { className: 'u-switch-thumb' })));
  }

  /* ---------- copy ---------- */
  function CopyValue(props) {
    var st = React.useState(false), done = st[0], t = React.useRef(0);
    function copy() {
      var v = String(props.copy != null ? props.copy : props.value);
      var p = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(v) : Promise.reject();
      p.catch(function () { var ta = document.createElement('textarea'); ta.value = v; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.remove(); });
      st[1](true); clearTimeout(t.current); t.current = setTimeout(function () { st[1](false); }, 1400);
    }
    React.useEffect(function () { return function () { clearTimeout(t.current); }; }, []);
    return h('span', { className: cx('u-copy', props.mono !== false && 'is-mono', done && 'is-done') },
      h('span', { className: 'u-copy-value' }, props.value),
      h(Button, { size: 'sm', variant: 'ghost', icon: done ? 'check' : 'copy', label: done ? 'Copied' : 'Copy ' + (props.label || 'value'), tooltip: done ? 'Copied' : 'Copy', onClick: copy }));
  }

  /* ---------- error ---------- */
  function ErrorState(props) {
    var op = React.useState(false);
    return h('div', { className: cx('u-empty', 'u-error-state', props.backdrop && 'has-backdrop'), role: 'alert' },
      props.backdrop ? h(AsciiField, { pattern: props.backdrop === true ? 'grain' : props.backdrop, fade: 'left', seed: 11 }) : null,
      h('p', { className: 'u-empty-text' }, h(Status, { tone: 'danger' }, props.title), props.description ? h('span', { className: 'u-error-desc' }, props.description) : null),
      props.code ? h('p', { className: 'u-error-code' }, props.code) : null,
      h('div', { className: 'u-empty-action' },
        props.onRetry ? h(Button, { size: 'sm', icon: 'refresh', onClick: props.onRetry }, props.retryLabel || 'Try again') : null,
        props.details ? h(Button, { size: 'sm', variant: 'ghost', iconRight: 'chevron-down', 'aria-expanded': op[0], className: op[0] ? 'is-open' : '', onClick: function () { op[1](!op[0]); } }, op[0] ? 'Hide details' : 'Details') : null,
        props.action || null),
      props.details && op[0] ? h('pre', { className: 'u-error-details' }, props.details) : null);
  }

  /* ---------- confirm ---------- */
  function ConfirmDialog(props) {
    var st = React.useState(''), ok = !props.confirmText || st[0] === props.confirmText;
    var inputId = useId();
    function submit(e) { if (e) e.preventDefault(); if (ok && props.onConfirm) props.onConfirm(); }
    return h(Dialog, { open: props.open, inline: props.inline, onClose: props.onClose, title: props.title, description: props.description,
      footer: [h(Button, { key: 'c', variant: 'ghost', onClick: props.onClose }, 'Cancel'), h(Button, { key: 'd', variant: props.tone === 'neutral' ? 'primary' : 'danger', disabled: !ok, shortcut: ok ? 'mod+enter' : null, onClick: submit }, props.confirmLabel || 'Delete')] },
      props.confirmText ? h('form', { onSubmit: submit },
        h(Input, { id: inputId, label: h('span', null, 'Type ', h('code', null, props.confirmText), ' to confirm'), mono: true, autoFocus: true, autoComplete: 'off', spellCheck: false, value: st[0], onChange: function (e) { st[1](e.target.value); } })) : null,
      props.children || null);
  }

  /* ---------- logs ---------- */
  var LEVEL = { debug: 'DBG', info: 'INF', warn: 'WRN', error: 'ERR' };
  function LogView(props) {
    var q = React.useState(''), lv = React.useState(props.defaultLevel || 'all'), fo = React.useState(props.follow !== false), wr = React.useState(!!props.wrap);
    var body = React.useRef(null), stick = React.useRef(true);
    var lines = props.lines.filter(function (l) {
      if (lv[0] === 'warn' && l.level !== 'warn' && l.level !== 'error') return false;
      if (lv[0] === 'error' && l.level !== 'error') return false;
      return !q[0] || (l.msg + ' ' + (l.source || '')).toLowerCase().indexOf(q[0].toLowerCase()) >= 0;
    });
    React.useLayoutEffect(function () { var el = body.current; if (el && fo[0] && stick.current) el.scrollTop = el.scrollHeight; }, [lines.length, fo[0]]);
    function onScroll() { var el = body.current; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24; }
    function mark(text) {
      if (!q[0]) return text;
      var i = text.toLowerCase().indexOf(q[0].toLowerCase()); if (i < 0) return text;
      return [text.slice(0, i), h('mark', { key: 'm' }, text.slice(i, i + q[0].length)), text.slice(i + q[0].length)];
    }
    return h('div', { className: cx('u-logs', wr[0] && 'is-wrap') },
      h('div', { className: 'u-logs-bar' },
        h('div', { className: 'u-logs-filter' }, h(Input, { icon: 'search', placeholder: 'Filter logs', value: q[0], onChange: function (e) { q[1](e.target.value); }, hotkey: props.hotkey })),
        h(Segmented, { value: lv[0], onChange: lv[1], items: [{ value: 'all', label: 'All' }, { value: 'warn', label: 'Warnings' }, { value: 'error', label: 'Errors' }] }),
        h('span', { className: 'u-spacer' }),
        h('span', { className: 'u-logs-count' }, lines.length + ' of ' + props.lines.length),
        h(Switch, { label: 'Wrap', checked: wr[0], onChange: wr[1] }),
        h(Switch, { label: 'Follow', checked: fo[0], onChange: function (v) { fo[1](v); stick.current = true; } })),
      h('div', { className: 'u-logs-body', ref: body, onScroll: onScroll, style: { height: props.height || 320 }, role: 'log', 'aria-live': fo[0] ? 'polite' : 'off' },
        lines.length ? lines.map(function (l, i) {
          return h('div', { key: l.id || i, className: 'u-log is-' + (l.level || 'info') },
            h('span', { className: 'u-log-time' }, l.time),
            h('span', { className: 'u-log-level' }, LEVEL[l.level || 'info']),
            l.source ? h('span', { className: 'u-log-src' }, l.source) : null,
            h('span', { className: 'u-log-msg' }, mark(l.msg)));
        }) : h('div', { className: 'u-logs-empty' }, 'No lines match “' + q[0] + '”.')));
  }

  /* ---------- keyboard help ---------- */
  function ShortcutHelp(props) {
    var op = React.useState(!!props.defaultOpen), list = React.useState([]);
    function open() {
      var seen = {}, groups = {};
      HOTKEYS.slice().reverse().forEach(function (hk) { if (!hk.label || seen[hk.combo] || hk.disabled()) return; seen[hk.combo] = true; (groups[hk.group || 'Other'] = groups[hk.group || 'Other'] || []).push(hk); });
      list[1](['General', 'Navigation', 'Actions', 'Menu', 'Other'].filter(function (g) { return groups[g]; }).map(function (g) { return { title: g, items: groups[g].reverse() }; }));
      op[1](true);
    }
    useHotkey(props.hotkey || '?', function () { if (op[0]) op[1](false); else open(); }, { label: 'Keyboard shortcuts', group: 'General' });
    React.useEffect(function () { if (props.defaultOpen) setTimeout(open, 0); }, []);
    return h(Dialog, { open: op[0], inline: props.inline, onClose: function () { op[1](false); }, title: 'Keyboard shortcuts' },
      h('div', { className: 'u-keys' }, list[0].map(function (g) {
        return h('section', { key: g.title, className: 'u-keys-group' }, h('h3', null, g.title),
          g.items.map(function (hk) { return h('div', { key: hk.combo, className: 'u-keys-row' }, h('span', null, hk.label), h(Kbd, { combo: hk.combo })); }));
      })));
  }

  window.Kronos = Object.assign(window.Kronos || {}, {
    Icon: Icon, Button: Button, Input: Input, Select: Select, Checkbox: Checkbox, Menu: Menu, Dropdown: Dropdown, CommandMenu: CommandMenu,
    Status: Status, Count: Count, Kbd: Kbd, Method: Method, Num: Num, Progress: Progress,
    Tabs: Tabs, Breadcrumbs: Breadcrumbs, Meta: Meta, PageHeader: PageHeader,
    Sidebar: Sidebar, NavGroup: NavGroup, NavItem: NavItem, WorkspaceSwitcher: WorkspaceSwitcher, UserRow: UserRow, StatusLine: StatusLine,
    Tree: Tree, TreeRow: TreeRow, Table: Table, KeyValue: KeyValue, Section: Section, Inspector: Inspector, Card: Card,
    Callout: Callout, CodeBlock: CodeBlock, Dialog: Dialog, Toast: Toast, EmptyState: EmptyState,
    IconRail: IconRail, Segmented: Segmented, Delta: Delta, Sparkline: Sparkline, Kpi: Kpi, KpiStrip: KpiStrip, AreaChart: AreaChart, TimeSeries: AreaChart, BarChart: BarChart, BarList: BarList, Donut: Donut, UptimeBar: UptimeBar, Panel: Panel, ThemePicker: ThemePicker, THEMES: THEMES,
    Textarea: Textarea, RadioGroup: RadioGroup, Slider: Slider, Ticker: Ticker, NumberInput: NumberInput, MultiSelect: MultiSelect, Calendar: Calendar, DatePicker: DatePicker, TimePicker: TimePicker, DateRangePicker: DateRangePicker,
    FileDrop: FileDrop, Tooltip: Tooltip, Accordion: Accordion, Pagination: Pagination, Steps: Steps, Topology: Topology, Node: Node, Timeline: Timeline,
    AsciiField: AsciiField, MetricList: MetricList, Skeleton: Skeleton, LoadingBar: LoadingBar, ChartSkeleton: ChartSkeleton, Switch: Switch, CopyValue: CopyValue, ErrorState: ErrorState, ConfirmDialog: ConfirmDialog, LogView: LogView, ShortcutHelp: ShortcutHelp,
    useHotkey: useHotkey, useHotkeys: useHotkeys, isMac: IS_MAC
  });
})();
