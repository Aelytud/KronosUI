<script lang="ts">
  import { ErrorState, PageHeader, PageLayout, Skeleton, errorMessage } from '@aelytud/kronos-ui';
  import { greetingApi } from '$lib/api/greeting.js';
  import type { GreetingResponse } from '$lib/types/greeting.js';

  let greeting = $state<GreetingResponse | null>(null);
  let error = $state<string | null>(null);

  async function load(): Promise<void> {
    error = null;
    try {
      greeting = await greetingApi.get();
    } catch (err) {
      error = errorMessage(err);
    }
  }

  $effect(() => {
    void load();
  });
</script>

<PageLayout>
  {#snippet header()}
    <PageHeader title="{{app_title}}" description="{{description}}" />
  {/snippet}

  {#if error}
    <ErrorState title="Could not load the greeting" description={error} onretry={() => void load()} />
  {:else if greeting}
    <p>{greeting.message}</p>
  {:else}
    <Skeleton />
  {/if}
</PageLayout>
