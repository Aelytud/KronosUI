<script lang="ts">
  import { fly } from 'svelte/transition';
  import {
    Button,
    ConfirmDialog,
    CopyValue,
    CronInput,
    FileBrowser,
    Gauge,
    Panel,
    StatTile,
    Status,
    Switch,
    Tabs,
    Terminal,
    describeCron,
    pushToast,
    reducedMotion,
    type FileEntry,
    type Tone
  } from '$lib';
  import AppFrame from '../../../demo/AppFrame.svelte';

  /*
   * A game-server panel: power, a live console, resources, files and
   * schedules for one Minecraft server. Everything runs in the page.
   */
  const dur = (ms: number) => (reducedMotion() ? 0 : ms);
  type Power = 'offline' | 'starting' | 'running' | 'stopping';
  let power = $state<Power>('running');
  let tab = $state('console');

  /* ---------------------------------------------------------- Console */
  const E = '\x1b[';
  const ts = () => new Date().toTimeString().slice(0, 8);
  const info = (s: string) => `${E}90m[${ts()}]${E}0m ${E}36m[Server thread/INFO]${E}0m: ${s}`;
  const warn = (s: string) => `${E}90m[${ts()}]${E}0m ${E}33m[Server thread/WARN]${E}0m: ${E}33m${s}${E}0m`;
  let lines = $state<string[]>([
    `${E}1;35mcontainer@pterodactyl~${E}0m Server marked as ${E}32mrunning${E}0m...`,
    info('Starting minecraft server version 1.21.4'),
    info('Loading properties'),
    info('Preparing level "world"'),
    info(`Preparing spawn area: ${E}1m100%${E}0m`),
    info(`Done (${E}32m4.812s${E}0m)! For help, type "help"`),
    warn("Can't keep up! Is the server overloaded? Running 2041ms or 40 ticks behind"),
    info(`${E}1mAelytud${E}0m joined the game`),
    info(`<Aelytud> who stole my diamonds`)
  ]);
  let history = $state<string[]>(['list', 'say hello']);
  const players = ['Aelytud', 'kiwi_23', 'nyxie', 'BlockBaron'];
  let online = $state(['Aelytud', 'kiwi_23']);

  // Ambient output while running.
  $effect(() => {
    if (power !== 'running') return;
    const t = setInterval(() => {
      const r = Math.random();
      if (r < 0.25) {
        const p = players[Math.floor(Math.random() * players.length)]!;
        if (online.includes(p) && online.length > 1) {
          online = online.filter((x) => x !== p);
          lines.push(info(`${E}1m${p}${E}0m left the game`));
        } else if (!online.includes(p)) {
          online = [...online, p];
          lines.push(info(`${E}1m${p}${E}0m joined the game`));
        }
      } else if (r < 0.35) lines.push(warn(`Can't keep up! Running ${1200 + Math.round(Math.random() * 900)}ms behind`));
      else if (r < 0.5) lines.push(info(`Saving chunks for level 'ServerLevel[world]'/minecraft:overworld`));
    }, 2600);
    return () => clearInterval(t);
  });

  function run(cmd: string): void {
    lines.push(`${E}1;35mcontainer@pterodactyl~${E}0m ${cmd}`);
    const [c, ...rest] = cmd.split(' ');
    if (c === 'list') lines.push(info(`There are ${online.length} of a max of 20 players online: ${online.join(', ')}`));
    else if (c === 'say') lines.push(info(`[Server] ${rest.join(' ')}`));
    else if (c === 'help') lines.push(info(`${E}1mlist${E}0m · ${E}1msay <msg>${E}0m · ${E}1mtps${E}0m · ${E}1mstop${E}0m`));
    else if (c === 'tps') lines.push(info(`TPS from last 1m, 5m, 15m: ${E}32m19.8${E}0m, ${E}32m19.9${E}0m, ${E}33m17.2${E}0m`));
    else if (c === 'stop') setPower('stop');
    else lines.push(`${E}31mUnknown or incomplete command, see below for error${E}0m`, `${E}31m${cmd}${E}4m<--[HERE]${E}0m`);
  }

  function setPower(action: 'start' | 'restart' | 'stop' | 'kill'): void {
    if (action === 'kill') {
      power = 'offline';
      lines.push(`${E}1;31mcontainer@pterodactyl~${E}0m Server marked as ${E}31moffline${E}0m (killed)`);
      return;
    }
    if (action === 'stop' || action === 'restart') {
      power = 'stopping';
      lines.push(info('Stopping the server'), info('Saving players'), info('Saving worlds'));
      setTimeout(() => {
        power = 'offline';
        lines.push(`${E}1;35mcontainer@pterodactyl~${E}0m Server marked as ${E}31moffline${E}0m...`);
        if (action === 'restart') setPower('start');
      }, 1600);
      return;
    }
    power = 'starting';
    lines.push(`${E}1;35mcontainer@pterodactyl~${E}0m Server marked as ${E}33mstarting${E}0m...`, info('Loading libraries, please wait...'));
    setTimeout(() => {
      power = 'running';
      lines.push(info(`Done (${E}32m5.104s${E}0m)! For help, type "help"`));
    }, 2200);
  }
  let killOpen = $state(false);

  /* -------------------------------------------------------- Resources */
  let cpu = $state<number[]>(Array.from({ length: 40 }, (_, i) => 40 + Math.sin(i / 3) * 12 + Math.random() * 8));
  let mem = $state(2.9);
  $effect(() => {
    const t = setInterval(() => {
      const base = power === 'running' ? 48 : power === 'offline' ? 0 : 90;
      cpu = [...cpu.slice(-59), Math.max(0, base + (Math.random() - 0.5) * 22)];
      mem = power === 'offline' ? 0 : Math.min(3.9, Math.max(2.2, mem + (Math.random() - 0.5) * 0.15));
    }, 1000);
    return () => clearInterval(t);
  });
  const cpuNow = $derived(Math.round(cpu.at(-1) ?? 0));
  const POWER_WORD: Record<Power, [string, Tone | undefined]> = {
    offline: ['Offline', undefined],
    starting: ['Starting', 'info'],
    running: ['Running', 'success'],
    stopping: ['Stopping', 'warning']
  };

  /* ------------------------------------------------------------ Files */
  const DAY = 86400_000;
  const FS: Record<string, FileEntry[]> = {
    '/': [
      { name: 'plugins', dir: true, modified: Date.now() - 2 * DAY },
      { name: 'world', dir: true, modified: Date.now() - 600_000 },
      { name: 'world_nether', dir: true, modified: Date.now() - DAY },
      { name: 'logs', dir: true, modified: Date.now() - 60_000 },
      { name: 'server.properties', size: 1432, modified: Date.now() - 5 * DAY, mode: '-rw-r--r--' },
      { name: 'paper-1.21.4.jar', size: 48_210_432, modified: Date.now() - 12 * DAY },
      { name: 'eula.txt', size: 158, modified: Date.now() - 40 * DAY },
      { name: 'ops.json', size: 212, modified: Date.now() - 3 * DAY },
      { name: 'whitelist.json', size: 540, modified: Date.now() - 3 * DAY },
      { name: 'bukkit.yml', size: 1204, modified: Date.now() - 12 * DAY }
    ],
    '/plugins': [
      { name: 'WorldEdit', dir: true, modified: Date.now() - 9 * DAY },
      { name: 'LuckPerms', dir: true, modified: Date.now() - 9 * DAY },
      { name: 'worldedit-bukkit-7.3.9.jar', size: 6_204_116, modified: Date.now() - 9 * DAY },
      { name: 'LuckPerms-Bukkit-5.4.141.jar', size: 2_440_118, modified: Date.now() - 9 * DAY }
    ],
    '/logs': [
      { name: 'latest.log', size: 88_412, modified: Date.now() - 20_000 },
      { name: '2026-12-05-1.log.gz', size: 12_118, modified: Date.now() - DAY },
      { name: '2026-12-04-1.log.gz', size: 10_874, modified: Date.now() - 2 * DAY }
    ]
  };
  let cwd = $state('/');
  let fs = $state(FS);
  let loadingFiles = $state(false);
  function navigate(p: string): void {
    loadingFiles = true;
    cwd = p;
    setTimeout(() => (loadingFiles = false), 350);
  }
  const entries = $derived(fs[cwd] ?? []);
  function remove(names: string[]): void {
    fs[cwd] = (fs[cwd] ?? []).filter((e) => !names.includes(e.name));
    pushToast({ title: names.length === 1 ? `Deleted ${names[0]}` : `Deleted ${names.length} files`, tone: 'success' });
  }

  /* -------------------------------------------------------- Schedules */
  interface Schedule {
    id: number;
    name: string;
    cron: string;
    active: boolean;
    task: string;
  }
  let schedules = $state<Schedule[]>([
    { id: 1, name: 'Nightly restart', cron: '0 4 * * *', active: true, task: 'Restart' },
    { id: 2, name: 'Backup', cron: '0 */6 * * *', active: true, task: 'Create backup' },
    { id: 3, name: 'Weekend announcement', cron: '0 18 * * 5', active: false, task: 'say Event starts in 1 hour!' }
  ]);
  let editing = $state(1);
  const sel = $derived(schedules.find((s) => s.id === editing)!);
