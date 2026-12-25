# Reveal

Fields that only sometimes apply. They open and close in height, and what stands below glides along instead of jumping.

```svelte
<Reveal when={hasPort}><Input label="External port" bind:value={port} /></Reveal>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `when` (required) | `unknown` | – | Shown while truthy. |
| `children` (required) | `Snippet` | – | Several fields keep the gap of the stack around them. |

It belongs into a flex column, whose gap it takes along. On an element of your own use the transition directly: `<div transition:reveal>`. With reduced motion it switches at once. For one of several contents in the same place use [Swap](Swap.md).
