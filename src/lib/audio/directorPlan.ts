import { unifiedAI } from "@/lib/ai/unifiedClient";
import { buildContentArray } from "@/lib/geminiConfig";
import { getEffectiveModel } from "@/lib/config/server";
import { getBPMRangeForMood } from "@/lib/audio/soundDesign";
import { parseSoundDesignSpec, serializeSoundDesignSpec } from "@/lib/audio/soundDesign";
import type { AudioDirectorPlan, AudioDirectorSegment } from "@/types/audioDirectorPlan";
import type { SoundDesignSpec, BGMPlan } from "@/types/episode";
import type { PanelKeyframe } from "@/types/keyframes";
import { logDirectorAudit } from "@/lib/audit/directorAudit";

export interface AudioDirectorInputPanel {
    id: string;
    order: number;
    sceneId: string | null;
    sceneMood: string | null;
    emotion: string | null;
    rhythmTag: string | null;
    videoDuration: number | null;
    dialogue: string | null;
    narration: string | null;
    soundDesignSpec?: string | SoundDesignSpec | null;
    // Keyframe data for enhanced climax/transition detection
    keyframes?: PanelKeyframe[];
}

const DEFAULT_VERSION: AudioDirectorPlan["version"] = "1.0";

const RHYTHM_ENERGY: Record<string, number> = {
    fast: 0.85,
    dramatic: 0.9,
    normal: 0.6,
    slow: 0.4,
    pause: 0.2,
};

const EMOTION_TO_MOOD: Record<string, string> = {
    excited: "epic",
    tense: "tense",
    sad: "sad",
    calm: "calm",
    mysterious: "mysterious",
    happy: "epic",
    angry: "tense",
};

function mapEmotionToMood(emotion?: string | null, sceneMood?: string | null): string {
    const raw = (emotion || sceneMood || "calm").toLowerCase();
    return EMOTION_TO_MOOD[raw] || "calm";
}

function getEnergyFromRhythm(rhythmTag?: string | null): number {
    if (!rhythmTag) return 0.6;
    return RHYTHM_ENERGY[rhythmTag] ?? 0.6;
}

// Extract keyframe hints for audio planning
function extractKeyframeHints(keyframes?: PanelKeyframe[]): { labels: string[]; actions: string[]; count: number } | null {
    if (!keyframes || keyframes.length === 0) return null;
    const labels = keyframes.map(kf => kf.label).filter((l): l is string => !!l);
    const actions = keyframes.map(kf => kf.action).filter((a): a is string => !!a);
    return { labels, actions, count: keyframes.length };
}

// Detect climax hints from keyframe labels
const CLIMAX_KEYWORDS = ['高潮', '转折', '紧张', 'climax', 'turn', 'peak', 'crisis', '危机', '爆发'];
function hasClimaxLabel(labels: string[]): boolean {
    return labels.some(label =>
        CLIMAX_KEYWORDS.some(keyword => label.toLowerCase().includes(keyword.toLowerCase()))
    );
}

function buildPrompt(panels: AudioDirectorInputPanel[], targetDuration: number): string {
    const compactPanels = panels.map(panel => {
        const kfHints = extractKeyframeHints(panel.keyframes);
        return {
            id: panel.id,
            order: panel.order,
            sceneId: panel.sceneId,
            sceneMood: panel.sceneMood,
            emotion: panel.emotion,
            rhythmTag: panel.rhythmTag,
            duration: panel.videoDuration,
            // Include keyframe info for AI decision making
            keyframeCount: kfHints?.count || 0,
            keyframeLabels: kfHints?.labels.slice(0, 3), // Limit to avoid token bloat
            hasClimaxMarker: kfHints ? hasClimaxLabel(kfHints.labels) : false,
        };
    });

    return `你是音频导演，请根据分镜数据规划BGM段落。

输出 JSON:
{
  "version": "1.0",
  "segments": [
    {
      "segmentId": "seg_1",
      "startPanelId": "panel_id",
      "endPanelId": "panel_id",
      "mood": "tense|epic|calm|sad|mysterious",
      "energy": 0.0-1.0,
      "bpmRange": [min, max],
      "transitionHint": "rising|falling|steady",
      "climaxPanelId": "panel_id"
    }
  ],
  "anchors": [
    { "panelId": "panel_id", "type": "start|turn|climax" }
  ],
  "global": {
    "style": "简短风格描述",
    "ducking": { "enabled": true, "amount": 0.3 }
  }
}

要求:
1. 根据 sceneMood/emotion/rhythmTag 规划分段
2. 分段尽量与场景一致，重要转折可切段
3. energy 反映节奏强度，bpmRange 要合理
4. 特别注意带有 hasClimaxMarker=true 的分镜，这些是用户标记的高潮点
5. keyframeLabels 提供了用户对关键帧的备注，用于辅助判断情绪和节奏
6. 只输出 JSON，不要解释

目标时长: ${targetDuration} 秒
分镜数据: ${JSON.stringify(compactPanels)}`;
}

