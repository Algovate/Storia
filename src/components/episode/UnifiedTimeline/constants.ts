export const MOOD_LABELS: Record<string, { label: string; tooltip: string }> = {
    tense: { label: "紧张", tooltip: "High tension, suspenseful" },
    epic: { label: "史诗", tooltip: "Grand, heroic, orchestral" },
    calm: { label: "平静", tooltip: "Peaceful, serene, ambient" },
    sad: { label: "悲伤", tooltip: "Melancholic, emotional" },
    mysterious: { label: "神秘", tooltip: "Eerie, unknown, dark" },
    happy: { label: "欢快", tooltip: "Upbeat, energetic, positive" },
    action: { label: "动作", tooltip: "Fast-paced, high energy" },
    suspense: { label: "悬疑", tooltip: "Uncertainty, anticipation" },
};

export const MOOD_COLORS: Record<string, string> = {
    tense: "bg-rose-200/80 text-rose-700 hover:bg-rose-300",
    epic: "bg-amber-200/80 text-amber-700 hover:bg-amber-300",
    calm: "bg-blue-200/80 text-blue-700 hover:bg-blue-300",
    sad: "bg-slate-200/80 text-slate-700 hover:bg-slate-300",
    mysterious: "bg-zinc-200/80 text-zinc-700 hover:bg-zinc-300",
};

export const MIN_SEGMENT_WIDTH = 60;
export const MIN_PANEL_WIDTH = 140;
export const LANE_HEIGHT = 160;
export const CONNECTOR_Y = 100;

