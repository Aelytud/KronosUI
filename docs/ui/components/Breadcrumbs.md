# Breadcrumbs

Path of the current page in the top bar. Each item can link back up; the last one is the page itself and is not a link.

```svelte
<script>
  import { Breadcrumbs } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` (required) | `BreadcrumbItem[]` | – |  |
