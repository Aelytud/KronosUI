<script lang="ts">
  import { ApiError, LoginPage, Session, type ApiClient } from '$lib';
  /* The sign-in page with every method. `?only=sso` or `?only=local` shows one. */
  import { page } from '$app/state';
  const only = $derived(page.url.searchParams.get('only'));
  const api = {
    get: () => Promise.resolve({ methods: [
      ...(only === 'local' ? [] : [{ kind: 'oidc', displayName: 'Kronos account', loginUrl: '#' }]),
      ...(only === 'sso' ? [] : [{ kind: 'local' }])
    ] }),
    post: () => new Promise((_, fail) => setTimeout(() => fail(new ApiError({ status: 401, code: 'unauthorized' })), 600))
  } as unknown as ApiClient;
</script>

<LoginPage session={new Session(api)} appName="Kronos" tagline="Machines, files and people" />
