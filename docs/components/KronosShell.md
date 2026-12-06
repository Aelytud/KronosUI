# KronosShell

Adds "Sign out" to the account popover at the sidebar foot.

```svelte
<script>
  import { KronosShell } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `appId` (required) | `string` | – |  |
| `appName` (required) | `string` | – |  |
| `appSub` | `string` | – |  |
| `apps` | `AelytudAppEntry[]` | `[]` |  |
| `navGroups` | `NavGroupDef[]` | `[]` |  |
| `principal` | `AelytudPrincipal \| null` | `null` |  |
| `statusLeft` | `StatusLineSegment[]` | `[]` |  |
| `statusRight` | `StatusLineSegment[]` | `[]` |  |
| `commandGroups` | `CommandGroup[]` | `[]` |  |
| `settingsHref` | `string` | – |  |
| `showSidebar` | `boolean` | `true` |  |
| `showRail` | `boolean` | `true` |  |
| `cookieDomain` | `string` | – |  |
| `preferredTheme` | `string \| null` | `null` |  |
| `onUserClick` | `() => void` | – |  |
| `onSignOut` | `() => void` | – | Adds "Sign out" to the account popover at the sidebar foot. |
| `accountPlacement` | `'topbar' \| 'sidebar'` | `'topbar'` | Where the signed-in person sits: top right (default) or the sidebar foot. |
| `notifications` | `NotificationItem[]` | – | Shows the bell in the top bar. |
| `onNotificationsRead` | `(ids: string[]) => void` | – |  |
| `onNotificationsUnread` | `(id: string) => void` | – |  |
| `onNotificationsDismiss` | `(ids: string[]) => void` | – |  |
| `notificationsSettingsHref` | `string` | – |  |
| `notificationsHref` | `string` | – |  |
| `onSwitcherClick` | `() => void` | – |  |
| `switcherItems` | `SwitcherItem[]` | – | Entries of the account/site switcher in the sidebar head. Turns it into a popover. |
| `switcherCurrent` | `string` | – |  |
| `onSwitch` | `(id: string) => void` | – |  |
| `homeHref` | `string` | `'/'` | Where the logo in the sidebar head links to. |
| `collapsed` | `boolean` | `readCollapsed()` | Sidebar collapsed to its icon rail; bindable. Remembered in localStorage. |
| `collapsible` | `boolean` | `true` | Show the collapse button in the sidebar foot (and the mod+B hotkey). |
| `logo` | `Snippet` | – |  |
| `sidebarFooter` | `Snippet` | – |  |
| `crumbs` | `ShellCrumb[]` | `[]` | Breadcrumbs in the top bar, Cloudflare style. The last plain one is the current page. |
| `topbarLinks` | `ShellLink[]` | `[]` | Quiet links on the right of the top bar ("Ask AI", "Support"). |
| `topbar` | `Snippet` | – | Right side of the top bar: connection, alerts, help. |
| `showStatusLine` | `boolean` | `true` | The tmux-style line at the bottom. Off when the top bar carries the status. |
| `children` | `Snippet` | – |  |
