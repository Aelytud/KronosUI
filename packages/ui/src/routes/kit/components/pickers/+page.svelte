<script lang="ts">
  import {
    BRAND_ICONS, BrandIconPicker, Calendar, CodeBlock, CodeEditor, ColorPicker, CronInput, DatePicker, DateRangePicker, DiffView, KeyValueEditor,
    TimePicker, TimeRangePicker, type KeyValueRow
  } from '$lib';
  import Case from '../../../../demo/gallery/Case.svelte';
  import Spec from '../../../../demo/gallery/Spec.svelte';
  import { LONG } from '../../../../demo/gallery/data.js';

  const today = new Date(2026, 11, 24);
  const RANGES = [{ value: '1h', label: 'Last hour', short: '1 h' }, { value: '24h', label: 'Last 24 hours', short: '24 h' }, { value: '7d', label: 'Last 7 days', short: '7 d' }];
  let env = $state<KeyValueRow[]>([
    { key: 'SERVER_JARFILE', value: 'server.jar', fixedKey: true, description: 'The file it starts' },
    { key: 'RCON_PASSWORD', value: 'example', secret: true },
    { key: 'MAX_PLAYERS', value: '20' },
    { key: 'A_VERY_LONG_VARIABLE_NAME_THAT_GOES_ON', value: LONG }
  ]);
  const before = 'server:\n  port: 25565\n  motd: "Welcome"\n  # comment\n  whitelist: true\nworld:\n  seed: 12345\n  difficulty: normal';
  let code = $state(before.replace('normal', 'hard').replace('  # comment\n', ''));
  /* kronos-lint-disable-next-line */
  const [warm, cool] = ['#ffb46b', '#4797ff'];
</script>

<Spec name="Calendar">
  <Case label="one day"><Calendar value={new Date(2026, 11, 12)} {today} /></Case>
  <Case label="limits"><Calendar value={null} {today} min={new Date(2026, 11, 8)} max={new Date(2026, 11, 28)} /></Case>
  <Case label="range"><Calendar range={[new Date(2026, 11, 9), new Date(2026, 11, 18)]} {today} /></Case>
  <Case label="read-only, wide" w={360}><Calendar readonly wide value={null} {today} /></Case>
  <Case label="hover" force="hover"><Calendar value={new Date(2026, 11, 12)} {today} /></Case>
</Spec>
<Spec name="DatePicker">
  <Case label="empty" w={240}><DatePicker label="Expires" {today} /></Case>
  <Case label="chosen" w={240}><DatePicker label="Expires" {today} value={new Date(2026, 11, 31)} hint="At midnight" /></Case>
  <Case label="error" w={240}><DatePicker label="Expires" {today} error="Choose a day." /></Case>
</Spec>
<Spec name="TimePicker"><Case label="default" w={240}><TimePicker label="Starts" value="03:30" hint="Every night" /></Case><Case label="step 5" w={240}><TimePicker label="Starts" value="03:05" step={5} /></Case></Spec>
<Spec name="DateRangePicker"><Case label="aligned left"><DateRangePicker {today} align="start" /></Case><Case label="aligned right"><DateRangePicker {today} /></Case></Spec>
<Spec name="TimeRangePicker"><Case label="default"><TimeRangePicker options={RANGES} value="24h" onrefresh={() => {}} /></Case><Case label="refreshing"><TimeRangePicker options={RANGES} value="1h" refresh={10} refreshing onrefresh={() => {}} /></Case><Case label="without refresh"><TimeRangePicker options={RANGES} value="7d" refreshOptions={false} /></Case></Spec>
<Spec name="CronInput"><Case label="preset" w={420}><CronInput label="Schedule" value="0 3 * * *" /></Case><Case label="custom" w={420}><CronInput label="Schedule" value="*/7 2-4 * * 1,3" /></Case><Case label="wrong" w={320}><CronInput label="Schedule" value="every day" /></Case></Spec>
<Spec name="ColorPicker"><Case label="default"><ColorPicker value={warm} /></Case><Case label="disabled"><ColorPicker value={cool} disabled /></Case></Spec>
<Spec name="BrandIconPicker"><Case label="automatic" w={420}><BrandIconPicker automatic={BRAND_ICONS[5]} /></Case><Case label="chosen, narrow" w={280}><BrandIconPicker value={BRAND_ICONS[2]!.slug} /></Case></Spec>
<Spec name="KeyValueEditor"><Case label="default" full><KeyValueEditor bind:rows={env} /></Case><Case label="empty" w={420}><KeyValueEditor rows={[]} /></Case><Case label="disabled, narrow" w={320}><KeyValueEditor rows={env} disabled /></Case></Spec>
<Spec name="CodeEditor"><Case label="with an error line" full><CodeEditor bind:value={code} language="yaml" height="200px" errorLines={[6]} label="Settings" /></Case><Case label="read-only" w={420}><CodeEditor value={'{\n  "name": "gitlab"\n}'} language="json" height="120px" readonly /></Case><Case label="empty" w={420}><CodeEditor value="" height="120px" /></Case></Spec>
<Spec name="CodeBlock"><Case label="short" w={420}><CodeBlock code="kubectl get pods" /></Case><Case label="long, labelled" w={420}><CodeBlock label="Terminal" code={`curl -fsSL https://example.org/install.sh | sh -s -- --with-a-long-option="${LONG}"\nsecond line`} /></Case></Spec>
<Spec name="DiffView"><Case label="changed" full><DiffView {before} after={code} beforeLabel="Saved" afterLabel="Yours" /></Case><Case label="the same" w={420}><DiffView {before} after={before} /></Case></Spec>
