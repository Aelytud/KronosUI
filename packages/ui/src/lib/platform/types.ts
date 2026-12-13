import type { Snippet } from 'svelte';

export type Tone = 'success' | 'warning' | 'danger' | 'info';

export type SemanticColor =
  | Tone
  | 'emerald'
  | 'sky'
  | 'violet'
  | 'amber'
  | 'rose'
  | 'teal'
  | 'orange'
  | 'indigo';

export type IconName =
  | 'search'
  | 'plus'
  | 'chevron'
  | 'chevron-down'
  | 'chevrons-up-down'
  | 'copy'
  | 'check'
  | 'x'
  | 'more'
  | 'terminal'
  | 'external'
  | 'refresh'
  | 'trash'
  | 'power'
  | 'filter'
  | 'arrow-up'
  | 'arrow-down'
  | 'arrow-right'
  | 'undo'
  /* Phosphor family, added with the icon pass. */
  | 'globe'
  | 'bell'
  | 'file-text'
  | 'logs'
  | 'lock'
  | 'unlock'
  | 'cloud'
  | 'cpu'
  | 'hard-drive'
  | 'git-branch'
  | 'external-link'
  | 'arrow-up-right'
  | 'arrow-left'
  | 'chevron-up'
  | 'chevron-left'
  | 'chevron-right'
  | 'more-horizontal'
  | 'more-vertical'
  | 'minus'
  | 'sidebar'
  | 'panel-left'
  | 'info'
  | 'alert-triangle'
  | 'alert-circle'
  | 'check-circle'
  | 'x-circle'
  | 'help'
  | 'user'
  | 'users'
  | 'wifi'
  | 'router'
  | 'plug'
  | 'key'
  | 'eye'
  | 'eye-off'
  | 'download'
  | 'upload'
  | 'link'
  | 'pencil'
  | 'clock'
  | 'calendar'
  | 'play'
  | 'pause'
  | 'stop'
  | 'zap'
  | 'code'
  | 'sun'
  | 'moon'
  | 'monitor'
  | 'log-out'
  | 'command'
  | 'hash'
  | 'tag'
  | 'broadcast'
  | 'gauge'
  | 'thermometer'
  | 'grid'
  | 'list'
  | 'map-pin'
  | 'mail'
  | 'sort'
  | 'sliders'
  | 'spinner'
  | 'layers'
  | 'share'
  | 'shield-check'
  | 'chart-line'
  | 'container'
  | 'switch'
  | 'save'
  | 'bookmark'
  | 'star'
  | 'lightbulb'
  | 'fan'
  | 'droplet'
  | 'door'
  | 'speaker'
  | 'file'
  | 'snowflake'
  | 'flame'
  | 'archive'
  | 'image'
  | 'camera'
  | 'battery'
  | 'window'
  | 'sofa'
  | 'bed'
  | 'cooking-pot'
  | 'folder-open'
  | 'skip-forward'
  | 'music'
  | 'gamepad'
  | 'blinds'
  | 'flag'
  | 'question';

export type RailIconName =
  | IconName
  | 'home'
  | 'server'
  | 'box'
  | 'network'
  | 'database'
  | 'activity'
  | 'chart'
  | 'shield'
  | 'settings'
  | 'folder'
  | 'book';

export interface AelytudPrincipal {
  uid: string;
  username: string;
  /** Shown instead of the username where a person is named. */
  displayName?: string;
  email?: string;
  groups: string[];
  isAdmin: boolean;
}

export interface AelytudAppInfo {
  id: string;
  name: string;
  version?: string;
}

export interface AelytudMeResponse {
  principal: AelytudPrincipal;
  authMode: 'trusted-proxy' | 'oidc' | 'dev';
  preferences?: {
    theme?: string;
  };
  app?: AelytudAppInfo;
}

export interface AelytudAppEntry {
  id: string;
  name: string;
  href: string;
  icon: RailIconName;
  description?: string;
  alert?: boolean;
  external?: boolean;
}

export interface StatusLineSegment {
  text: string;
  tone?: Tone;
  /** A small dot that breathes: a live connection. */
  pulse?: boolean;
  active?: boolean;
  href?: string;
}

export interface NavItemDef {
  id?: string;
  label: string;
  href?: string;
  active?: boolean;
  count?: number;
  shortcut?: string;
  /** A small dashed pill after the label: "New", "Beta". */
  badge?: string;
  onClick?: () => void;
  /** Leading 16px icon. Shown on top-level items; nested children are text only (Cloudflare style). */
  icon?: RailIconName;
  /** A second, smaller line under the label: where the page lives ("Observability"). */
  sub?: string;
  /** Nested pages: the item becomes a collapsible group with a chevron and a guide line. */
  children?: NavItemDef[];
  /** Initial open state of a group with children. Default: open when a child is active. */
  open?: boolean;
}

export interface NavGroupDef {
  id?: string;
  /** Section label above the items ("Build", "Protect & connect"). */
  title?: string;
  items: NavItemDef[];
}

export interface CommandItem {
  id?: string;
  label: string;
  hint?: string;
  shortcut?: string;
  onRun?: () => void;
}

export interface CommandGroup {
  title: string;
  items: CommandItem[];
}

