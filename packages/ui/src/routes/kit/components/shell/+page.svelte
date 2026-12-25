<script lang="ts">
  import { AccountPanel, Button, Icon, IconRail, NavGroup, NavItem, NotificationCenter, Sidebar, type RailItem } from '$lib';
  import Case from '../../../../demo/gallery/Case.svelte';
  import Spec from '../../../../demo/gallery/Spec.svelte';
  import { LONG, menu, noop, notifications } from '../../../../demo/gallery/data.js';
  const rail: RailItem[] = [{ id: 'a', label: 'Machines', icon: 'server', href: '#', active: true }, { id: 'b', label: 'Network', icon: 'network', href: '#', alert: true }, { id: 'c', label: 'Files', icon: 'folder', href: '#' }];
</script>

{#snippet nav()}
  <NavGroup title="Build"><NavItem href="#a" icon="server" active count={14}>Machines</NavItem><NavItem href="#b" icon="network" badge="New" shortcut="g n">Network</NavItem><NavItem href="#c" icon="folder" sub="Backups and shares">Files</NavItem></NavGroup>
  <NavGroup title="Look after"><NavItem icon="activity" label="Observe" open items={[{ label: 'Logs', href: '#l', active: true }, { label: 'Alerts', href: '#m', count: 3 }]} /><NavItem href="#d" icon="shield">{LONG}</NavItem></NavGroup>
{/snippet}

<p class="u-muted" style:margin="24px 0">The whole shell is the <a href="/">example app</a>. Here are its parts.</p>
<Spec name="Sidebar"><Case label="open"><div class="u-app no-rail bar"><Sidebar>{@render nav()}{#snippet footer()}<AccountPanel name="Alex Berg" sub="alex" items={menu} />{/snippet}</Sidebar></div></Case><Case label="folded"><div class="u-app no-rail is-sb-collapsed bar"><Sidebar collapsed>{@render nav()}{#snippet footer()}<AccountPanel name="Alex Berg" sub="alex" collapsed items={menu} />{/snippet}</Sidebar></div></Case><Case label="hover" force="hover"><div class="u-app no-rail bar"><Sidebar>{@render nav()}</Sidebar></div></Case><Case label="focus" force="focus"><div class="u-app no-rail bar"><Sidebar>{@render nav()}</Sidebar></div></Case></Spec>
<Spec name="NavGroup"><Case label="without title" w={230}><NavGroup><NavItem href="#x">Only text</NavItem></NavGroup></Case></Spec>
<Spec name="NavItem"><Case label="states" w={230}><NavItem href="#x" icon="home">Default</NavItem><NavItem href="#x" icon="home" active>Active</NavItem><NavItem icon="home" onclick={noop}>A button</NavItem></Case></Spec>
<Spec name="IconRail"><Case label="default"><div class="rail"><IconRail items={rail}>{#snippet footer()}<Icon name="user" size={20} />{/snippet}</IconRail></div></Case></Spec>
<Spec name="AccountPanel"><Case label="top bar"><AccountPanel placement="topbar" name="Alex Berg" sub="alex" email="alex@example.org" items={menu} /></Case><Case label="only avatar, long name"><AccountPanel placement="topbar" name={LONG} /></Case></Spec>
<Spec name="NotificationCenter"><Case label="unread" row><NotificationCenter items={notifications} onread={noop} onunread={noop} ondismiss={noop} href="#all" settingsHref="#set" /></Case><Case label="empty" row><NotificationCenter items={[]} /></Case><Case label="read" row><NotificationCenter items={notifications.map((n) => ({ ...n, read: true }))} /></Case></Spec>
<Spec name="KronosShell"><Case label="whole pages" row><Button href="/">Example app</Button></Case></Spec>
<Spec name="LauncherFrame"><Case label="whole pages" row><Button href="/kit/launcher">Start page</Button></Case></Spec>
<Spec name="LoginPage"><Case label="whole pages" row><Button href="/kit/login">Sign-in page</Button></Case></Spec>

<style>
  p { margin-top: var(--space-6); font-size: 13px; }
  .bar { display: grid; grid-template-columns: var(--sb-w); grid-template-rows: 1fr; width: max-content; height: 460px; }
  .rail { display: flex; height: 240px; }
</style>
