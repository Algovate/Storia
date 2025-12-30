import path from "path";
import fs from "fs";
import ffmpeg from "fluent-ffmpeg";
import { PanelData, ProjectBGMConfig, SoundDesignSpec } from "@/types/project";
import { resolveSFXPath } from "./sfxResolver";
import { calculateSFXVolume, getTriggerTime, parseSoundDesignSpec } from "./sfxUtils";

/**
 * Constants for audio mixing
 */
const AUDIO_CONSTANTS = {
    VOL_VOICE: 1.0,
    VOL_BGM: 0.3, // Base BGM volume before matching
    VOL_SFX: 0.7,
    FADE: {
        DEFAULT_IN: 2,
        DEFAULT_OUT: 3,
    },
    DUCKING: {
        THRESHOLD: 0.01,
        RATIO: 5,
        ATTACK: 20,
        RELEASE: 1000,
    }
};

/**
 * Project-level BGM options for the mixer
 */
export interface ProjectBGMOptions {
    config: ProjectBGMConfig;
    audioUrl: string;  // Resolved audio URL from AsyncTask
}

interface FilterState {
    inputs: string[];
    filterComplex: string[];
    voiceStreams: string[];
    bgmStreams: string[];
    sfxStreams: string[];
    inputIndex: number;
}

/**
 * Normalize audio file path (local or remote)
 */
function normalizeAudioPath(audioPath: string): string {
    // Remote URLs are handled directly by ffmpeg
    if (audioPath.startsWith('http')) {
        return audioPath;
    }

    // Absolute paths are used as-is
    if (path.isAbsolute(audioPath)) {
        return audioPath;
    }

    // Relative paths: if starts with /, assume relative to public
    if (audioPath.startsWith('/')) {
        return path.join(process.cwd(), 'public', audioPath);
    }

    // Otherwise, assume relative to public
    return path.join(process.cwd(), 'public', audioPath);
}

/**
 * Resolves an audio file path, checking multiple potential locations and formats.
 */
export function resolveAudioPath(basePath: string, filename: string): string | null {
    // 1. Check direct path
    const directPath = path.join(basePath, filename);
    if (fs.existsSync(directPath)) return directPath;

    // 2. Check public directory if relative
    if (!path.isAbsolute(filename)) {
        const publicPath = path.join(process.cwd(), 'public', filename);
        if (fs.existsSync(publicPath)) return publicPath;
    }

    // 3. For remote URLs, just return them (ffmpeg handles http)
    if (filename.startsWith('http')) return filename;

    return null;
}

/**
 * Resolves BGM or SFX paths with fallback logic (Suno -> Library -> Legacy)
 */
function resolveSmartAudioPath(type: 'bgm' | 'sfx', trackId: string): string | null {
    const musicDir = path.join(process.cwd(), 'public/music');
    const prefix = type === 'bgm' ? 'bgm_' : 'sfx_';

    // 1. Try Suno/Generated format: prefix_trackId.mp3
    const sunoPath = path.join(musicDir, `${prefix}${trackId}.mp3`);
    if (fs.existsSync(sunoPath)) {
        console.log(`[AudioMix] Found ${type.toUpperCase()} (Suno): ${path.basename(sunoPath)}`);
        return sunoPath;
    }

    // 2. Try Library format: trackId.mp3
    const libPath = path.join(musicDir, `${trackId}.mp3`);
    if (fs.existsSync(libPath)) {
        console.log(`[AudioMix] Found ${type.toUpperCase()} (Library): ${path.basename(libPath)}`);
        return libPath;
    }

    // 3. Try Legacy formats (SFX only)
    if (type === 'sfx') {
        const legacyPrefixes = ['impact_', 'ambient_', 'foley_'];
        for (const lp of legacyPrefixes) {
            if (trackId.startsWith(lp)) {
                const legacyPath = path.join(musicDir, `sfx_${trackId.replace(lp, '')}.mp3`);
                if (fs.existsSync(legacyPath)) {
                    console.log(`[AudioMix] Found SFX (Legacy): ${path.basename(legacyPath)}`);
                    return legacyPath;
                }
            }
        }
    }

    console.warn(`[AudioMix] ${type.toUpperCase()} file not found for trackId: ${trackId}`);
    return null;
}

/**
 * process Project BGM: Validates, adds to inputs, and generates filters
 */
