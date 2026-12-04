<script lang="ts">
  interface Props {
    value: string | number;
    unit?: string;
  }

  let { value, unit }: Props = $props();
</script>

<span class="u-num">
  {value}{#if unit}&#160;<span class="u-unit">{unit}</span>{/if}
</span>
