import type { Page } from "@/types";

/** Merges a change into one row of a cached page. */
export function patchRow<T extends { id: string }>(page: Page<T> | undefined, change: Partial<T> & { id: string }, extra: Partial<T> = {}): Page<T> | undefined {
  return page && { ...page, data: page.data.map((row) => (row.id === change.id ? { ...row, ...change, ...extra } : row)) };
}

export function removeRow<T extends { id: string }>(page: Page<T> | undefined, id: string): Page<T> | undefined {
  if (!page) return page;
  const data = page.data.filter((row) => row.id !== id);
  return { data, pageInfo: { ...page.pageInfo, total: page.pageInfo.total - (page.data.length - data.length) } };
}
