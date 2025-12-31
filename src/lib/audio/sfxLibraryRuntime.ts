import fs from "fs";
import path from "path";
import { EnhancedSoundEffect } from "./sfxCategories";
import sfxDataRaw from "./data/sfxData.json";

const STATIC_SFX_LIBRARY: EnhancedSoundEffect[] = sfxDataRaw as EnhancedSoundEffect[];
const RUNTIME_SFX_PATH = path.join(process.cwd(), "public/sfx/sfxData.json");
const FALLBACK_SFX_PATH = path.join(process.cwd(), "src/lib/audio/data/sfxData.json");

const TYPE_TO_ID_MAP: Record<string, string> = {
    impact: "impact_hit_boom",
    explosion: "impact_explosion_large",
    thud: "impact_hit_thud",
    crash: "impact_crash_metal",
    bang: "impact_hit_bang",
    punch: "impact_punch_heavy",
    whoosh: "trans_whoosh_fast",
    swoosh: "trans_swoosh",
    footstep: "foley_footsteps_walk",
    door: "foley_door_open",
    glass: "foley_glass_break",
    metal: "foley_metal_clang",
    splash: "env_water_splash",
    wind: "env_wind_strong",
    fire: "env_fire_crackle",
    water: "env_water_stream",
    electric: "env_thunder_crack",
    rain: "env_rain_heavy",
    click: "ui_click",
    pop: "emotion_comedy_pop",
};

function readSfxFile(filePath: string): EnhancedSoundEffect[] | null {
    try {
        if (!fs.existsSync(filePath)) return null;
        const raw = fs.readFileSync(filePath, "utf-8");
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? (parsed as EnhancedSoundEffect[]) : null;
    } catch (error) {
        console.warn(`[SFX Runtime] Failed to read ${filePath}:`, error);
        return null;
    }
}

export function loadRuntimeSfxLibrary(): EnhancedSoundEffect[] {
    const runtime = readSfxFile(RUNTIME_SFX_PATH);
    if (runtime) return runtime;

    const fallback = readSfxFile(FALLBACK_SFX_PATH);
    if (fallback) return fallback;

    return STATIC_SFX_LIBRARY;
}

function searchInList(list: EnhancedSoundEffect[], query: string): EnhancedSoundEffect[] {
    const q = query.toLowerCase().trim();
    if (!q) return list;
    return list.filter(sfx =>
        sfx.name.toLowerCase().includes(q) ||
        sfx.nameEn?.toLowerCase().includes(q) ||
        sfx.tags?.some(tag => tag.toLowerCase().includes(q)) ||
        sfx.description?.toLowerCase().includes(q) ||
        sfx.id.toLowerCase().includes(q)
    );
}

export function getRuntimeSfxById(id: string): EnhancedSoundEffect | undefined {
    return loadRuntimeSfxLibrary().find(sfx => sfx.id === id);
}

export function getRuntimeCandidatesByType(type: string): EnhancedSoundEffect[] {
    const list = loadRuntimeSfxLibrary();
    const candidates: EnhancedSoundEffect[] = [];

    const libraryId = TYPE_TO_ID_MAP[type.toLowerCase()];
    if (libraryId) {
        const exact = list.find(sfx => sfx.id === libraryId);
        if (exact) candidates.push(exact);
    }

    const others = searchInList(list, type).filter(s => s.id !== libraryId);
    candidates.push(...others);

    return candidates;
}
