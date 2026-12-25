// Design tokens & theme constants
export * from './tokens.js';

// Platform state, theme, hotkeys, toasts, and shared types
export * from './platform/types.js';
export * from './platform/theme.svelte.js';
export * from './platform/hotkeys.svelte.js';
export * from './platform/keynav.js';
export { keyboardActions } from './platform/keyboard.js';
export { default as ResourceOverview, type ResourceItem } from './components/ResourceOverview.svelte';
export { default as CapacityBar } from './components/CapacityBar.svelte';
export * from './platform/toast.svelte.js';
export * from './platform/apps.js';
export * from './platform/logs.js';
export { flipChildren } from './platform/flip.js';
export * from './platform/topology.js';
export { placeCards, readingOrder, type GridCard, type GridSlot, type GridPlaceOptions } from './platform/grid.js';
export * from './platform/motion.js';
export { dragScroll } from './platform/dragscroll.js';
export { anchored, topLayer, type AnchorOptions } from './platform/anchored.js';

// Backend integration (kronos-http / kronos-auth / kronos-rbac)
export * from './platform/api.js';
export * from './platform/session.svelte.js';
export * from './platform/rbac.js';
export * from './platform/tokens.js';

// Core, Brand & Actions
export { default as KronosLogo } from './components/KronosLogo.svelte';
export { default as Icon } from './components/Icon.svelte';
export { default as Kbd } from './components/Kbd.svelte';
export { default as Tooltip } from './components/Tooltip.svelte';
export { default as Button } from './components/Button.svelte';
export { default as RefreshButton } from './components/RefreshButton.svelte';
export { default as Segmented } from './components/Segmented.svelte';
export { default as CopyValue } from './components/CopyValue.svelte';

// Forms & Pickers
export { default as Input } from './components/Input.svelte';
export { default as Textarea } from './components/Textarea.svelte';
export { default as Select } from './components/Select.svelte';
export { default as MultiSelect } from './components/MultiSelect.svelte';
export { default as Checkbox } from './components/Checkbox.svelte';
export { default as Switch } from './components/Switch.svelte';
export { default as NumberInput } from './components/NumberInput.svelte';
export { default as SortList } from './components/SortList.svelte';
export { default as Slider } from './components/Slider.svelte';
export { default as RadioGroup } from './components/RadioGroup.svelte';
export { default as Calendar } from './components/Calendar.svelte';
export { default as DatePicker } from './components/DatePicker.svelte';
export { default as TimePicker } from './components/TimePicker.svelte';
export { default as DateRangePicker } from './components/DateRangePicker.svelte';
export { default as TimeRangePicker, type RangeOption, DEFAULT_REFRESH } from './components/TimeRangePicker.svelte';
export { default as FileDrop } from './components/FileDrop.svelte';

// Status & Feedback
export { default as Status } from './components/Status.svelte';
export { default as Count } from './components/Count.svelte';
export { default as Badge } from './components/Badge.svelte';
export { default as Num } from './components/Num.svelte';
export { default as Method } from './components/Method.svelte';
export { default as Progress } from './components/Progress.svelte';
export { default as Callout } from './components/Callout.svelte';
export { default as Skeleton } from './components/Skeleton.svelte';
export { default as LoadingBar } from './components/LoadingBar.svelte';
export { default as EmptyState } from './components/EmptyState.svelte';
export { default as ErrorState } from './components/ErrorState.svelte';
export { default as ToastViewport } from './components/ToastViewport.svelte';
export { default as CodeBlock } from './components/CodeBlock.svelte';

// Overlays & Menus
export { default as Dialog } from './components/Dialog.svelte';
export { default as ConfirmDialog } from './components/ConfirmDialog.svelte';
export { default as CommandMenu } from './components/CommandMenu.svelte';
export { default as ShortcutHelp } from './components/ShortcutHelp.svelte';
export { default as Dropdown } from './components/Dropdown.svelte';

