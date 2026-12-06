<script lang="ts">
  import { Select } from '$lib';
  import { db, savePrefs } from './store.svelte.js';
</script>

<Select
  value={db.zoneId}
  placeholder={db.zoneId}
  mono
  onchange={(v) => {
    db.zoneId = v;
    savePrefs();
  }}
  options={db.zones.length ? db.zones.map((z) => ({ value: z.id, label: z.name, hint: z.plan })) : [{ value: db.zoneId, label: db.zoneId }]}
/>
