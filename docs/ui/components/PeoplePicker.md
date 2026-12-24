# PeoplePicker

Several people, searched by name or username, with their pictures. `userOptions()` turns the directory of the app into its options.

```svelte
<script>
  import { PeoplePicker } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `options` (required) | `ComboOption[]` | – |  |
| `value` | `string[]` | `[]` |  |
| `label` | `string` | – |  |
| `hint` | `string` | – |  |
| `placeholder` | `string` | `'Name or username'` |  |
| `allowCustom` | `boolean` | `false` | Accept names that are not in the list, for when there is no directory. |
| `disabled` | `boolean` | `false` |  |
| `onchange` | `(value: string[]) => void` | – |  |
