import type * as React from 'react';
export type IconName = 'search' | 'plus' | 'chevron' | 'chevron-down' | 'chevrons-up-down' | 'copy' | 'check' | 'x' | 'more' | 'terminal' | 'external' | 'refresh' | 'trash' | 'power' | 'filter';
export type Tone = 'success' | 'warning' | 'danger' | 'info';
export declare function Icon(props: { name: IconName; className?: string }): React.ReactElement;

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md'; icon?: IconName; iconRight?: IconName; label?: string; shortcut?: string; /** Tooltip text; defaults to label for icon-only buttons. The shortcut is always added. false = no tooltip. */ tooltip?: string | false; loading?: boolean; block?: boolean }
export declare function Button(props: ButtonProps): React.ReactElement;
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> { hotkey?: string; label?: string; hint?: string; error?: string; optional?: boolean; mono?: boolean; icon?: IconName; suffix?: React.ReactNode }
export declare function Input(props: InputProps): React.ReactElement;
export interface SelectProps { options: { value: string; label: string }[]; value?: string; defaultValue?: string; onChange?: (value: string) => void; label?: string; hint?: string; error?: string; placeholder?: string; mono?: boolean; disabled?: boolean; defaultOpen?: boolean }
export declare function Select(props: SelectProps): React.ReactElement;
export interface CheckboxProps { label: string; description?: string; checked?: boolean; defaultChecked?: boolean; onChange?: (checked: boolean) => void; disabled?: boolean }
export declare function Checkbox(props: CheckboxProps): React.ReactElement;

export interface MenuItem { label?: string; hint?: string; shortcut?: string; danger?: boolean; disabled?: boolean; checked?: boolean; active?: boolean; separator?: boolean; heading?: string; onSelect?: () => void }
export declare function Menu(props: { items: MenuItem[]; onSelect?: (item: MenuItem) => void; style?: React.CSSProperties }): React.ReactElement;
export declare function Dropdown(props: { items: MenuItem[]; trigger: (open: boolean, toggle: () => void) => React.ReactNode; align?: 'start' | 'end'; defaultOpen?: boolean; /** Attached to the trigger by default; false only for context menus. */ attached?: boolean; onSelect?: (item: MenuItem) => void }): React.ReactElement;
export interface CommandItem { label: string; hint?: string; shortcut?: string; onRun?: () => void }
export declare function CommandMenu(props: { groups: { title: string; items: CommandItem[] }[]; placeholder?: string; autoFocus?: boolean; overlay?: boolean; hotkey?: string; onRun?: (item: CommandItem) => void }): React.ReactElement | null;

export declare function Status(props: { tone?: Tone; mono?: boolean; className?: string; children?: React.ReactNode }): React.ReactElement;
export declare function Num(props: { value: React.ReactNode; unit?: string }): React.ReactElement;
export declare function Count(props: { children?: React.ReactNode }): React.ReactElement;
export declare function Kbd(props: { combo?: string; className?: string; title?: string; children?: React.ReactNode }): React.ReactElement;
export declare function useHotkey(combo: string | null | undefined, handler: (e: KeyboardEvent) => void, opts?: { inInput?: boolean; when?: () => boolean }): void;
export declare function useHotkeys(pairs: ([string, (e: KeyboardEvent) => void, { inInput?: boolean; when?: () => boolean }?] | null)[]): void;
export declare const isMac: boolean;
export declare function Method(props: { children: string }): React.ReactElement;
export declare function Progress(props: { value: number; max?: number; label: string; meta?: string }): React.ReactElement;

export interface TabsProps { items: { value: string; label: string; count?: number }[]; value?: string; defaultValue?: string; onChange?: (value: string) => void }
export declare function Tabs(props: TabsProps): React.ReactElement;
export declare function Breadcrumbs(props: { items: { label: string; href?: string }[] }): React.ReactElement;
export interface MetaItem { value?: React.ReactNode; label?: string; tone?: Tone }
export declare function Meta(props: { items: MetaItem[] }): React.ReactElement;
export interface PageHeaderProps { title: string; breadcrumbs?: { label: string; href?: string }[]; meta?: MetaItem[]; description?: string; actions?: React.ReactNode; tabs?: TabsProps }
export declare function PageHeader(props: PageHeaderProps): React.ReactElement;

