<script lang="ts">
  import { flip } from 'svelte/animate';
  import { fade } from 'svelte/transition';
  import {
    AreaChart,
    Button,
    Dialog,
    EntityTile,
    Gauge,
    Panel,
    Segmented,
    StatTile,
    ThermostatDial,
    pushToast,
    reducedMotion,
    type RailIconName,
    type Tone
  } from '$lib';
  import AppFrame from '../../../demo/AppFrame.svelte';

  /*
   * A smart-home dashboard: rooms of lights and plugs, climate, sensors and
   * scenes. State lives in the page; toggles answer after a short delay as
   * a real bridge would.
   */
  const dur = (ms: number) => (reducedMotion() ? 0 : ms);

  interface Entity {
    id: string;
    name: string;
    icon: RailIconName;
    kind: 'toggle' | 'dimmer' | 'sensor';
    area: string;
    on: boolean;
    level: number;
    hue?: number;
    state?: string;
    tone?: Tone;
    trend?: number[];
    unavailable?: boolean;
  }
  const wave = (base: number, amp: number, n = 24) => Array.from({ length: n }, (_, i) => +(base + Math.sin(i / 3.2) * amp + (Math.random() - 0.5) * amp * 0.4).toFixed(1));

  const seed: (Omit<Entity, 'on' | 'level'> & { on?: boolean; level?: number })[] = [
    { id: 'l-living-ceil', name: 'Ceiling', icon: 'lightbulb', kind: 'dimmer', area: 'Living room', on: true, level: 72, hue: 38 },
    { id: 'l-living-floor', name: 'Floor lamp', icon: 'lightbulb', kind: 'dimmer', area: 'Living room', on: true, level: 40, hue: 28 },
    { id: 'l-living-strip', name: 'TV strip', icon: 'lightbulb', kind: 'dimmer', area: 'Living room', on: false, level: 100, hue: 262 },
    { id: 'p-living-tv', name: 'TV', icon: 'monitor', kind: 'toggle', area: 'Living room', on: true, hue: 210 },
    { id: 's-living-temp', name: 'Temperature', icon: 'thermometer', kind: 'sensor', area: 'Living room', state: '21.4 °C', trend: wave(21.2, 0.6) },
    { id: 's-living-hum', name: 'Humidity', icon: 'droplet', kind: 'sensor', area: 'Living room', state: '64 %', tone: 'warning', trend: wave(60, 4) },
    { id: 'l-kitchen', name: 'Counter', icon: 'lightbulb', kind: 'dimmer', area: 'Kitchen', on: false, level: 100, hue: 45 },
    { id: 'p-kitchen-coffee', name: 'Coffee machine', icon: 'cooking-pot', kind: 'toggle', area: 'Kitchen', on: false, hue: 24 },
    { id: 'f-kitchen', name: 'Extractor', icon: 'fan', kind: 'toggle', area: 'Kitchen', on: false, hue: 190 },
    { id: 's-kitchen-door', name: 'Back door', icon: 'door', kind: 'sensor', area: 'Kitchen', state: 'Closed' },
    { id: 'l-bed', name: 'Bedside', icon: 'lightbulb', kind: 'dimmer', area: 'Bedroom', on: false, level: 20, hue: 30 },
    { id: 'b-bed', name: 'Blinds', icon: 'blinds', kind: 'toggle', area: 'Bedroom', on: true, state: 'Open 80 %', hue: 200 },
    { id: 's-bed-temp', name: 'Temperature', icon: 'thermometer', kind: 'sensor', area: 'Bedroom', state: '19.1 °C', trend: wave(19, 0.5) },
    { id: 'sp-bed', name: 'Speaker', icon: 'speaker', kind: 'toggle', area: 'Bedroom', unavailable: true },
    { id: 'l-office', name: 'Desk lamp', icon: 'lightbulb', kind: 'dimmer', area: 'Office', on: true, level: 100, hue: 48 },
    { id: 'p-office-rack', name: 'Rack', icon: 'server', kind: 'toggle', area: 'Office', on: true, state: '186 W', hue: 150 },
    { id: 's-office-co2', name: 'CO₂', icon: 'activity', kind: 'sensor', area: 'Office', state: '1 140 ppm', tone: 'warning', trend: wave(1000, 120) }
  ];
  let entities = $state<Entity[]>(seed.map((e) => ({ ...e, on: e.on ?? false, level: e.level ?? 100 })));
  const areas = $derived([...new Set(entities.map((e) => e.area))]);
  let areaFilter = $state('all');
  const lightsOn = $derived(entities.filter((e) => e.icon === 'lightbulb' && e.on).length);

  let busy = $state<string[]>([]);
  // A bridge answers after a moment; the tile shows it is waiting.
  function confirm(id: string, label: string): void {
    busy = [...busy, id];
    setTimeout(() => (busy = busy.filter((b) => b !== id)), 450);
    void label;
  }

  /* Scenes */
  const scenes: { id: string; name: string; icon: RailIconName; hue: number; apply: () => void }[] = [
    { id: 'movie', name: 'Movie night', icon: 'play', hue: 262, apply: () => setLights({ 'l-living-ceil': 0, 'l-living-floor': 18, 'l-living-strip': 60 }) },
    { id: 'bright', name: 'Bright', icon: 'sun', hue: 48, apply: () => setLights({ 'l-living-ceil': 100, 'l-living-floor': 100, 'l-kitchen': 100 }) },
    { id: 'night', name: 'Good night', icon: 'moon', hue: 230, apply: () => setLights(Object.fromEntries(entities.filter((e) => e.icon === 'lightbulb').map((e) => [e.id, 0]))) },
    { id: 'away', name: 'Away', icon: 'lock', hue: 10, apply: () => setLights(Object.fromEntries(entities.filter((e) => e.kind !== 'sensor').map((e) => [e.id, 0]))) }
  ];
  let running = $state<string | null>(null);
  function setLights(map: Record<string, number>): void {
    for (const e of entities) {
      if (!(e.id in map)) continue;
      const v = map[e.id]!;
      e.on = v > 0;
      if (v > 0 && e.kind === 'dimmer') e.level = v;
    }
  }
  function runScene(s: (typeof scenes)[number]): void {
    running = s.id;
    setTimeout(() => {
      s.apply();
      running = null;
      pushToast({ title: `${s.name} is on`, tone: 'success' });
    }, 600);
  }

  /* Climate */
  let target = $state(21.5);
  let mode = $state<'heat' | 'cool' | 'auto' | 'off'>('heat');
  const current = 21.4;

  /* Energy */
  const hours = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`);
  const solar = hours.map((_, i) => Math.max(0, +(Math.sin(((i - 6) / 12) * Math.PI) * 3.4).toFixed(2)));
  const use = hours.map((_, i) => +(0.4 + (i > 6 && i < 9 ? 1.4 : 0) + (i > 17 && i < 22 ? 1.8 : 0) + Math.random() * 0.3).toFixed(2));

  let detail = $state<Entity | null>(null);
  let detailOpen = $state(false);
</script>

<svelte:head><title>Home · unyct</title></svelte:head>

<AppFrame title="Home" sub="{lightsOn} lights on">
  <section class="hm-scenes" aria-label="Scenes">
    {#each scenes as s (s.id)}
      <EntityTile name={s.name} icon={s.icon} kind="action" hue={s.hue} busy={running === s.id} onaction={() => runScene(s)} />
    {/each}
  </section>

  <div class="hm-grid">
    <div class="hm-rooms">
      <div class="hm-filter">
        <Segmented value={areaFilter} onchange={(v) => (areaFilter = v)} items={[{ value: 'all', label: 'All rooms' }, ...areas.map((a) => ({ value: a, label: a }))]} />
      </div>
      {#each areas.filter((a) => areaFilter === 'all' || a === areaFilter) as a (a)}
        <section class="hm-room" animate:flip={{ duration: dur(240) }} in:fade={{ duration: dur(160) }}>
          <header>
            <h2>{a}</h2>
            {#if entities.some((e) => e.area === a && e.icon === 'lightbulb')}
              <Button
                size="sm"
                variant="ghost"
                onclick={() => {
                  const ls = entities.filter((e) => e.area === a && e.icon === 'lightbulb');
                  const anyOn = ls.some((l) => l.on);
                  ls.forEach((l) => (l.on = !anyOn));
                }}
              >
                {entities.some((e) => e.area === a && e.icon === 'lightbulb' && e.on) ? 'All lights off' : 'All lights on'}
              </Button>
            {/if}
          </header>
          <div class="hm-tiles">
            {#each entities.filter((e) => e.area === a) as e (e.id)}
              <EntityTile
                name={e.name}
                icon={e.icon}
                kind={e.kind}
                bind:on={e.on}
                bind:level={e.level}
                hue={e.hue}
                state={e.state}
                tone={e.tone}
                trend={e.trend}
                unavailable={e.unavailable}
                busy={busy.includes(e.id)}
                ontoggle={() => confirm(e.id, e.name)}
                onopen={e.kind === 'sensor' || e.kind === 'dimmer'
                  ? () => {
                      detail = e;
                      detailOpen = true;
                    }
                  : undefined}
              />
            {/each}
          </div>
        </section>
      {/each}
    </div>

    <aside class="hm-side">
      <Panel title="Climate" aside="Living room">
        <div class="hm-thermo">
          <ThermostatDial bind:target {current} {mode} action={mode === 'heat' && target > current ? 'Heating' : mode === 'off' ? undefined : 'Idle'} size={220} />
          <Segmented
            value={mode}
            onchange={(v) => (mode = v as typeof mode)}
            items={[
              { value: 'heat', label: 'Heat' },
              { value: 'cool', label: 'Cool' },
              { value: 'auto', label: 'Auto' },
              { value: 'off', label: 'Off' }
            ]}
          />
        </div>
      </Panel>
      <div class="hm-stats">
        <StatTile label="Using now" icon="zap" value="1.84" unit="kW" sub="Rack 186 W" trend={use} />
        <StatTile label="Battery" icon="battery" value="78" unit="%" sub="Charging from solar" fill={0.78} />
      </div>
      <Panel title="Air quality" aside="Office">
        <div class="hm-gauges">
          <Gauge value={1140} min={400} max={2000} unit="ppm" label="CO₂" size={108} warnAt={0.4} dangerAt={0.75} />
          <Gauge value={64} unit="%" label="Humidity" size={108} warnAt={0.6} dangerAt={0.75} />
        </div>
      </Panel>
    </aside>
  </div>

  <Panel title="Energy today" aside="kWh per hour">
    <AreaChart
      label="Solar production and use"
      series={[
        { name: 'Solar', data: solar },
        { name: 'Use', data: use }
      ]}
      labels={hours}
      unit="kWh"
      height={220}
    />
  </Panel>
</AppFrame>

<Dialog bind:open={detailOpen} title={detail ? `${detail.name} · ${detail.area}` : ''} maxWidth="520px">
  {#if detail?.trend}
    <AreaChart label={detail.name} series={[{ name: detail.name, data: detail.trend }]} labels={hours} height={200} />
  {:else if detail?.kind === 'dimmer'}
    <div class="hm-detail">
      <EntityTile name={detail.name} icon={detail.icon} kind="dimmer" bind:on={detail.on} bind:level={detail.level} hue={detail.hue} />
      <p>Drag the bar or use the arrow keys to set the brightness.</p>
    </div>
  {/if}
</Dialog>

<style>
  .hm-scenes {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-3);
    margin-bottom: var(--space-6);
  }
  .hm-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 320px;
    gap: var(--space-6);
    align-items: start;
    margin-bottom: var(--space-6);
  }
  .hm-filter {
    margin-bottom: var(--space-5);
  }
  .hm-rooms {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
  }
  .hm-room header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--space-3);
  }
  .hm-room h2 {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
  }
  .hm-tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: var(--space-3);
  }
  .hm-side {
    position: sticky;
    top: 76px;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .hm-thermo {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-4);
  }
  .hm-stats {
    display: grid;
    gap: var(--space-3);
  }
  .hm-gauges {
    display: flex;
    justify-content: space-around;
  }
  .hm-detail p {
    margin: var(--space-3) 0 0;
    font-size: 13px;
    color: var(--ink-muted);
  }
  @media (max-width: 1100px) {
    .hm-grid {
      grid-template-columns: 1fr;
    }
    .hm-side {
      position: static;
    }
    .hm-scenes {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