// Layout & Platform Shell
export { default as LoginPage } from './components/LoginPage.svelte';
export { default as KronosShell, type ShellCrumb, type ShellLink } from './components/KronosShell.svelte';
export { default as IconRail, type RailItem } from './components/IconRail.svelte';
export { default as Sidebar } from './components/Sidebar.svelte';
export { default as NavGroup } from './components/NavGroup.svelte';
export { default as NavItem } from './components/NavItem.svelte';
export { default as WorkspaceSwitcher } from './components/WorkspaceSwitcher.svelte';
export { default as UserRow } from './components/UserRow.svelte';
export { default as StatusLine } from './components/StatusLine.svelte';
export { default as PageHeader } from './components/PageHeader.svelte';
export { default as PageLayout } from './components/PageLayout.svelte';
export { default as StickySaveBar } from './components/StickySaveBar.svelte';
export { default as Tabs } from './components/Tabs.svelte';
export { default as Breadcrumbs } from './components/Breadcrumbs.svelte';
export { default as Meta } from './components/Meta.svelte';
export { default as Section } from './components/Section.svelte';
export { default as SettingRow } from './components/SettingRow.svelte';
export { default as Inspector } from './components/Inspector.svelte';
export { default as Panel } from './components/Panel.svelte';
export { default as Card } from './components/Card.svelte';
export { default as Accordion } from './components/Accordion.svelte';
export { default as Pagination } from './components/Pagination.svelte';
export { default as Tree } from './components/Tree.svelte';
export { default as TreeRow } from './components/TreeRow.svelte';

// Data Visualization, Topology & Console
export { default as Table } from './components/Table.svelte';
export { default as KeyValue } from './components/KeyValue.svelte';
export { default as Steps } from './components/Steps.svelte';
export { default as Timeline } from './components/Timeline.svelte';
export { default as LogView } from './components/LogView.svelte';
export { default as ThemePicker } from './components/ThemePicker.svelte';
export { default as ThemeMenu } from './components/ThemeMenu.svelte';
export { default as AreaChart } from './components/AreaChart.svelte';
export { default as BarChart } from './components/BarChart.svelte';
export { default as BarList } from './components/BarList.svelte';
export { default as Donut } from './components/Donut.svelte';
export { default as UptimeBar } from './components/UptimeBar.svelte';
export { default as MetricList } from './components/MetricList.svelte';
export { default as Sparkline } from './components/Sparkline.svelte';
export { default as SignalBars } from './components/SignalBars.svelte';
export { default as Avatar } from './components/Avatar.svelte';
export { default as AccountPanel } from './components/AccountPanel.svelte';
export { default as ChartSkeleton } from './components/ChartSkeleton.svelte';
export { default as ListSkeleton } from './components/ListSkeleton.svelte';
export { default as StatTile } from './components/StatTile.svelte';
export { default as AppTile } from './components/AppTile.svelte';
export { default as BrandMark } from './components/BrandMark.svelte';
export { default as SessionRow } from './components/SessionRow.svelte';
export { default as BrandIconPicker } from './components/BrandIconPicker.svelte';
export { BRAND_ICONS, brandIcon, brandColor, matchBrandIcon, type BrandIcon } from './brand/match.js';
export { default as Terminal, parseAnsi, type AnsiSpan } from './components/Terminal.svelte';
export { default as Gauge } from './components/Gauge.svelte';
export { default as ThermostatDial } from './components/ThermostatDial.svelte';
export { default as EntityTile } from './components/EntityTile.svelte';
export { default as LevelBar } from './components/LevelBar.svelte';
export { default as TempStepper } from './components/TempStepper.svelte';
export { default as TrendChart } from './components/TrendChart.svelte';
export { default as FileBrowser, formatBytes, type FileEntry } from './components/FileBrowser.svelte';
export { default as CronInput, describeCron, nextRuns, parseCron } from './components/CronInput.svelte';
export { default as SessionCard } from './components/SessionCard.svelte';
export { default as StreamViewer, type StreamTool } from './components/StreamViewer.svelte';
export { default as NotificationCenter, type NotificationItem } from './components/NotificationCenter.svelte';
export { default as AsciiField } from './components/AsciiField.svelte';
export { default as AsciiBackdrop, type AsciiBackdropVariant } from './components/AsciiBackdrop.svelte';
export { default as AsciiSpinner } from './components/AsciiSpinner.svelte';
export { default as AsciiLayer } from './components/AsciiLayer.svelte';
export { ASCII_STYLES, asciiStyle, type AsciiStyle, type AsciiStyleId } from './ascii/engine.js';
export { default as DitherImage } from './components/DitherImage.svelte';
export { default as NavProgress } from './components/NavProgress.svelte';
export { default as Topology } from './components/Topology.svelte';
export { default as PortMap, type PortItem } from './components/PortMap.svelte';
export { default as TopologyNode, TOPO_NODE, topoNodeHeight, type TopoDetail } from './components/TopologyNode.svelte';