export declare function Sidebar(props: { header?: React.ReactNode; footer?: React.ReactNode; label?: string; className?: string; children?: React.ReactNode }): React.ReactElement;
export declare function NavGroup(props: { title?: string; children?: React.ReactNode }): React.ReactElement;
export declare function NavItem(props: { href?: string; active?: boolean; count?: number; shortcut?: string; onClick?: () => void; children?: React.ReactNode }): React.ReactElement;
export declare function WorkspaceSwitcher(props: { name: string; sub?: string; onClick?: () => void }): React.ReactElement;
export declare function UserRow(props: { name: string; email?: string; onClick?: () => void }): React.ReactElement;
export interface StatusLineSegment { text: string; tone?: Tone; active?: boolean }
export declare function StatusLine(props: { session?: string; left?: StatusLineSegment[]; right?: StatusLineSegment[] }): React.ReactElement;

export declare function Tree(props: { className?: string; children?: React.ReactNode }): React.ReactElement;
export declare function TreeRow(props: { depth?: number; lastChild?: boolean; method?: string; meta?: React.ReactNode; active?: boolean; muted?: boolean; onClick?: () => void; children?: React.ReactNode }): React.ReactElement;
export interface TableColumn<R> { key: string; label: string; width?: number | string; mono?: boolean; muted?: boolean; num?: boolean; sortable?: boolean; sortValue?: (row: R) => number | string; render?: (row: R) => React.ReactNode }
export declare function Table<R>(props: { columns: TableColumn<R>[]; rows: R[]; dense?: boolean; selected?: string | number; onRowClick?: (row: R) => void; empty?: React.ReactNode; className?: string; defaultSort?: { key: string; dir: 'asc' | 'desc' }; selectable?: boolean; defaultSelected?: (string | number)[]; bulk?: React.ReactNode; rowActions?: (row: R) => React.ReactNode }): React.ReactElement;
export declare function KeyValue(props: { items: { label: string; value: React.ReactNode; mono?: boolean }[] }): React.ReactElement;
export declare function Section(props: { title: string; aside?: React.ReactNode; children?: React.ReactNode }): React.ReactElement;
export declare function Inspector(props: { title: string; status?: React.ReactNode; subtitle?: string; actions?: React.ReactNode; children?: React.ReactNode }): React.ReactElement;
export declare function Card(props: { title: string; description?: string; aside?: React.ReactNode; onClick?: () => void; style?: React.CSSProperties; className?: string; children?: React.ReactNode }): React.ReactElement;

export declare function Callout(props: { tone?: Tone; word?: string; action?: React.ReactNode; children?: React.ReactNode }): React.ReactElement;
export declare function CodeBlock(props: { code: string }): React.ReactElement;
export declare function Dialog(props: { title: string; description?: string; open?: boolean; inline?: boolean; footer?: React.ReactNode; children?: React.ReactNode }): React.ReactElement | null;
export declare function Toast(props: { title: string; description?: string; tone?: Tone; action?: React.ReactNode; onClose?: () => void }): React.ReactElement;
export declare function EmptyState(props: { title: string; description?: string; action?: React.ReactNode; backdrop?: boolean | 'contours' | 'grain' }): React.ReactElement;