function processProjectBGM(
    state: FilterState,
    projectBGM: ProjectBGMOptions,
    totalDuration: number
) {
    if (!projectBGM.config.enabled || !projectBGM.audioUrl) return;

    const bgmPath = normalizeAudioPath(projectBGM.audioUrl);

    // Verify existence if local
    if (!bgmPath.startsWith('http') && !fs.existsSync(bgmPath)) {
        console.warn(`[AudioMix] Project BGM file not found: ${bgmPath}`);
        return;
    }

    state.inputs.push(bgmPath);
    const idx = state.inputIndex++;

    // Calculate Volume and Fades
    const vol = (projectBGM.config.volume || 1.0) * AUDIO_CONSTANTS.VOL_BGM;
    const fadeIn = projectBGM.config.fadeInDuration || AUDIO_CONSTANTS.FADE.DEFAULT_IN;
    const fadeOut = projectBGM.config.fadeOutDuration || AUDIO_CONSTANTS.FADE.DEFAULT_OUT;

    // Build Filter Chain
    const filters = [
        `[${idx}:a]`,
        projectBGM.config.loopEnabled ? `aloop=loop=-1:size=44100*60` : '',
        `atrim=0:${totalDuration}`,
        `afade=t=in:st=0:d=${fadeIn}`,
        `afade=t=out:st=${Math.max(0, totalDuration - fadeOut)}:d=${fadeOut}`,
        `volume=${vol}[project_bgm]`
    ].filter(Boolean).join(',');

    state.filterComplex.push(filters);
    state.bgmStreams.push(`[project_bgm]`);

    console.log(`[AudioMix] Added Project BGM: vol=${vol}, duration=${totalDuration}s`);
}

/**
 * Build audio mix graph with sidechain ducking
 */
function buildMixGraph(state: FilterState): string[] {
    const finalMixInputs: string[] = [];

    // A. Voice Master
    if (state.voiceStreams.length > 0) {
        state.filterComplex.push(
            `${state.voiceStreams.join('')}amix=inputs=${state.voiceStreams.length}:duration=longest:dropout_transition=0[voice_master_raw]`
        );

        // Prepare sidechain source for ducking
        if (state.bgmStreams.length > 0) {
            state.filterComplex.push(`[voice_master_raw]asplit=2[voice_main][voice_sc_pre]`);
            state.filterComplex.push(`[voice_sc_pre]apad[voice_sc]`);
        } else {
            state.filterComplex.push(`[voice_master_raw]anull[voice_main]`);
        }
        finalMixInputs.push(`[voice_main]`);
    }

    // B. BGM Master & Ducking
    if (state.bgmStreams.length > 0) {
        state.filterComplex.push(
            `${state.bgmStreams.join('')}amix=inputs=${state.bgmStreams.length}:duration=longest:dropout_transition=0[bgm_master]`
        );

        if (state.voiceStreams.length > 0) {
            const { THRESHOLD, RATIO, ATTACK, RELEASE } = AUDIO_CONSTANTS.DUCKING;
            const sc = `sidechaincompress=threshold=${THRESHOLD}:ratio=${RATIO}:attack=${ATTACK}:release=${RELEASE}`;
            state.filterComplex.push(`[bgm_master][voice_sc]${sc}[bgm_ducked]`);
            finalMixInputs.push(`[bgm_ducked]`);
        } else {
            finalMixInputs.push(`[bgm_master]`);
        }
    }

    // C. SFX Master
    if (state.sfxStreams.length > 0) {
        state.filterComplex.push(
            `${state.sfxStreams.join('')}amix=inputs=${state.sfxStreams.length}:duration=longest:dropout_transition=0[sfx_master]`
        );
        finalMixInputs.push(`[sfx_master]`);
    }

    // D. Final Output
    if (finalMixInputs.length === 1) {
        state.filterComplex.push(`${finalMixInputs[0]}anull[out]`);
    } else if (finalMixInputs.length > 1) {
        state.filterComplex.push(
            `${finalMixInputs.join('')}amix=inputs=${finalMixInputs.length}:duration=longest:dropout_transition=0[out]`
        );
    }

    return finalMixInputs;
}

/**
 * Process a single panel's audio (Voice, BGM override, SFX)
 */
/**
 * Add voice track to the audio state
 */
function addVoiceTrack(
    state: FilterState,
    audioUrl: string | undefined | null,
    currentTime: number
) {
    if (!audioUrl) return;

    const audioPath = normalizeAudioPath(audioUrl);
    if (!fs.existsSync(audioPath)) return;

    state.inputs.push(audioPath);
    const idx = state.inputIndex++;
    const delayMs = Math.round(currentTime * 1000);

    state.filterComplex.push(
        `[${idx}:a]adelay=${delayMs}|${delayMs},volume=${AUDIO_CONSTANTS.VOL_VOICE}[voice${idx}]`
    );
    state.voiceStreams.push(`[voice${idx}]`);
}

/**
 * Add panel-specific BGM to the audio state
 */