// Overlays, inputs and editors
export { default as Popover } from './components/Popover.svelte';
export { default as ContextMenu } from './components/ContextMenu.svelte';
export { default as Drawer } from './components/Drawer.svelte';
export { default as Combobox, type ComboOption } from './components/Combobox.svelte';
export { default as TagInput } from './components/TagInput.svelte';
export { default as ColorPicker } from './components/ColorPicker.svelte';
export { default as KeyValueEditor, type KeyValueRow } from './components/KeyValueEditor.svelte';
export { default as CodeEditor } from './components/CodeEditor.svelte';
export { default as DiffView, diffLines, type DiffOp } from './components/DiffView.svelte';
export {
  default as FilterBar,
  applyFilters,
  type FilterField,
  type FilterOp,
  type ActiveFilter
} from './components/FilterBar.svelte';
export { default as Wizard, type WizardStep } from './components/Wizard.svelte';

// Dashboards
export {
  default as DashboardGrid,
  type DashboardItem,
  type DashboardGridLabels
} from './components/DashboardGrid.svelte';

// Access control (kronos-rbac)
export { default as PermissionMatrix } from './components/PermissionMatrix.svelte';
export { default as AccessManager } from './components/AccessManager.svelte';
export {
  default as ResourceAccess,
  type AccessPrincipalKind,
  type AccessPrincipalOption,
  type AccessRolePreset,
  type AccessScopeTarget,
  type AccessExtraFlag,
  type AccessGrantRow,
  type AccessGrantPayload
} from './components/ResourceAccess.svelte';
export { default as ApiTokenManager } from './components/ApiTokenManager.svelte';
export {
  default as ClusterNodes,
  type ClusterNode,
  type ClusterNodeMetric,
  type ClusterNodeWorkload,
  type ClusterNodeHealth,
  type ClusterResourceSummary,
  type ClusterGpuPool
} from './components/ClusterNodes.svelte';
export { default as EnergyFlow, formatWatts, type EnergyPart } from './components/EnergyFlow.svelte';
export { default as LauncherFrame } from './components/LauncherFrame.svelte';
export { default as StartCard } from './components/StartCard.svelte';
export { default as LogoImage } from './components/LogoImage.svelte';
export { default as Person } from './components/Person.svelte';
export { default as PeoplePicker } from './components/PeoplePicker.svelte';
export { default as ScaledPreview } from './components/ScaledPreview.svelte';
export { default as WidgetPicker, type WidgetOption } from './components/WidgetPicker.svelte';
export { default as ServerCard } from './components/ServerCard.svelte';
export { default as SubNav, type SubNavItem } from './components/SubNav.svelte';
export { default as WorkspaceTile } from './components/WorkspaceTile.svelte';
export { default as SessionDock, type SessionDockItem } from './components/SessionDock.svelte';
export { default as ChartPanel } from './components/ChartPanel.svelte';
export { default as BarGauge, type BarGaugeItem } from './components/BarGauge.svelte';
export { default as ChoiceGrid, type ChoiceItem } from './components/ChoiceGrid.svelte';
export { default as Reveal } from './components/Reveal.svelte';
export { default as Swap } from './components/Swap.svelte';
export { default as SectionDisclosure } from './components/SectionDisclosure.svelte';
export { relativeTime } from './time.js';
export { formatUnit } from './components/chart-kit.js';

