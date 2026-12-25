<script lang="ts">
  import { ASCII_STYLES, AsciiBackdrop, AsciiLayer, DitherImage, PageGround } from '$lib';
  import Case from '../../../../demo/gallery/Case.svelte';
  import Spec from '../../../../demo/gallery/Spec.svelte';
</script>

<Spec name="AsciiLayer">{#each ASCII_STYLES as s (s.id)}<Case label={s.id} w={300}><div class="box"><AsciiLayer variant={s.id} /></div></Case>{/each}</Spec>
<Spec name="AsciiBackdrop">{#each ['plasma', 'waves', 'rain', 'orbit'] as const as v (v)}<Case label={v} w={300}><div class="box"><AsciiBackdrop variant={v} /></div></Case>{/each}</Spec>
<Spec name="PageGround"><Case label="calm" w={300}><div class="box"><PageGround variant="contours" calm><span></span></PageGround></div></Case></Spec>
<Spec name="DitherImage"><Case label="default" w={300}><div class="box"><DitherImage /></div></Case></Spec>

<style>
  .box { position: relative; height: 170px; overflow: hidden; border-radius: var(--radius-md); background: var(--bg-000); box-shadow: inset 0 0 0 1px var(--line); }
</style>
