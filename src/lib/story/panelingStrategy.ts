export const PANELING_STRATEGY_VALUES = ["shot_based", "sequence_based"] as const;

export type PanelingStrategy = (typeof PANELING_STRATEGY_VALUES)[number];

export const DEFAULT_PANELING_STRATEGY: PanelingStrategy = "shot_based";

export const PANELING_STRATEGY_OPTIONS = [
    {
        value: "shot_based",
        label: "镜头式分镜",
        description: "较短单 panel 时长，通常 2-3 秒，默认不要求 panel 内镜头时间轴。",
    },
    {
        value: "sequence_based",
        label: "段落式分镜",
        description: "较长单 panel 时长，通常 10-15 秒，默认要求 panel 内 shot timeline 与约 1 秒 phase。",
    },
] as const satisfies ReadonlyArray<{
    value: PanelingStrategy;
    label: string;
    description: string;
}>;

export const PANELING_STRATEGY_SELECT_OPTIONS = PANELING_STRATEGY_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    description: option.description,
}));

export function getPanelingStrategyLabel(value: PanelingStrategy | null | undefined): string {
    return PANELING_STRATEGY_OPTIONS.find((option) => option.value === value)?.label
        ?? PANELING_STRATEGY_OPTIONS[0].label;
}

export function getPanelingStrategyDescription(value: PanelingStrategy | null | undefined): string {
    return PANELING_STRATEGY_OPTIONS.find((option) => option.value === value)?.description
        ?? PANELING_STRATEGY_OPTIONS[0].description;
}
