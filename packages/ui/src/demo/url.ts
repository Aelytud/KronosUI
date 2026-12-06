import { goto } from '$app/navigation';
import { page } from '$app/state';

/** Read a selection from the query string (?device=…), so it survives reloads and can be linked. */
export function param(name: string): string | null {
  return page.url.searchParams.get(name);
}

export function setParam(name: string, value: string | number | null): void {
  const url = new URL(page.url);
  if (value === null || value === '') url.searchParams.delete(name);
  else url.searchParams.set(name, String(value));
  void goto(url, { replaceState: true, keepFocus: true, noScroll: true });
}