</script>

<svelte:head><title>survival-01 · Game servers</title></svelte:head>

<AppFrame title="survival-01" sub="Paper 1.21.4">
  {#snippet actions()}
    <Status tone={POWER_WORD[power][1]} busy={power === 'starting' || power === 'stopping'}>{POWER_WORD[power][0]}</Status>
  {/snippet}

  <div class="gs-head">
    <div class="gs-id">
      <h1>survival-01</h1>
      <div class="gs-meta">
        <CopyValue value="play.unyct.com:25565" mono />
        <span>{online.length} / 20 players</span>
        <span>Node fra-gs-02</span>
      </div>
    </div>
    <div class="gs-power">
      <Button icon="play" disabled={power !== 'offline'} onclick={() => setPower('start')}>Start</Button>
      <Button icon="refresh" disabled={power !== 'running'} onclick={() => setPower('restart')}>Restart</Button>
      <Button icon="stop" disabled={power === 'offline'} onclick={() => (power === 'stopping' ? (killOpen = true) : setPower('stop'))}>
        {power === 'stopping' ? 'Kill' : 'Stop'}
      </Button>
    </div>
  </div>

  <Tabs
    value={tab}
    onchange={(v) => (tab = v)}
    items={[
      { value: 'console', label: 'Console' },
      { value: 'files', label: 'Files' },
      { value: 'schedules', label: 'Schedules', count: schedules.filter((s) => s.active).length }
    ]}
  />

  {#key tab}
    <div class="gs-body" in:fly={{ y: 6, duration: dur(200) }}>
      {#if tab === 'console'}
        <div class="gs-console">
          <Terminal
            {lines}
            bind:history
            onsubmit={run}
            prompt="container@pterodactyl~"
            height={520}
            disabled={power !== 'running'}
            disabledText={power === 'offline' ? 'Start the server to send commands' : 'Waiting for the server'}
          />
          <div class="gs-side">
            <StatTile label="CPU" icon="cpu" value={cpuNow} unit="% of 400 %" trend={cpu} tone={cpuNow > 85 ? 'warning' : undefined} sub="4 vCPU limit" />
            <StatTile label="Memory" icon="layers" value={mem.toFixed(2)} unit="GB" sub="of 4 GB limit" fill={mem / 4} tone={mem / 4 > 0.9 ? 'warning' : undefined} />
            <StatTile label="Disk" icon="hard-drive" value="7.4" unit="GB" sub="of 20 GB" fill={7.4 / 20} />
            <Panel title="Players">
              <div class="gs-gauge"><Gauge value={online.length} max={20} label="online" size={112} warnAt={0.9} dangerAt={1.01} /></div>
            </Panel>
          </div>
        </div>
      {:else if tab === 'files'}
        <FileBrowser
          path={cwd}
          {entries}
          loading={loadingFiles}
          onnavigate={navigate}
          rootLabel="container"
          onopen={(e) => pushToast({ title: `Opening ${e.name}`, description: 'The editor is not part of this demo.' })}
          onupload={(files) => {
            fs[cwd] = [...(fs[cwd] ?? []), ...files.map((f) => ({ name: f.name, size: f.size, modified: Date.now() }))];
            pushToast({ title: `Uploaded ${files.length} ${files.length === 1 ? 'file' : 'files'}`, tone: 'success' });
          }}
          menu={(e) => [
            { label: e.dir ? 'Open' : 'Edit', onSelect: () => (e.dir ? navigate((cwd === '/' ? '' : cwd) + '/' + e.name) : pushToast({ title: `Opening ${e.name}` })) },
            { label: 'Rename' },
            ...(e.dir ? [] : [{ label: 'Download' }]),
            { label: 'Archive' },
            { separator: true },
            { label: 'Delete', danger: true, onSelect: () => remove([e.name]) }
          ]}
        >
          {#snippet toolbar()}
            <Button size="sm" variant="ghost" icon="plus">New folder</Button>
            <Button size="sm" icon="upload">Upload</Button>
          {/snippet}
          {#snippet bulk(names)}
            <Button size="sm" variant="ghost" icon="archive">Archive</Button>
            <Button size="sm" variant="danger" icon="trash" onclick={() => remove(names)}>Delete {names.length}</Button>
          {/snippet}
        </FileBrowser>
      {:else}
        <div class="gs-sched">
          <ul class="gs-sched-list">
            {#each schedules as s (s.id)}
              <li>
                <button type="button" class:is-on={editing === s.id} onclick={() => (editing = s.id)}>
                  <span class="gs-sched-name">{s.name}</span>
                  <span class="gs-sched-when">{describeCron(s.cron)}</span>
                  <span class={['gs-sched-state', s.active ? 'is-active' : ''].join(' ')}>{s.active ? 'Active' : 'Paused'}</span>
                </button>
              </li>
            {/each}
          </ul>
          <Panel title={sel.name} aside={sel.task}>
            <CronInput bind:value={sel.cron} />
            <div class="gs-sched-foot">
              <Switch label="Active" checked={sel.active} onchange={(v) => (sel.active = v)} />
              <Button size="sm" onclick={() => pushToast({ title: `${sel.name} saved`, description: describeCron(sel.cron), tone: 'success' })}>Save</Button>
            </div>
          </Panel>
        </div>
      {/if}
    </div>
  {/key}
</AppFrame>

<ConfirmDialog
  bind:open={killOpen}
  title="Kill survival-01?"
  description="The process ends at once without saving. Worlds may lose the last few minutes."
  confirmLabel="Kill"
  tone="danger"
  onconfirm={() => setPower('kill')}
/>

<style>
  .gs-head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-6);
    margin-bottom: var(--space-5);
  }
  .gs-head h1 {
    margin: 0;
    font-size: 26px;
    font-weight: 600;
    letter-spacing: -0.02em;
  }
  .gs-meta {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    margin-top: var(--space-2);
    font-size: 13px;
    color: var(--ink-muted);
  }
  .gs-power {
    display: flex;
    gap: var(--space-2);
  }
  .gs-body {
    margin-top: var(--space-5);
  }
  .gs-console {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 280px;
    gap: var(--space-4);
  }
  .gs-side {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .gs-gauge {
    display: grid;
    place-items: center;
  }
  .gs-sched {
    display: grid;
    grid-template-columns: 320px minmax(0, 1fr);
    gap: var(--space-4);
    align-items: start;
  }
  .gs-sched-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .gs-sched-list button {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 2px var(--space-3);
    width: 100%;
    padding: var(--space-3) var(--space-4);
    border: 0;
    border-radius: var(--radius-lg);
    background: var(--bg-100);
    box-shadow: inset 0 0 0 1px var(--line-strong);
    color: var(--ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: box-shadow var(--dur-1) var(--ease-out);
  }
  .gs-sched-list button:hover {
    box-shadow: inset 0 0 0 1px var(--ink-subtle);
  }
  .gs-sched-list button.is-on {
    box-shadow: 0 0 0 1.5px var(--inverse);
  }
  .gs-sched-name {
    font-size: 14px;
    font-weight: 500;
  }
  .gs-sched-when {
    grid-column: 1;
    font-size: 13px;
    color: var(--ink-muted);
  }
  .gs-sched-state {
    grid-row: 1;
    grid-column: 2;
    font-size: 13px;
    color: var(--ink-muted);
  }
  .gs-sched-state.is-active {
    color: var(--success);
  }
  .gs-sched-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: var(--space-5);
    padding-top: var(--space-4);
    border-top: 1px solid var(--line);
  }
  @media (max-width: 1000px) {
    .gs-console,
    .gs-sched {
      grid-template-columns: 1fr;
    }
  }
</style>
