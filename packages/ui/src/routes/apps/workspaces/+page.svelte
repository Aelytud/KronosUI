<script lang="ts">
  import { flip } from 'svelte/animate';
  import { fade, fly } from 'svelte/transition';
  import {
    AppTile,
    Button,
    ConfirmDialog,
    Icon,
    Segmented,
    SessionCard,
    StreamViewer,
    pushToast,
    reducedMotion,
    type RailIconName
  } from '$lib';
  import AppFrame from '../../../demo/AppFrame.svelte';

  /*
   * Streamed workspaces: a catalogue to launch from, running sessions with
   * live state, and the stream itself with its floating toolbar.
   */
  const dur = (ms: number) => (reducedMotion() ? 0 : ms);

  interface Workspace {
    id: string;
    name: string;
    description: string;
    image: string;
    icon: RailIconName;
    hue: number;
    category: string;
  }
  const CATALOG: Workspace[] = [
    { id: 'firefox', name: 'Firefox', description: 'Private browser, wiped when you close it', image: 'kasmweb/firefox:1.16', icon: 'globe', hue: 24, category: 'Browsers' },
    { id: 'chrome', name: 'Chromium', description: 'For sites that only work in Chrome', image: 'kasmweb/chromium:1.16', icon: 'globe', hue: 210, category: 'Browsers' },
    { id: 'tor', name: 'Tor Browser', description: 'Routes through the Tor network', image: 'kasmweb/tor-browser:1.16', icon: 'shield', hue: 275, category: 'Browsers' },
    { id: 'ubuntu', name: 'Ubuntu Desktop', description: 'XFCE desktop with dev tools', image: 'kasmweb/ubuntu-noble-desktop:1.16', icon: 'monitor', hue: 18, category: 'Desktops' },
    { id: 'kali', name: 'Kali Linux', description: 'Pentest lab, isolated network', image: 'kasmweb/kali-rolling-desktop:1.16', icon: 'terminal', hue: 200, category: 'Desktops' },
    { id: 'vscode', name: 'VS Code', description: 'Editor with your git credentials', image: 'kasmweb/vs-code:1.16', icon: 'code', hue: 205, category: 'Development' },
    { id: 'gimp', name: 'GIMP', description: 'Image editing', image: 'kasmweb/gimp:1.16', icon: 'image', hue: 40, category: 'Creative' },
    { id: 'steam', name: 'Steam', description: 'GPU workspace on pve-02', image: 'kasmweb/steam:1.16', icon: 'gamepad', hue: 220, category: 'Creative' }
  ];

  type Phase = 'starting' | 'running' | 'paused' | 'stopping' | 'stopped' | 'error';
  interface Session {
    id: number;
    ws: Workspace;
    phase: Phase;
    started: number;
    progress: number;
  }
  let sessions = $state<Session[]>([
    { id: 1, ws: CATALOG[0]!, phase: 'running', started: Date.now() - 42 * 60_000, progress: 1 },
    { id: 2, ws: CATALOG[5]!, phase: 'paused', started: Date.now() - 3 * 3600_000 - 12 * 60_000, progress: 1 }
  ]);
  let nextId = 3;
  let cat = $state('All');
  const cats = ['All', ...new Set(CATALOG.map((w) => w.category))];

  function launch(ws: Workspace): void {
    const s: Session = { id: nextId++, ws, phase: 'starting', started: Date.now(), progress: 0 };
    sessions = [s, ...sessions];
    const tick = setInterval(() => {
      const live = sessions.find((x) => x.id === s.id);
      if (!live) return clearInterval(tick);
      live.progress = Math.min(1, live.progress + 0.12 + Math.random() * 0.1);
      if (live.progress >= 1) {
        clearInterval(tick);
        live.phase = 'running';
        pushToast({ title: `${ws.name} is ready`, tone: 'success', actionLabel: 'Open', onAction: () => open(live) });
      }
    }, 450);
  }
  function setPhase(s: Session, phase: Phase): void {
    s.phase = phase;
  }
  function destroy(s: Session): void {
    s.phase = 'stopping';
    setTimeout(() => (sessions = sessions.filter((x) => x.id !== s.id)), 900);
  }

  /* Stream */
  let viewing = $state<Session | null>(null);
  let conn = $state<'connecting' | 'connected' | 'reconnecting' | 'disconnected'>('connecting');
  let audio = $state(true);
  let clip = $state(true);
  let latency = $state(28);
  function open(s: Session): void {
    if (s.phase === 'paused') s.phase = 'running';
    viewing = s;
    conn = 'connecting';
    setTimeout(() => (conn = 'connected'), 900);
  }
  $effect(() => {
    if (!viewing) return;
    const t = setInterval(() => (latency = Math.max(12, Math.round(latency + (Math.random() - 0.5) * 14))), 1500);
    return () => clearInterval(t);
  });
  let endOpen = $state(false);
  let ending = $state<Session | null>(null);
