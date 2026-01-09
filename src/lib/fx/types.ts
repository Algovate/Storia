/**
 * FX (Visual Effects) Configuration Types
 * Used for comic-style visual effects rendering
 */

export type FxType = "speed_lines" | "impact_burst" | "explosion" | "energy_glow";
export type FxDirection = "forward" | "backward" | "left" | "right";

export interface FxConfig {
    type: FxType;
    strength: number; // 0.0 to 1.0
    direction?: FxDirection;
}

export const FX_TYPES: ReadonlyArray<{ value: FxType; label: string }> = [
    { value: "speed_lines", label: "速度线" },
    { value: "impact_burst", label: "冲击波" },
    { value: "explosion", label: "爆炸" },
    { value: "energy_glow", label: "能量光晕" },
] as const;

export const FX_DIRECTIONS: ReadonlyArray<{ value: FxDirection; label: string }> = [
    { value: "forward", label: "前进" },
    { value: "backward", label: "后退" },
    { value: "left", label: "向左" },
    { value: "right", label: "向右" },
] as const;

export const DEFAULT_FX_CONFIG: FxConfig = {
    type: "impact_burst",
    strength: 0.7,
    direction: "forward",
} as const;
