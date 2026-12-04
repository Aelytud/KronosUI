<script lang="ts">
  import type { FileDropItem } from '../platform/types.js';
  import Icon from './Icon.svelte';
  import Status from './Status.svelte';

  interface Props {
    label?: string;
    title?: string;
    hint?: string;
    accept?: string;
    multiple?: boolean;
    files?: FileDropItem[];
    onfiles?: (files: File[]) => void;
  }

  let {
    label,
    title = 'Drop files here or',
    hint = 'YAML, JSON, or archives up to 10 MB',
    accept,
    multiple = true,
    files = [],
    onfiles
  }: Props = $props();

  let dragging = $state(false);

  function emitFiles(list: FileList | null): void {
    if (!list || list.length === 0) return;
    onfiles?.(Array.from(list));
  }

  function handleDrop(event: DragEvent): void {
    event.preventDefault();
    dragging = false;
    emitFiles(event.dataTransfer?.files ?? null);
  }
</script>

<div class="u-field">
  {#if label}
    <span class="u-field-label">{label}</span>
  {/if}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class={['u-drop', dragging ? 'is-over' : ''].filter(Boolean).join(' ')}
    ondragover={(e) => {
      e.preventDefault();
      dragging = true;
    }}
    ondragleave={() => (dragging = false)}
    ondrop={handleDrop}
  >
    <input
      type="file"
      {accept}
      {multiple}
      aria-label={label ?? 'Upload files'}
      onchange={(e) => emitFiles((e.currentTarget as HTMLInputElement).files)}
    />
    <Icon name="plus" />
    <div>
      <span class="u-drop-strong">{title}</span>{' '}
      <span class="u-drop-link">browse</span>
    </div>
    {#if hint}
      <div class="u-drop-hint">{hint}</div>
    {/if}
  </div>

  {#if files.length > 0}
    <ul class="u-files">
      {#each files as file (file.name)}
        <li class="u-file">
          <div class="u-file-row">
            <span class="u-file-name">{file.name}</span>
            {#if file.size}
              <span class="u-file-meta u-muted">{file.size}</span>
            {/if}
            {#if file.state}
              <Status tone={file.tone}>{file.state}</Status>
            {/if}
          </div>
          {#if file.progress !== undefined && file.progress < 100}
            <div class="u-progress-track">
              <div class="u-progress-fill is-live" style:width="{file.progress}%"></div>
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</div>
