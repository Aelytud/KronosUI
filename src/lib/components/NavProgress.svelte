<script lang="ts">
  /**
   * The thin line at the top of the window while a page loads. It waits 120 ms before it
   * shows (fast changes stay quiet), trickles towards 90 % with ever smaller steps, then
   * runs to the end and fades when `active` turns false.
   */
  interface Props {
    active: boolean;
  }
  let { active }: Props = $props();

  let value = $state(0);
  let visible = $state(false);
  let done = $state(false);

  $effect(() => {
    if (active) {
      done = false;
      value = 0;
      let trickle: ReturnType<typeof setInterval> | undefined;
      const show = setTimeout(() => {
        visible = true;
        value = 0.12;
        trickle = setInterval(() => {
          value += (0.9 - value) * (0.08 + Math.random() * 0.1);
        }, 180);
      }, 120);
      return () => {
        clearTimeout(show);
        clearInterval(trickle);
      };
    }
    if (!visible) return;
    value = 1;
    done = true;
    const hide = setTimeout(() => {
      visible = false;
      done = false;
      value = 0;
    }, 420);
    return () => clearTimeout(hide);
  });
</script>

{#if visible}
  <div class={['u-navprog', done ? 'is-done' : ''].filter(Boolean).join(' ')} aria-hidden="true">
    <i style:transform="scaleX({value})"></i>
  </div>
{/if}
