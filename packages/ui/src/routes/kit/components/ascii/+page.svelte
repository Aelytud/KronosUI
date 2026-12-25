<script lang="ts">
  import { ASCII_STYLES, AsciiBackdrop, AsciiField, AsciiLayer, DitherImage } from '$lib';
  import Case from '../../../../demo/gallery/Case.svelte';
  import Spec from '../../../../demo/gallery/Spec.svelte';
</script>

<Spec name="AsciiLayer">{#each ASCII_STYLES as s (s.id)}<Case label={s.id} w={300}><div class="box"><AsciiLayer variant={s.id} /></div></Case>{/each}</Spec>
<Spec name="AsciiBackdrop">{#each ['plasma', 'waves', 'rain', 'terrain', 'orbit'] as const as v (v)}<Case label={v} w={300}><div class="box"><AsciiBackdrop variant={v} /></div></Case>{/each}</Spec>
<Spec name="AsciiField">{#each ['contours', 'dither', 'flow', 'waves', 'grain'] as const as p (p)}<Case label={p} w={300}><div class="box"><AsciiField pattern={p} opacity={0.4} /></div></Case>{/each}</Spec>
<Spec name="DitherImage"><Case label="default" w={300}><div class="box"><DitherImage /></div></Case></Spec>

<style>
  .box { position: relative; height: 170px; overflow: hidden; border-radius: var(--radius-md); background: var(--bg-000); box-shadow: inset 0 0 0 1px var(--line); }
</style>
