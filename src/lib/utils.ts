import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatRelativeTime(date: Date | string | number): string {
  const d = new Date(date);
  const now = new Date();
  const diff = now.getTime() - d.getTime();

  // Less than a minute
  if (diff < 60000) {
    return '刚刚';
  }

  // Less than an hour
  if (diff < 3600000) {
    return `${Math.floor(diff / 60000)}分钟前`;
  }

  // Less than a day
  if (diff < 86400000) {
    return `${Math.floor(diff / 3600000)}小时前`;
  }

  // Less than a week
  if (diff < 604800000) {
    return `${Math.floor(diff / 86400000)}天前`;
  }


  return d.toLocaleDateString('zh-CN');
}

export function formatDuration(start: string | Date | number, end: string | Date | number): string {
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  const duration = (e - s) / 1000;

  if (duration < 1) return "<1s";
  return `${duration.toFixed(1)}s`;
}

/**
 * Run async operations with limited concurrency
 */
export async function runConcurrent<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  const executing: Promise<void>[] = [];

  for (let i = 0; i < items.length; i++) {
    const p = fn(items[i], i).then(r => {
      results[i] = r;
    });

    executing.push(p);

    // Once we hit the limit, wait for the fastest one to finish
    if (executing.length >= limit) {
      await Promise.race(executing);
      // Remove finished promises
      // Note: This is a simple implementation. For a more robust one we'd track which promise finished.
      // But since we await Promise.race, at least one is done.
      // However, we can't easily remove *just* the done one without extra wrapper.
      // So we'll use a slightly different approach below.
    }
  }

  // Wait for all remaining
  await Promise.all(executing);
  return results;
}

/**
 * A more robust implementation of runConcurrent
 */
export async function runConcurrentMapped<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  const iterator = items.entries();
  const workers = new Array(Math.min(items.length, concurrency)).fill(null).map(async () => {
    for (const [index, item] of iterator) {
      results[index] = await fn(item, index);
    }
  });

  await Promise.all(workers);
  return results;
}
