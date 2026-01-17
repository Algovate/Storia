/**
 * Item category definitions and utilities
 */

export const ITEM_CATEGORY_LABELS: Record<string, string> = {
    // 本地物品类别
    weapon: "武器",
    prop: "道具",
    decoration: "装饰",
    tool: "工具",
    creature: "生物",
    other: "其他",

    // AI 解析出来的物品类型（统一用中文展示）
    vehicle: "载具",
    electronics: "电子设备",
    key_item: "关键物品",
    clothing: "服装",
    furniture: "家具",
} as const;

/**
 * Get the Chinese label for an item category
 */
export function getItemCategoryLabel(category: string | null | undefined): string {
    if (!category) return "其他";

    // 先尝试使用小写形式匹配，兼容 KEY_ITEM / VEHICLE 等大写值
    const normalizedKey = category.toLowerCase();
    return ITEM_CATEGORY_LABELS[normalizedKey] || ITEM_CATEGORY_LABELS[category] || category;
}