</script>

<svelte:head><title>Workspaces · unyct</title></svelte:head>

<AppFrame title="Workspaces" sub="{sessions.filter((s) => s.phase !== 'stopped').length} sessions" wide={Boolean(viewing)}>
  {#if viewing}
    <div class="ws-view" in:fly={{ y: 8, duration: dur(220) }}>
      <div class="ws-view-head">
        <Button variant="ghost" icon="arrow-left" onclick={() => (viewing = null)}>All sessions</Button>
        <span class="ws-view-name">{viewing.ws.name}</span>
        <span class="ws-view-img">{viewing.ws.image}</span>
      </div>
      <StreamViewer
        title={viewing.ws.name}
        latency={conn === 'connected' ? latency : null}
        status={conn}
        height="calc(100vh - 170px)"
        onreconnect={() => {
          conn = 'connecting';
          setTimeout(() => (conn = 'connected'), 900);
        }}
        tools={[
          { id: 'clip', label: clip ? 'Clipboard sync on' : 'Clipboard sync off', icon: 'copy', active: clip, onSelect: () => (clip = !clip) },
          { id: 'audio', label: audio ? 'Mute' : 'Unmute', icon: 'speaker', active: audio, onSelect: () => (audio = !audio) },
          { id: 'upload', label: 'Upload files', icon: 'upload', onSelect: () => pushToast({ title: 'Drop files onto the session to upload' }) },
          { id: 'drop', label: 'Simulate a dropped connection', icon: 'wifi', onSelect: () => (conn = 'disconnected') },
          { id: 'end', label: 'End session', icon: 'power', danger: true, onSelect: () => { ending = viewing; endOpen = true; } }
        ]}
      >
        <div class="ws-desktop" style:--h={viewing.ws.hue}>
          <div class="ws-window">
            <div class="ws-window-bar"><i></i><i></i><i></i><span>{viewing.ws.name}</span></div>
            <div class="ws-window-body">
              <Icon name={viewing.ws.icon as 'globe'} size={40} />
              <p>The streamed {viewing.ws.name} session draws here.</p>
            </div>
          </div>
        </div>
      </StreamViewer>
    </div>
  {:else}
    {#if sessions.length}
      <section class="ws-section">
        <h2>Your sessions</h2>
        <div class="ws-sessions">
          {#each sessions as s (s.id)}
            <div animate:flip={{ duration: dur(260) }} in:fly={{ y: 8, duration: dur(240) }} out:fade={{ duration: dur(160) }}>
              <SessionCard
                name={s.ws.name}
                detail={s.ws.image}
                state={s.phase}
                icon={s.ws.icon}
                hue={s.ws.hue}
                started={s.started}
                progress={s.progress}
                facts={['2 vCPU', '4 GB', 'pve-01']}
                onopen={() => open(s)}
              >
                {#snippet actions()}
                  {#if s.phase === 'running'}
                    <Button size="sm" variant="ghost" icon="pause" onclick={() => setPhase(s, 'paused')}>Pause</Button>
                  {:else if s.phase === 'paused'}
                    <Button size="sm" variant="ghost" icon="play" onclick={() => setPhase(s, 'running')}>Resume</Button>
                  {/if}
                  <Button
                    size="sm"
                    variant="ghost"
                    icon="trash"
                    disabled={s.phase === 'stopping'}
                    onclick={() => {
                      ending = s;
                      endOpen = true;
                    }}>Delete</Button
                  >
                {/snippet}
              </SessionCard>
            </div>
          {/each}
        </div>
      </section>
    {/if}

    <section class="ws-section">
      <div class="ws-cat">
        <h2>Launch a workspace</h2>
        <Segmented value={cat} onchange={(v) => (cat = v)} items={cats.map((c) => ({ value: c, label: c }))} />
      </div>
      <div class="u-app-grid">
        {#each CATALOG.filter((w) => cat === 'All' || w.category === cat) as w (w.id)}
          <div animate:flip={{ duration: dur(220) }} in:fade={{ duration: dur(140) }}>
            <AppTile
              name={w.name}
              description={w.description}
              icon={w.icon}
              hue={w.hue}
              meta={sessions.some((s) => s.ws.id === w.id) ? 'Running' : undefined}
              onclick={(e) => {
                e.preventDefault();
                launch(w);
              }}
              href="#launch-{w.id}"
            />
          </div>
        {/each}
      </div>
    </section>
  {/if}
</AppFrame>

<ConfirmDialog
  bind:open={endOpen}
  title={ending ? `Delete ${ending.ws.name}?` : 'Delete session?'}
  description="The container is removed with everything in it. Files you did not save to a persistent profile are lost."
  confirmLabel="Delete session"
  tone="danger"
  onconfirm={() => {
    if (!ending) return;
    if (viewing?.id === ending.id) viewing = null;
    destroy(ending);
  }}
/>

<style>
  .ws-section + .ws-section {
    margin-top: var(--space-8);
  }
  .ws-section h2 {
    margin: 0 0 var(--space-4);
    font-size: 16px;
    font-weight: 600;
  }
  .ws-cat {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    margin-bottom: var(--space-4);
  }
  .ws-cat h2 {
    margin: 0;
  }
  .ws-sessions {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: var(--space-4);
  }
  .ws-view-head {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    margin-bottom: var(--space-4);
  }
  .ws-view-name {
    font-size: 15px;
    font-weight: 600;
  }
  .ws-view-img {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--ink-muted);
  }
  /* A stand-in desktop for the demo stream. */
  .ws-desktop {
    display: grid;
    place-items: center;
    background: radial-gradient(80% 60% at 30% 20%, hsl(var(--h) 55% 40% / 0.55), transparent 70%), linear-gradient(160deg, hsl(var(--h) 35% 16%), hsl(calc(var(--h) + 40) 30% 8%));
  }
  .ws-window {
    width: min(760px, 80%);
    border-radius: 10px;
    overflow: hidden;
    background: rgb(24 26 30 / 0.92);
    box-shadow: 0 30px 80px -20px rgb(0 0 0 / 0.8), inset 0 0 0 1px rgb(255 255 255 / 0.08);
  }
  .ws-window-bar {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: 34px;
    padding: 0 var(--space-3);
    background: rgb(255 255 255 / 0.05);
    color: rgb(255 255 255 / 0.7);
    font-size: 12px;
  }
  .ws-window-bar i {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: rgb(255 255 255 / 0.18);
  }
  .ws-window-bar span {
    margin-left: var(--space-2);
  }
  .ws-window-body {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-3);
    padding: calc(var(--space-12) + var(--space-8)) var(--space-6);
    color: rgb(255 255 255 / 0.6);
    font-size: 14px;
  }
</style>