function addPanelBGM(
    state: FilterState,
    spec: SoundDesignSpec,
    currentTime: number,
    projectBGMUrl?: string
) {
    const bgmAction = spec.bgm?.action;
    const shouldAddPanelBgm = spec.bgm?.trackId && (
        bgmAction === 'override' ||
        (bgmAction === 'start' && !projectBGMUrl)
    );

    if (!shouldAddPanelBgm || !spec.bgm?.trackId) return;

    const trackPath = resolveSmartAudioPath('bgm', spec.bgm.trackId);
    if (!trackPath) return;

    state.inputs.push(trackPath);
    const idx = state.inputIndex++;

    const delayMs = Math.round(currentTime * 1000);
    const vol = (spec.bgm.volume || 1.0) * AUDIO_CONSTANTS.VOL_BGM;

    state.filterComplex.push(
        `[${idx}:a]adelay=${delayMs}|${delayMs},volume=${vol}[bgm${idx}]`
    );
    state.bgmStreams.push(`[bgm${idx}]`);
}

/**
 * Add sound effects to the audio state
 */
function addSoundEffects(
    state: FilterState,
    sfxList: any[] | undefined,
    currentTime: number
) {
    if (!sfxList || !Array.isArray(sfxList)) return;

    for (const sfx of sfxList) {
        const triggerTime = getTriggerTime(sfx);
        const sfxPath = resolveSFXPath(sfx.trackId, sfx.type || 'impact');

        if (!sfxPath) {
            console.warn(`[AudioMix] SFX not found: type=${sfx.type}, trackId=${sfx.trackId || 'none'}`);
            continue;
        }

        state.inputs.push(sfxPath);
        const idx = state.inputIndex++;
        const startTime = currentTime + triggerTime;
        const delayMs = Math.round(startTime * 1000);
        const baseVol = calculateSFXVolume(sfx);
        const vol = baseVol * AUDIO_CONSTANTS.VOL_SFX;

        state.filterComplex.push(
            `[${idx}:a]adelay=${delayMs}|${delayMs},volume=${vol}[sfx${idx}]`
        );
        state.sfxStreams.push(`[sfx${idx}]`);
    }
}

/**
 * Process a single panel's audio (Voice, BGM override, SFX)
 */
function processPanelAudio(
    state: FilterState,
    panel: PanelData,
    currentTime: number,
    projectBGMUrl?: string
) {
    // 1. Voice
    addVoiceTrack(state, panel.audioUrl, currentTime);

    // Parse Sound Design
    const spec = parseSoundDesignSpec(panel.soundDesignSpec) as SoundDesignSpec;

    // 2. Panel BGM
    addPanelBGM(state, spec, currentTime, projectBGMUrl);

    // 3. SFX
    addSoundEffects(state, spec.soundEffects, currentTime);
}

/**
 * Generates a mixed audio file with professional sidechain ducking
 */
export async function generateMixedAudioTrack(
    panels: PanelData[],
    projectId: string,
    workDir: string,
    projectBGM?: ProjectBGMOptions
): Promise<string | null> {
    if (!panels || panels.length === 0) return null;

    // Check if we have any audio content
    const hasAudio = panels.some(p => p.audioUrl || p.soundDesignSpec) || !!projectBGM?.audioUrl;
    if (!hasAudio) return null;

    const state: FilterState = {
        inputs: [],
        filterComplex: [],
        voiceStreams: [],
        bgmStreams: [],
        sfxStreams: [],
        inputIndex: 0
    };

    // Calculate total duration
    const totalDuration = panels.reduce((acc, p) => acc + (p.videoDuration || 5), 0);

    // 1. Process Project BGM
    if (projectBGM) {
        processProjectBGM(state, projectBGM, totalDuration);
    }

    // 2. Process Panels (Voice, BGM overrides, SFX)
    let currentTime = 0;
    for (const panel of panels) {
        processPanelAudio(state, panel, currentTime, projectBGM?.audioUrl);
        currentTime += (panel.videoDuration || 5);
    }

    if (state.inputs.length === 0) return null;

    // 3. Build Final Mix Graph
    const finalMixInputs = buildMixGraph(state);
    if (finalMixInputs.length === 0) return null;

    const outputMixPath = path.join(workDir, `mixed_audio_${Date.now()}.mp3`);
    return executeFFmpegMix(state, outputMixPath);
}

/**
 * Execute FFmpeg audio mixing command
 */
function executeFFmpegMix(state: FilterState, outputPath: string): Promise<string | null> {
    return new Promise((resolve) => {
        const cmd = ffmpeg();
        state.inputs.forEach(i => cmd.input(i));

        cmd.complexFilter(state.filterComplex)
            .map('[out]')
            .output(outputPath)
            .on('start', (commandLine) => {
                console.log('[AudioMix] FFmpeg command:', commandLine);
            })
            .on('end', () => {
                console.log(`[AudioMix] Generated mixed audio: ${outputPath}`);
                resolve(outputPath);
            })
            .on('error', (err) => {
                console.error("[AudioMix] Audio mixing error:", err);
                resolve(null);
            })
            .run();
    });
}