export async function generateAudioDirectorPlan(
    episodeId: string,
    panels: AudioDirectorInputPanel[],
    targetDuration: number
): Promise<AudioDirectorPlan> {
    const prompt = buildPrompt(panels, targetDuration);
    const startTime = performance.now();
    try {
        const parts = buildContentArray(prompt);
        const contents = [{ parts }];
        const response = await unifiedAI.models.generateContent({
            model: getEffectiveModel("audio_director", "text"),
            contents,
            config: {
                temperature: 0.4,
                responseMimeType: "application/json",
            },
        });
        const rawText = response.text || "";

        // Audit Log
        const { audioAudit } = await import("@/lib/audit/auditHelper");
        audioAudit.log(
            "generate_plan",
            episodeId,
            startTime,
            prompt,
            rawText,
            {
                model: getEffectiveModel("audio_director", "text"),
                modelParams: { temperature: 0.4 }
            }
        );

        const parsed = JSON.parse(rawText) as AudioDirectorPlan;
        if (parsed?.segments?.length) {
            return normalizePlan(parsed, panels);
        }
    } catch (error) {
        console.warn("[AudioDirectorPlan] AI generation failed, fallback to heuristic.", error);
    }

    return inferPlanFromPanels(panels);
}

function normalizePlan(plan: AudioDirectorPlan, panels: AudioDirectorInputPanel[]): AudioDirectorPlan {
    const panelIds = new Set(panels.map(p => p.id));
    const segments = (plan.segments || []).filter(seg =>
        panelIds.has(seg.startPanelId) && panelIds.has(seg.endPanelId)
    );
    return {
        version: DEFAULT_VERSION,
        segments,
        anchors: plan.anchors,
        global: plan.global,
    };
}

export function inferPlanFromPanels(panels: AudioDirectorInputPanel[]): AudioDirectorPlan {
    const sorted = [...panels].sort((a, b) => a.order - b.order);
    const segments: AudioDirectorSegment[] = [];

    let currentSegment: AudioDirectorSegment | null = null;
    let currentEnergySamples: number[] = [];

    for (let i = 0; i < sorted.length; i += 1) {
        const panel = sorted[i];
        const mood = mapEmotionToMood(panel.emotion, panel.sceneMood);
        const energy = getEnergyFromRhythm(panel.rhythmTag);

        const shouldStartNew = !currentSegment ||
            (panel.sceneId && panel.sceneId !== sorted[i - 1]?.sceneId) ||
            (currentSegment && currentSegment.mood !== mood);

        if (shouldStartNew) {
            if (currentSegment) {
                currentSegment.energy = averageEnergy(currentEnergySamples);
                currentSegment.climaxPanelId = pickClimaxPanelId(currentSegment, sorted, currentEnergySamples);
                segments.push(currentSegment);
            }

            currentSegment = {
                segmentId: `seg_${segments.length + 1}`,
                startPanelId: panel.id,
                endPanelId: panel.id,
                mood,
                energy,
                bpmRange: getBPMRangeForMood(mood),
                transitionHint: "steady",
            };
            currentEnergySamples = [energy];
        } else if (currentSegment) {
            currentSegment.endPanelId = panel.id;
            currentEnergySamples.push(energy);
        }
    }

    if (currentSegment) {
        currentSegment.energy = averageEnergy(currentEnergySamples);
        currentSegment.climaxPanelId = pickClimaxPanelId(currentSegment, sorted, currentEnergySamples);
        segments.push(currentSegment);
    }

    for (let i = 0; i < segments.length; i += 1) {
        const prev = segments[i - 1];
        const current = segments[i];
        if (!prev) continue;
        const hint = current.energy > prev.energy ? "rising" : current.energy < prev.energy ? "falling" : "steady";
        prev.transitionHint = hint;
    }

    return {
        version: DEFAULT_VERSION,
        segments,
        anchors: buildAnchors(segments),
    };
}

