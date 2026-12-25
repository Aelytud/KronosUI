# Swap

One place that shows one of several things, such as the fields that belong to a chosen segment. When `key` changes, the new content is there at once and fades in while the height glides from the old one to the new one.

```svelte
<Segmented {items} bind:value={source} />
<Swap key={source}>
  {#if source === 'game'}…{:else}…{/if}
</Swap>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `key` (required) | `unknown` | – | What decides about the content. |
| `children` (required) | `Snippet` | – | Keeps the gap of the stack around it. |

For something that only comes and goes use [Reveal](Reveal.md).
