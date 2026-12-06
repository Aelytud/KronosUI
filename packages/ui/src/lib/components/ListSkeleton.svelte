<script lang="ts">
  /**
   * Placeholder rows for a list that has not loaded: a title, an optional
   * second line and a value on the right, separated like the real rows.
   */
  interface Props {
    rows?: number;
    /** Second, muted line under each title. */
    sub?: boolean;
    /** A value at the right end of each row. */
    value?: boolean;
    /** A square icon slot at the start. */
    icon?: boolean;
  }

  let { rows = 4, sub = true, value = true, icon = false }: Props = $props();
  const TITLE = [46, 62, 38, 54, 42, 58];
  const SUB = [34, 26, 40, 30, 22, 36];
</script>

<ul class="u-lskel" aria-hidden="true">
  {#each Array(rows) as _, i}
    <li style:--d="{i * 45}ms">
      {#if icon}<span class="u-skel u-lskel-icon" style:--d="{i * 45}ms"></span>{/if}
      <span class="u-lskel-text">
        <span class="u-skel is-text" style:width="{TITLE[i % TITLE.length]}%" style:--d="{i * 45}ms"></span>
        {#if sub}<span class="u-skel is-text is-sub" style:width="{SUB[i % SUB.length]}%" style:--d="{i * 45}ms"></span>{/if}
      </span>
      {#if value}<span class="u-skel is-text u-lskel-value" style:--d="{i * 45}ms"></span>{/if}
    </li>
  {/each}
</ul>