export interface MenuItem {
  id?: string;
  label?: string;
  hint?: string;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  checked?: boolean;
  active?: boolean;
  separator?: boolean;
  heading?: string;
  onSelect?: () => void;
}

export interface MetaItem {
  value?: string | number;
  label?: string;
  tone?: Tone;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface TabItem {
  value: string;
  label: string;
  count?: number;
}

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
}

export interface RadioOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface TableColumn<R> {
  key: string;
  label: string;
  width?: number | string;
  mono?: boolean;
  muted?: boolean;
  num?: boolean;
  sortable?: boolean;
  sortValue?: (row: R) => number | string;
  text?: (row: R) => string | number;
  render?: Snippet<[R]>;
  /** The value changes while the page is open: the cell flashes when it does. */
  live?: boolean;
  /** Long text: the column takes the spare width and cuts the text with an ellipsis. */
  truncate?: boolean;
  /** Nice to have: hidden when the table is narrower than 980px (e.g. with the Inspector open). */
  optional?: boolean;
}

export interface KeyValueItem {
  label: string;
  value: string | number;
  mono?: boolean;
  copy?: string | boolean;
}

export interface StepItem {
  label: string;
  hint?: string;
  detail?: string;
  progress?: number;
}

export interface TimelineItem {
  time: string;
  title: string;
  actor?: string;
  detail?: string;
  meta?: string;
  tone?: Tone;
  live?: boolean;
}

export interface LogLine {
  id?: string | number;
  time: string;
  level?: 'debug' | 'info' | 'warn' | 'error';
  source?: string;
  msg: string;
}

export interface KpiItem {
  label: string;
  value: string | number;
  unit?: string;
  icon?: IconName | RailIconName;
  color?: SemanticColor;
  delta?: number;
  goodWhen?: 'up' | 'down';
  period?: string;
  deltaUnit?: string;
  digits?: number;
  trend?: number[];
  trendKind?: 'line' | 'bars';
  trendMin?: number;
  trendTarget?: number;
  trendTone?: Tone;
  note?: string;
  /** Makes the stat cell a link. */
  href?: string;
}

export interface BarListItem {
  label: string;
  value: number;
  display?: string;
  main?: boolean;
  color?: SemanticColor;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone?: Tone;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

export interface ChartThreshold {
  value: number;
  tone: 'warning' | 'danger';
  label?: string;
}

export interface ChartAnnotation {
  at: number;
  label?: string;
}

export interface AreaSeries {
  name: string;
  data: number[];
  muted?: boolean;
  /** SemanticColor token name (e.g. 'sky', 'violet', 'emerald') or CSS color. */
  color?: SemanticColor | (string & {});
}

export interface BarDatum {
  label?: string;
  tip?: string;
  /** Bar height; with `stack` on BarChart, the sum of `parts`. */
  value: number;
  /** One value per BarChart `stack` entry, bottom to top. */
  parts?: number[];
}

/** One layer of a stacked BarChart, e.g. a log level. */
export interface BarStack {
  name: string;
  /** A semantic token (`success`, `info`, `warning`, `danger`, `emerald`, `sky`, ...), `muted`, or any CSS colour. */
  tone?: SemanticColor | 'muted';
  color?: string;
}

export type UptimeDayState = 'up' | 'degraded' | 'down' | 'none';

export interface UptimeDayDetail {
  state: UptimeDayState;
  duration?: string;
  uptime?: string;
  note?: string;
}

export type UptimeDay = UptimeDayState | UptimeDayDetail;

export interface MetricItem {
  label: string;
  description?: string;
  value: string;
  /** The number behind `value`: when given, the value counts to each new reading. */
  number?: number;
  /** Formats `number` while it counts; defaults to rounding. */
  format?: (n: number) => string;
  unit?: string;
  trend?: number[];
  trendKind?: 'line' | 'bars';
  trendMin?: number;
  trendTarget?: number;
  trendTone?: Tone;
  delta?: number;
  goodWhen?: 'up' | 'down';
  period?: string;
  deltaUnit?: string;
  digits?: number;
  note?: string;
  status?: { tone: Tone };
}

export interface AccordionItem {
  id?: string;
  title: string;
  meta?: string;
  open?: boolean;
  content?: string;
  render?: Snippet;
}

export interface FileDropItem {
  name: string;
  size?: string;
  state?: string;
  tone?: Tone;
  progress?: number;
}

export type TopoNodeKind =
  | 'cloud'
  | 'firewall'
  | 'switch'
  | 'server'
  | 'nas'
  | 'cluster'
  | 'gpu'
  | 'ap'
  | 'clients';

export interface TopoZone {
  /** Matches a link target (`grp:<parent>`), so the frame lights with hover paths. */
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

export interface TopoLink {
  from: string;
  to: string;
  points: [number, number][];
  speed?: '10g' | '1g' | 'virtual';
  state?: 'active' | 'idle' | 'degraded';
  label?: string;
  labelAt?: [number, number];
  ports?: [string, string];
  rate?: string;
  flow?: number;
  /** Not drawn; still part of the graph for hover paths (e.g. a leaf inside a group frame). */
  ghost?: boolean;
}

