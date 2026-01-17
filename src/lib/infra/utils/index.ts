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

// Re-export async utilities
export * from './async';

// Note: fileUtils is server-only and not re-exported here to avoid client-side imports
// Import directly from './fileUtils' if you need it server-side

// Re-export item categories
export * from './itemCategories';

// Re-export media detection
export * from './mediaDetection';