export declare function IconRail(props: { items: { icon: IconName | 'home' | 'server' | 'box' | 'network' | 'database' | 'activity' | 'chart' | 'shield' | 'settings' | 'folder' | 'book'; label: string; active?: boolean; alert?: boolean }[]; logo?: React.ReactNode; footer?: React.ReactNode }): React.ReactElement;
export declare function Segmented(props: { items: { value: string; label: string }[]; value?: string; defaultValue?: string; onChange?: (v: string) => void; block?: boolean }): React.ReactElement;
export declare function Delta(props: { value: number; goodWhen?: 'up' | 'down'; period?: string; unit?: string; digits?: number; neutral?: boolean }): React.ReactElement;
export declare function Sparkline(props: { data: number[]; kind?: 'line' | 'bars'; min?: number; target?: number; tone?: Tone; width?: number; height?: number; label?: string }): React.ReactElement;
export interface KpiProps { label: string; value: React.ReactNode; unit?: string; delta?: number; goodWhen?: 'up' | 'down'; period?: string; deltaUnit?: string; digits?: number; trend?: number[]; trendKind?: 'line' | 'bars'; trendMin?: number; trendTarget?: number; trendTone?: Tone; note?: string }
export declare function Kpi(props: KpiProps): React.ReactElement;
export declare function KpiStrip(props: { items: KpiProps[] }): React.ReactElement;
export interface Threshold { value: number; tone: 'warning' | 'danger'; label?: string }
export declare function AreaChart(props: { series: { name: string; data: number[]; muted?: boolean; color?: string }[]; labels?: string[]; tipLabel?: (i: number) => string; unit?: string; height?: number; label: string; thresholds?: Threshold[]; annotations?: { at: number; label?: string }[]; legend?: 'table' | false; fill?: boolean; loading?: boolean; emptyTitle?: string; emptyDescription?: string }): React.ReactElement;
export declare const TimeSeries: typeof AreaChart;
export declare function AsciiField(props: { pattern?: 'contours' | 'dither' | 'flow' | 'waves' | 'grain'; from?: 'right' | 'left' | 'top' | 'bottom'; fade?: 'left' | 'right' | 'edges' | 'bottom'; lens?: boolean; animate?: boolean; speed?: number; seed?: number; scale?: number; levels?: number; opacity?: number; className?: string; style?: React.CSSProperties }): React.ReactElement;
export declare function MetricList(props: { label?: string; items: { label: string; description?: string; value: string; unit?: string; trend?: number[]; trendKind?: 'line' | 'bars'; trendMin?: number; trendTarget?: number; trendTone?: Tone; delta?: number; goodWhen?: 'up' | 'down'; period?: string; deltaUnit?: string; digits?: number; note?: string; status?: { tone: Tone } }[] }): React.ReactElement;
export declare function Skeleton(props: { shape?: 'text' | 'block' | 'circle'; lines?: number; width?: number | string; height?: number | string; className?: string }): React.ReactElement;
export declare function LoadingBar(props: { value?: number; label?: string; className?: string }): React.ReactElement;
export declare function Switch(props: { label: React.ReactNode; description?: React.ReactNode; checked?: boolean; defaultChecked?: boolean; disabled?: boolean; onChange?: (on: boolean) => void; id?: string }): React.ReactElement;
export declare function CopyValue(props: { value: React.ReactNode; copy?: string; label?: string; mono?: boolean }): React.ReactElement;
export declare function ErrorState(props: { backdrop?: boolean | 'contours' | 'grain'; title: string; description?: string; code?: string; details?: string; onRetry?: () => void; retryLabel?: string; action?: React.ReactNode }): React.ReactElement;
export declare function ConfirmDialog(props: { open?: boolean; inline?: boolean; title: string; description?: string; confirmText?: string; confirmLabel?: string; tone?: 'danger' | 'neutral'; onClose: () => void; onConfirm: () => void; children?: React.ReactNode }): React.ReactElement;
export interface LogLine { id?: string | number; time: string; level?: 'debug' | 'info' | 'warn' | 'error'; source?: string; msg: string }
export declare function LogView(props: { lines: LogLine[]; height?: number; follow?: boolean; wrap?: boolean; defaultLevel?: 'all' | 'warn' | 'error'; hotkey?: string }): React.ReactElement;
export declare function ShortcutHelp(props: { hotkey?: string; defaultOpen?: boolean; inline?: boolean }): React.ReactElement;
export declare function BarChart(props: { data: { label?: string; tip?: string; value: number }[]; every?: number; unit?: string; height?: number; label: string; series?: string; color?: string; thresholds?: Threshold[]; legend?: boolean; loading?: boolean; emptyTitle?: string; emptyDescription?: string }): React.ReactElement;
export declare function BarList(props: { items: { label: string; value: number; display?: string }[] }): React.ReactElement;
export declare function Donut(props: { value: number; max?: number; center: string; sub?: string; label: string; size?: number; stroke?: number }): React.ReactElement;
export declare function UptimeBar(props: { label: string; percent: string; days: (('up' | 'degraded' | 'down' | 'none') | { state: 'up' | 'degraded' | 'down' | 'none'; duration?: string; uptime?: string; note?: string })[]; from?: string; end?: string | Date }): React.ReactElement;
export declare function Panel(props: { title?: string; aside?: React.ReactNode; menu?: MenuItem[]; style?: React.CSSProperties; className?: string; children?: React.ReactNode }): React.ReactElement;
export interface ThemeOption { id: string; name: string; note?: string }
export declare const THEMES: ThemeOption[];
export declare function ThemePicker(props: { themes?: ThemeOption[]; value?: string; onChange?: (id: string) => void; apply?: boolean }): React.ReactElement;

