import type { Snippet } from 'svelte';

export type Tone = 'success' | 'warning' | 'danger' | 'info';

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
  | 'filter';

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
  onClick?: () => void;
}

export interface NavGroupDef {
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
}

export interface BarListItem {
  label: string;
  value: number;
  display?: string;
  main?: boolean;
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
  color?: string;
}

export interface BarDatum {
  label?: string;
  tip?: string;
  value: number;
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
  | 'gpu';

export interface TopoZone {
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
}

