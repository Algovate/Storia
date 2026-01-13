/**
 * Item category definitions and utilities
 */

export const ITEM_CATEGORY_LABELS: Record<string, string> = {
    weapon: "武器",
    prop: "道具",
    decoration: "装饰",
    tool: "工具",
    creature: "生物",
    other: "其他",
} as const;

/**
 * Get the Chinese label for an item category
 */
export function getItemCategoryLabel(category: string | null | undefined): string {
    if (!category) return "其他";
    return ITEM_CATEGORY_LABELS[category] || category;
}