export declare function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; hint?: string; error?: string; optional?: boolean; mono?: boolean }): React.ReactElement;
export interface RadioOption { value: string; label: string; description?: string; disabled?: boolean }
export declare function RadioGroup(props: { options: RadioOption[]; label?: string; value?: string; defaultValue?: string; onChange?: (v: string) => void; inline?: boolean; name?: string }): React.ReactElement;
/** A value that fades in place when it changes. */
export declare function Ticker(props: { value: string | number; className?: string }): React.ReactElement;
export declare function Slider(props: { label?: string; min?: number; max?: number; step?: number; value?: number; defaultValue?: number; onChange?: (v: number) => void; unit?: string; marks?: string[]; format?: (v: number) => string }): React.ReactElement;
export declare function NumberInput(props: { label?: string; hint?: string; error?: string; value?: number; defaultValue?: number; onChange?: (v: number) => void; step?: number; min?: number; max?: number; unit?: string }): React.ReactElement;
export declare function MultiSelect(props: { options: { value: string; label: string; hint?: string }[]; value?: string[]; defaultValue?: string[]; onChange?: (v: string[]) => void; label?: string; hint?: string; placeholder?: string; mono?: boolean; defaultOpen?: boolean }): React.ReactElement;
export declare function Calendar(props: { autoFocus?: boolean; value?: Date | null; range?: [Date | null, Date | null]; today?: Date; min?: Date; max?: Date; offset?: number; hidePrev?: boolean; hideNext?: boolean; onPick?: (d: Date) => void }): React.ReactElement;
export declare function DatePicker(props: { label?: string; hint?: string; error?: string; value?: Date; defaultValue?: Date; onChange?: (d: Date) => void; today?: Date; min?: Date; max?: Date; defaultOpen?: boolean }): React.ReactElement;
export declare function TimePicker(props: { label?: string; hint?: string; value?: string; defaultValue?: string; onChange?: (hhmm: string) => void; step?: number; zone?: string; defaultOpen?: boolean }): React.ReactElement;
export declare function DateRangePicker(props: { value?: [Date, Date]; defaultValue?: [Date, Date]; onChange?: (r: [Date, Date]) => void; today?: Date; align?: 'start' | 'end'; defaultOpen?: boolean }): React.ReactElement;
export declare function FileDrop(props: { label?: string; title?: string; hint?: string; accept?: string; files?: { name: string; size?: string; state?: string; tone?: Tone; progress?: number }[] }): React.ReactElement;
/** Rendered at the top of the page so nothing clips it. Wrapping a Button only sets that button's own tooltip text. */
export declare function Tooltip(props: { label?: string; shortcut?: string; side?: 'top' | 'bottom' | 'right'; open?: boolean; block?: boolean; children?: React.ReactNode }): React.ReactElement;
export declare function Accordion(props: { items: { title: string; meta?: string; open?: boolean; content: React.ReactNode }[] }): React.ReactElement;
export declare function Pagination(props: { total: number; size: number; page?: number }): React.ReactElement;
export declare function Steps(props: { items: { label: string; hint?: string; detail?: string; progress?: number }[]; current: number; vertical?: boolean; running?: boolean; failed?: boolean; onSelect?: (index: number) => void }): React.ReactElement;