function buildAnchors(segments: AudioDirectorSegment[]): AudioDirectorPlan["anchors"] {
    const anchors: AudioDirectorPlan["anchors"] = [];
    if (segments.length === 0) return anchors;
    anchors.push({ panelId: segments[0].startPanelId, type: "start" });

    for (const segment of segments) {
        if (segment.climaxPanelId) {
            anchors.push({ panelId: segment.climaxPanelId, type: "climax" });
        }
    }

    if (segments.length > 1) {
        for (let i = 1; i < segments.length; i += 1) {
            anchors.push({ panelId: segments[i].startPanelId, type: "turn" });
        }
    }

    return anchors;
}

function averageEnergy(samples: number[]): number {
    if (samples.length === 0) return 0.6;
    const sum = samples.reduce((acc, value) => acc + value, 0);
    return Math.round((sum / samples.length) * 100) / 100;
}

function pickClimaxPanelId(
    segment: AudioDirectorSegment,
    panels: AudioDirectorInputPanel[],
    energies: number[]
): string | undefined {
    const segmentPanels = panels.filter(
        panel => panel.id === segment.startPanelId || panel.id === segment.endPanelId ||
            (panel.order >= getOrderById(panels, segment.startPanelId) &&
                panel.order <= getOrderById(panels, segment.endPanelId))
    );
    if (segmentPanels.length === 0) return segment.endPanelId;

    // Priority 1: Check for user-marked climax labels in keyframes
    for (const panel of segmentPanels) {
        const kfHints = extractKeyframeHints(panel.keyframes);
        if (kfHints && hasClimaxLabel(kfHints.labels)) {
            return panel.id;
        }
    }

    // Priority 2: Fall back to highest energy panel
    let maxIdx = 0;
    let maxEnergy = -1;
    for (let i = 0; i < segmentPanels.length; i += 1) {
        const energy = energies[i] ?? 0.6;
        if (energy > maxEnergy) {
            maxEnergy = energy;
            maxIdx = i;
        }
    }
    return segmentPanels[maxIdx]?.id || segment.endPanelId;
}

function getOrderById(panels: AudioDirectorInputPanel[], panelId: string): number {
    const panel = panels.find(p => p.id === panelId);
    return panel ? panel.order : -1;
}

export function applyAudioDirectorPlanToPanels(
    plan: AudioDirectorPlan,
    panels: AudioDirectorInputPanel[],
    durationByPanelId?: Record<string, number>
): { panelId: string; soundDesignSpec: string | null }[] {
    const updates: { panelId: string; soundDesignSpec: string | null }[] = [];

    for (const segment of plan.segments) {
        const startIndex = getOrderById(panels, segment.startPanelId);
        const endIndex = getOrderById(panels, segment.endPanelId);
        if (startIndex < 0 || endIndex < 0) continue;
        const startOrder = Math.min(startIndex, endIndex);
        const endOrder = Math.max(startIndex, endIndex);

        const segmentPanels = panels
            .filter(panel => panel.order >= startOrder && panel.order <= endOrder)
            .sort((a, b) => a.order - b.order);

        segmentPanels.forEach((panel, idx) => {
            const existingSpec = parseSoundDesignSpec(panel.soundDesignSpec) || {};
            if (shouldPreserveBgm(existingSpec?.bgm)) {
                return;
            }

            const duration = durationByPanelId?.[panel.id]
                ?? panel.videoDuration
                ?? 5.0;

            const bgmSpec: Partial<BGMPlan> = {
                action: idx === 0 ? "start" : "continue",
                mood: segment.mood,
                stylePrompt: plan.global?.style, // Inject global style prompt
                bpmRange: segment.bpmRange,
                entryPoint: 0,
                climaxPoint: Math.round(duration * 0.6 * 100) / 100,
                fadeIn: idx === 0,
                fadeOut: false,
            };

            const hasNarration = !panel.dialogue && !!panel.narration;
            if (hasNarration) {
                bgmSpec.narrationAdjustment = {
                    volumeReduction: 0.3,
                    fadeOutBeforeNarration: true,
                    fadeInAfterNarration: true,
                };
            }

            const merged: SoundDesignSpec = {
                ...existingSpec,
                bgm: bgmSpec as BGMPlan,
            };

            updates.push({
                panelId: panel.id,
                soundDesignSpec: serializeSoundDesignSpec(merged),
            });
        });
    }

    return updates;
}

function shouldPreserveBgm(bgm?: SoundDesignSpec["bgm"] | null): boolean {
    if (!bgm) return false;
    if (bgm.trackId) return true;
    if (bgm.action === "override" || bgm.action === "silence") return true;
    return false;
}
