<script lang="ts" module>
  // One lookup per address and size for the whole page: avatars in the top bar, the menu and
  // the account page share it, and a miss (no Gravatar) is remembered so it is not retried.
  const hashes = new Map<string, Promise<string>>();
  const missing = new Set<string>();

  function sha256(text: string): Promise<string> {
    let p = hashes.get(text);
    if (!p) {
      p = crypto.subtle
        .digest('SHA-256', new TextEncoder().encode(text))
        .then((buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join(''));
      hashes.set(text, p);
    }
    return p;
  }
</script>

<script lang="ts">
  /**
   * A person: their picture when there is one, initials in a ringed circle until it loads
   * and when there is none. With an `email` the picture comes from Gravatar by default
   * (`gravatar={false}` turns that off); `src` sets one directly.
   */
  interface Props {
    /** Name to derive initials and the accessible label from. */
    name: string;
    /** Override the derived initials (max two letters). */
    initials?: string;
    /** Looks the picture up on Gravatar. */
    email?: string;
    /** Picture URL; wins over Gravatar. */
    src?: string;
    gravatar?: boolean;
    size?: number;
    class?: string;
  }

  let { name, initials, email, src, gravatar = true, size = 32, class: className = '' }: Props = $props();

  const letters = $derived.by(() => {
    if (initials) return initials.slice(0, 2).toUpperCase();
    const parts = name.trim().split(/[\s._-]+/).filter(Boolean);
    if (parts.length > 1) return (parts[0]![0]! + parts.at(-1)![0]!).toUpperCase();
    return (parts[0] ?? '?').slice(0, 1).toUpperCase();
  });

  let url = $state<string | null>(null);
  let loaded = $state(false);

  $effect(() => {
    loaded = false;
    if (src) {
      url = src;
      return;
    }
    url = null;
    const key = email?.trim().toLowerCase();
    if (!gravatar || !key || typeof crypto === 'undefined' || !crypto.subtle || missing.has(key)) return;
    let alive = true;
    // Twice the size for sharp edges on high-density screens; d=404 so a missing picture
    // fails the load and the initials stay, instead of a generic silhouette.
    const px = Math.min(512, Math.round(size * 2));
    void sha256(key).then((h) => {
      if (alive) url = `https://gravatar.com/avatar/${h}?s=${px}&d=404`;
    });
    return () => {
      alive = false;
    };
  });

  function failed(): void {
    const key = email?.trim().toLowerCase();
    if (key && !src) missing.add(key);
    url = null;
  }
</script>

<span
  class={['u-avatar', loaded ? 'has-img' : '', className].filter(Boolean).join(' ')}
  style:--av-size="{size}px"
  role="img"
  aria-label={name}
>
  <span class="u-avatar-letters" aria-hidden="true">{letters}</span>
  {#if url}
    <img class="u-avatar-img" src={url} alt="" draggable="false" referrerpolicy="no-referrer" onload={() => (loaded = true)} onerror={failed} />
  {/if}
</span>