export interface TopoLink { from: string; to: string; points: [number, number][]; speed?: '10g' | '1g' | 'virtual'; state?: 'active' | 'idle' | 'degraded'; label?: string; labelAt?: [number, number]; ports?: [string, string]; rate?: string; flow?: number }
export declare function Topology(props: { width: number; height: number; links: TopoLink[]; zones?: { x: number; y: number; w: number; h: number; label: string }[]; legend?: { label: string; speed?: '10g' | '1g' | 'virtual'; state?: 'active' | 'idle' | 'degraded' }[] | false; controls?: React.ReactNode; children?: React.ReactNode }): React.ReactElement;
export declare function Node(props: { x: number; y: number; id?: string; name: string; kind?: 'cloud' | 'firewall' | 'switch' | 'server' | 'nas' | 'cluster' | 'gpu'; kindLabel?: string; addr?: string; facts?: string; status?: { tone?: Tone; label: string }; meters?: { label: string; value: number }[]; selected?: boolean; onClick?: () => void }): React.ReactElement;
export interface TimelineItem { time: string; title: string; actor?: string; detail?: string; meta?: string; tone?: Tone; glyph?: string; live?: boolean }
export declare function Timeline(props: { items: TimelineItem[]; dense?: boolean }): React.ReactElement;

declare global { interface Window { Kronos: {
  Icon: typeof Icon; Button: typeof Button; Input: typeof Input; Select: typeof Select; Checkbox: typeof Checkbox; Menu: typeof Menu; Dropdown: typeof Dropdown; CommandMenu: typeof CommandMenu;
  Status: typeof Status; Num: typeof Num; Count: typeof Count; Kbd: typeof Kbd; Method: typeof Method; Progress: typeof Progress;
  Tabs: typeof Tabs; Breadcrumbs: typeof Breadcrumbs; Meta: typeof Meta; PageHeader: typeof PageHeader;
  Sidebar: typeof Sidebar; NavGroup: typeof NavGroup; NavItem: typeof NavItem; WorkspaceSwitcher: typeof WorkspaceSwitcher; UserRow: typeof UserRow; StatusLine: typeof StatusLine;
  Tree: typeof Tree; TreeRow: typeof TreeRow; Table: typeof Table; KeyValue: typeof KeyValue; Section: typeof Section; Inspector: typeof Inspector; Card: typeof Card;
  Callout: typeof Callout; CodeBlock: typeof CodeBlock; Dialog: typeof Dialog; Toast: typeof Toast; EmptyState: typeof EmptyState;
  IconRail: typeof IconRail; Segmented: typeof Segmented; Delta: typeof Delta; Sparkline: typeof Sparkline; Kpi: typeof Kpi; KpiStrip: typeof KpiStrip; AreaChart: typeof AreaChart; TimeSeries: typeof AreaChart; AsciiField: typeof AsciiField; MetricList: typeof MetricList; Skeleton: typeof Skeleton; LoadingBar: typeof LoadingBar; Switch: typeof Switch; CopyValue: typeof CopyValue; ErrorState: typeof ErrorState; ConfirmDialog: typeof ConfirmDialog; LogView: typeof LogView; ShortcutHelp: typeof ShortcutHelp; BarChart: typeof BarChart; BarList: typeof BarList; Donut: typeof Donut; UptimeBar: typeof UptimeBar; Panel: typeof Panel; ThemePicker: typeof ThemePicker; THEMES: typeof THEMES;
  Textarea: typeof Textarea; RadioGroup: typeof RadioGroup; Slider: typeof Slider; Ticker: typeof Ticker; NumberInput: typeof NumberInput; MultiSelect: typeof MultiSelect; Calendar: typeof Calendar; DatePicker: typeof DatePicker; TimePicker: typeof TimePicker; DateRangePicker: typeof DateRangePicker; FileDrop: typeof FileDrop; Tooltip: typeof Tooltip; Accordion: typeof Accordion; Pagination: typeof Pagination; Steps: typeof Steps; Topology: typeof Topology; Node: typeof Node; Timeline: typeof Timeline } } }
