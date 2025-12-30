import path from "path";
import fs from "fs";
import ffmpeg from "fluent-ffmpeg";
import { PanelData, ProjectBGMConfig } from "@/types/project";
import { SoundDesignSpec } from "@/types/soundDesign";

/**
 * Project-level BGM options for the mixer
 */
export interface ProjectBGMOptions {
    config: ProjectBGMConfig;
    audioUrl: string;  // Resolved audio URL from AsyncTask
}

/**
 * Generates a mixed audio file with professional sidechain ducking
 * 
 * Pipeline:
 * 1. Mix all Voice tracks -> [voice_mix]
 * 2. Mix all BGM tracks -> [bgm_mix] (project-level or panel-level)
 * 3. Mix all SFX tracks -> [sfx_mix]
 * 4. Apply sidechain compression: [bgm_mix] ducked by [voice_mix]
 * 5. Final mix: [voice_mix] + [ducked_bgm] + [sfx_mix]
 * 
 * @param panels - Array of panel data
 * @param projectId - Project ID
 * @param workDir - Working directory for output
 * @param projectBGM - Optional project-level BGM configuration
 */
export async function generateMixedAudioTrack(
    panels: PanelData[],
    projectId: string,
    workDir: string,
    projectBGM?: ProjectBGMOptions
): Promise<string | null> {
    if (!panels || panels.length === 0) return null;

    // Check if we have any audio content (voice, BGM, or SFX)
    const hasAudio = panels.some(p => p.audioUrl || p.soundDesignSpec) || !!projectBGM?.audioUrl;
    if (!hasAudio) return null;

    const inputs: string[] = [];
    const filterComplex: string[] = [];
    let currentTime = 0;
    let inputIndex = 0;

    // Stream collectors
    const voiceStreams: string[] = [];
    const bgmStreams: string[] = [];
    const sfxStreams: string[] = [];

    // Configuration
    const VOL_VOICE = 1.0;
    const VOL_BGM = 0.3; // Base BGM volume before matching
    const VOL_SFX = 0.7;

    // Calculate total duration for project BGM
    const totalDuration = panels.reduce((acc, p) => acc + (p.videoDuration || 5), 0);

    // ========== Project-Level BGM ==========
    // Add project BGM as a continuous background track if provided
    if (projectBGM?.audioUrl && projectBGM.config.enabled) {
        const bgmPath = projectBGM.audioUrl.startsWith('http')
            ? projectBGM.audioUrl  // Remote URL - FFmpeg can handle it
            : projectBGM.audioUrl.startsWith('/')
                ? path.join(process.cwd(), 'public', projectBGM.audioUrl)
                : path.join(process.cwd(), 'public', projectBGM.audioUrl);

        // Check if local file exists
        const isRemote = projectBGM.audioUrl.startsWith('http');
        if (isRemote || fs.existsSync(bgmPath)) {
            inputs.push(bgmPath);
            const vol = (projectBGM.config.volume || 0.3) * VOL_BGM;

            // Build filter for project BGM with loop and fade
            let projectBgmFilter = `[${inputIndex}:a]`;

            // Loop if enabled and needed
            if (projectBGM.config.loopEnabled) {
                // aloop with -1 loops forever, we limit by atrim
                projectBgmFilter += `aloop=loop=-1:size=44100*60,`;  // 60 second loop buffer
            }

            // Trim to total duration
            projectBgmFilter += `atrim=0:${totalDuration},`;

            // Apply fade in/out
            const fadeIn = projectBGM.config.fadeInDuration || 2;
            const fadeOut = projectBGM.config.fadeOutDuration || 3;
            projectBgmFilter += `afade=t=in:st=0:d=${fadeIn},`;
            projectBgmFilter += `afade=t=out:st=${Math.max(0, totalDuration - fadeOut)}:d=${fadeOut},`;

            // Apply volume
            projectBgmFilter += `volume=${vol}[project_bgm]`;

            filterComplex.push(projectBgmFilter);
            bgmStreams.push(`[project_bgm]`);
            inputIndex++;

            console.log(`[AudioMix] Added project-level BGM: ${path.basename(bgmPath)}, vol=${vol}, duration=${totalDuration}s`);
        } else {
            console.warn(`[AudioMix] Project BGM file not found: ${bgmPath}`);
        }
    }


    // Pass 1: Collect Inputs & Build Streams
    for (const panel of panels) {
        const duration = panel.videoDuration || 5;

        // --- Voice ---
        if (panel.audioUrl) {
            const audioPath = panel.audioUrl.startsWith('/')
                ? path.join(process.cwd(), 'public', panel.audioUrl)
                : path.join(process.cwd(), 'public', panel.audioUrl);

            if (fs.existsSync(audioPath)) {
                inputs.push(audioPath);
                const delayMs = Math.round(currentTime * 1000);
                // Add minimal fade in/out to avoid clicks
                filterComplex.push(`[${inputIndex}:a]adelay=${delayMs}|${delayMs},volume=${VOL_VOICE}[voice${inputIndex}]`);
                voiceStreams.push(`[voice${inputIndex}]`);
                inputIndex++;
            }
        }

        // --- Sound Design (BGM & SFX) ---
        let spec: SoundDesignSpec = {};
        try {
            if (panel.soundDesignSpec) spec = JSON.parse(panel.soundDesignSpec);
        } catch { }

        // Panel-level BGM - only process if:
        // 1. Panel has explicit override action with trackId
        // 2. Or panel has 'start' action and no project BGM is active
        const bgmAction = spec.bgm?.action;
        const shouldAddPanelBgm = spec.bgm?.trackId && (
            bgmAction === 'override' ||  // Explicit override always wins
            (bgmAction === 'start' && !projectBGM?.audioUrl)  // Legacy 'start' only if no project BGM
        );

        if (shouldAddPanelBgm && spec.bgm) {
            // File lookup priority:
            // 1. bgm_{trackId}.mp3 (Suno generated format)
            // 2. {trackId}.mp3 (library file format)
            const musicDir = path.join(process.cwd(), 'public/music');
            let trackPath: string | null = null;

            // Try Suno format first
            const sunoFilename = `bgm_${spec.bgm.trackId}.mp3`;
            const sunoPath = path.join(musicDir, sunoFilename);
            if (fs.existsSync(sunoPath)) {
                trackPath = sunoPath;
                console.log(`[AudioMix] Found BGM (Suno format): ${sunoFilename}`);
            } else {
                // Fallback to library format
                const libFilename = `${spec.bgm.trackId}.mp3`;
                const libPath = path.join(musicDir, libFilename);
                if (fs.existsSync(libPath)) {
                    trackPath = libPath;
                    console.log(`[AudioMix] Found BGM (library format): ${libFilename}`);
                } else {
                    console.warn(`[AudioMix] BGM file not found: ${sunoFilename} or ${libFilename}`);
                }
            }

            if (trackPath) {
                inputs.push(trackPath);
                const delayMs = Math.round(currentTime * 1000);
                const userVol = spec.bgm.volume || 1.0;
                const vol = userVol * VOL_BGM;

                filterComplex.push(`[${inputIndex}:a]adelay=${delayMs}|${delayMs},volume=${vol}[bgm${inputIndex}]`);
                bgmStreams.push(`[bgm${inputIndex}]`);
                inputIndex++;
            }
        }

        // SFX
        if (spec.soundEffects && Array.isArray(spec.soundEffects)) {
            for (const sfx of spec.soundEffects) {
                if (!sfx.trackId) continue;

                // File lookup priority:
                // 1. sfx_{trackId}.mp3 (Suno generated format)
                // 2. {trackId}.mp3 (library file format)
                // 3. Legacy library formats (impact_, ambient_, foley_ prefixes)
                const musicDir = path.join(process.cwd(), 'public/music');
                let sfxPath: string | null = null;
                let foundFormat = '';

                // Try Suno format first
                const sunoFilename = `sfx_${sfx.trackId}.mp3`;
                const sunoPath = path.join(musicDir, sunoFilename);
                if (fs.existsSync(sunoPath)) {
                    sfxPath = sunoPath;
                    foundFormat = 'Suno';
                } else {
                    // Try library format
                    const libFilename = `${sfx.trackId}.mp3`;
                    const libPath = path.join(musicDir, libFilename);
                    if (fs.existsSync(libPath)) {
                        sfxPath = libPath;
                        foundFormat = 'library';
                    } else {
                        // Try legacy library formats (backward compatibility)
                        let legacyFilename = '';
                        if (sfx.trackId.startsWith('impact_')) {
                            legacyFilename = `sfx_${sfx.trackId.replace('impact_', '')}.mp3`;
                        } else if (sfx.trackId.startsWith('ambient_')) {
                            legacyFilename = `sfx_${sfx.trackId.replace('ambient_', '')}.mp3`;
                        } else if (sfx.trackId.startsWith('foley_')) {
                            legacyFilename = `sfx_${sfx.trackId.replace('foley_', '')}.mp3`;
                        }

                        if (legacyFilename) {
                            const legacyPath = path.join(musicDir, legacyFilename);
                            if (fs.existsSync(legacyPath)) {
                                sfxPath = legacyPath;
                                foundFormat = 'legacy';
                            }
                        }
                    }
                }

                if (sfxPath) {
                    console.log(`[AudioMix] Found SFX (${foundFormat} format): ${path.basename(sfxPath)}`);
                    inputs.push(sfxPath);
                    const startTime = currentTime + (sfx.startTime || 0);
                    const delayMs = Math.round(startTime * 1000);
                    const vol = (sfx.volume || 1.0) * VOL_SFX;

                    filterComplex.push(`[${inputIndex}:a]adelay=${delayMs}|${delayMs},volume=${vol}[sfx${inputIndex}]`);
                    sfxStreams.push(`[sfx${inputIndex}]`);
                    inputIndex++;
                } else {
                    console.warn(`[AudioMix] SFX file not found for trackId: ${sfx.trackId} (tried: sfx_${sfx.trackId}.mp3, ${sfx.trackId}.mp3)`);
                }
            }
        }

        currentTime += duration;
    }

    if (inputs.length === 0) return null;

    // Pass 2: Build Mix Graph
    const finalMixInputs: string[] = [];

    // A. Create Voice Master
    if (voiceStreams.length > 0) {
        // Mix all voice streams
        filterComplex.push(`${voiceStreams.join('')}amix=inputs=${voiceStreams.length}:duration=longest:dropout_transition=0[voice_master_raw]`);

        // Split for sidechain ONLY if we have BGM
        if (bgmStreams.length > 0) {
            filterComplex.push(`[voice_master_raw]asplit=2[voice_main][voice_sc_pre]`);
            // Critical: Pad the sidechain control stream with silence so it doesn't truncate the BGM processing
            filterComplex.push(`[voice_sc_pre]apad[voice_sc]`);
        } else {
            // No BGM, no need for sidechain, just alias to master
            // Actually just use [voice_master_raw] as [voice_main] directly? 
            // Or easier, just rename in next step. For clarity let's alias or just push to finalMixInputs.
            // But finalMixInputs expects [voice_main].
            // Let's just rename/alias to keep consistent.
            // Or better: filterComplex.push(`[voice_master_raw]anull[voice_main]`);
            filterComplex.push(`[voice_master_raw]anull[voice_main]`);
        }
        finalMixInputs.push(`[voice_main]`);
    }

    // B. Create BGM Master & Apply Ducking
    if (bgmStreams.length > 0) {
        // Mix all BGM streams
        const bgmMixCmd = `${bgmStreams.join('')}amix=inputs=${bgmStreams.length}:duration=longest:dropout_transition=0[bgm_master]`;
        filterComplex.push(bgmMixCmd);

        if (voiceStreams.length > 0) {
            // Apply sidechain compression
            // threshold: trigger level (0.05 is sensitive)
            // ratio: compression ratio (4:1 reduction)
            // attack: fading in the reduction (20ms fast reaction)
            // release: fading out the reduction (3000ms slow return for smooth audio)
            const sc = `sidechaincompress=threshold=0.01:ratio=5:attack=20:release=1000`; // 0.01 threshold (-40dB) ensures it catches all speech
            // [voice_sc] is available because we checked voiceStreams.length > 0 AND bgmStreams.length > 0
            filterComplex.push(`[bgm_master][voice_sc]${sc}[bgm_ducked]`);
            finalMixInputs.push(`[bgm_ducked]`);
        } else {
            finalMixInputs.push(`[bgm_master]`);
        }
    }

    // C. Create SFX Master
    if (sfxStreams.length > 0) {
        filterComplex.push(`${sfxStreams.join('')}amix=inputs=${sfxStreams.length}:duration=longest:dropout_transition=0[sfx_master]`);
        finalMixInputs.push(`[sfx_master]`);
    }

    // D. Final Mix
    if (finalMixInputs.length === 0) return null;

    // D. Final Mix
    if (finalMixInputs.length === 0) return null;

    if (finalMixInputs.length === 1) {
        // Only one master stream (e.g. only voice), no need to mix
        // Just alias it to [out]
        // Actually, we can just skip the filter and map the input directly, 
        // but to keep [out] convention for the output command:
        // We can use a null filter or just rename.
        // Easiest is to just use 'anull' filter or copy.
        filterComplex.push(`${finalMixInputs[0]}anull[out]`);
    } else {
        const mixFilter = `${finalMixInputs.join('')}amix=inputs=${finalMixInputs.length}:duration=longest:dropout_transition=0[out]`;
        filterComplex.push(mixFilter);
    }

    const outputMixPath = path.join(workDir, `mixed_audio_${Date.now()}.mp3`);

    return new Promise((resolve) => {
        const cmd = ffmpeg();
        inputs.forEach(i => cmd.input(i));

        cmd.complexFilter(filterComplex)
            .map('[out]')
            .output(outputMixPath)
            .on('start', (commandLine) => {
                console.log('[AudioMix] Ffmpeg command:', commandLine);
            })
            .on('end', () => {
                console.log(`[AudioMix] Generated mixed audio with sidechain: ${outputMixPath}`);
                resolve(outputMixPath);
            })
            .on('error', (err) => {
                console.error("[AudioMix] Mixed audio generation error:", err);
                resolve(null);
            })
            .run();
    });
}
