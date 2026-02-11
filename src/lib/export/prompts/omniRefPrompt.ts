import { Scene, Panel, Character } from "@prisma/client";
import { parseShotSpec } from "@/types/shotSpec";
import { sanitizeFilename, splitCharactersString } from "../filenameUtils";

// =============================================================================
// Episode Context — Optional visual style info from Episode/Series
// =============================================================================

/**
 * Optional context from Episode-level fields to enrich the prompt
 * with visual style, color palette, and art direction.
 * All fields optional — prompt gracefully degrades without them.
 */
export interface EpisodeContext {
    stylePreset?: string | null;        // e.g. "anime", "realistic", "watercolor"
    styleDetail?: string | null;        // Custom style detail prompt
    colorPalette?: string | null;       // JSON: palette/name/hex[]
    lightingStyle?: string | null;      // Preferred lighting description
    textureStyle?: string | null;       // Texture/finish description
    cinematicStyle?: string | null;     // Shooting style: cinematic, documentary, music_video
    toneGuideline?: string | null;      // Text guideline for tone
    negativePrompt?: string | null;     // Things to avoid
    representationType?: string | null; // Visual paradigm: anime, comic, live_action
}

// =============================================================================
// Chinese Cinema Terminology Maps
// =============================================================================

const CAMERA_TYPE_CN: Record<string, string> = {
    'extreme-wide': '超远景/大全景',
    'wide': '全景',
    'medium-wide': '中全景',
    'medium': '中景',
    'medium-close-up': '中近景',
    'close-up': '特写',
    'extreme-close-up': '大特写/微距',
};

const CAMERA_ANGLE_CN: Record<string, string> = {
    'eye-level': '平视',
    'high-angle': '俯拍',
    'low-angle': '仰拍/低机位',
    'bird-eye': '高空航拍/鸟瞰',
    'worm-eye': '地面仰拍',
    'dutch': '荷兰角/倾斜构图',
};

const CAMERA_MOTION_CN: Record<string, string> = {
    'zoom_in': '推进',
    'zoom_out': '拉远',
    'pan_left': '左移',
    'pan_right': '右移',
    'static': '固定镜头',
    'shake': '手持晃动',
    'tilt_up': '上摇',
    'tilt_down': '下摇',
    'follow': '跟拍',
};

const TIME_OF_DAY_CN: Record<string, string> = {
    'golden_hour': '黄金时刻（日出/日落暖光）',
    'blue_hour': '蓝调时刻（暮光冷调）',
    'noon': '正午强光',
    'night': '夜景',
    'overcast': '阴天',
};

const DEPTH_OF_FIELD_CN: Record<string, string> = {
    'shallow': '浅景深（背景虚化）',
    'medium': '中景深',
    'deep': '深景深（全域锐利）',
    'bokeh': '散景光斑',
};

const RHYTHM_CN: Record<string, string> = {
    'slow': '舒缓',
    'normal': '平稳',
    'fast': '快节奏',
    'dramatic': '戏剧性张力',
    'pause': '静止留白',
};

const TRANSITION_CN: Record<string, string> = {
    'cut': '硬切',
    'fade': '淡入淡出',
    'dissolve': '叠化',
    'wipe': '划变',
};

const CINEMATIC_STYLE_CN: Record<string, string> = {
    'cinematic': '电影质感',
    'documentary': '纪实/纪录片',
    'music_video': '音乐MV风',
    'vlog': 'Vlog/手持日常',
    'surveillance': '监控/固定机位',
};

// =============================================================================
// Main Export Function
// =============================================================================

export function generateOmniRefPrompt(
    scene: Scene,
    panels: Panel[],
    characters: Character[],
    episodeCtx?: EpisodeContext
): string {
    const lines: string[] = [];

    // 0. Overview — total duration + style + theme
    const totalDuration = panels.reduce((sum, p) => sum + ((p as any).targetVideoDuration || 5), 0);
    const overviewParts: string[] = [`${totalDuration}秒`];
    // Insert style/genre into overview (e.g. "清新奶油画风短剧")
    if (episodeCtx?.styleDetail) {
        overviewParts.push(episodeCtx.styleDetail);
    } else if (episodeCtx?.stylePreset) {
        overviewParts.push(episodeCtx.stylePreset);
    }
    const mood = (scene as any).mood;
    if (mood) overviewParts.push(mood);
    overviewParts.push('片段');
    if (scene.name) overviewParts.push(`「${scene.name}」`);
    lines.push(overviewParts.join(''));
    lines.push('');

    // 1. Visual Style & Art Direction (NEW — from Episode context)
    const styleBlock = generateVisualStyleBlock(episodeCtx);
    if (styleBlock.length > 0) {
        lines.push(...styleBlock);
    }

    // 2. Scene Context
    const sceneContext = generateSceneContext(scene);
    if (sceneContext.length > 0) {
        lines.push(...sceneContext);
    }

    // 3. Character Roster & Appearance
    const charSection = generateCharacterSection(panels, characters);
    if (charSection.length > 0) {
        lines.push(...charSection);
    }

    // 4. Shot-by-Shot — Cinematic Narrative Style
    lines.push(`### 分镜详情`);
    let cumulativeTime = 0;
    panels.forEach((panel, index) => {
        const duration = (panel as any).targetVideoDuration || 5;
        const nextPanel = index < panels.length - 1 ? panels[index + 1] : null;
        lines.push(...generateShotBlock(panel, index, cumulativeTime, duration, nextPanel, scene, characters));
        cumulativeTime += duration;
    });

    // 5. Negative prompt (things to avoid)
    if (episodeCtx?.negativePrompt) {
        lines.push('');
        lines.push(`### 画面禁忌`);
        lines.push(episodeCtx.negativePrompt);
    }

    return lines.join("\n");
}

// =============================================================================
// Visual Style Block — Art Direction, Color, Texture, Lighting
// =============================================================================

function generateVisualStyleBlock(ctx?: EpisodeContext): string[] {
    if (!ctx) return [];

    const parts: string[] = [];

    // Cinematic style → shooting feel
    if (ctx.cinematicStyle) {
        const styleCN = CINEMATIC_STYLE_CN[ctx.cinematicStyle] || ctx.cinematicStyle;
        parts.push(`拍摄风格：${styleCN}`);
    }

    // Color palette
    if (ctx.colorPalette) {
        try {
            const palette = JSON.parse(ctx.colorPalette);
            if (palette.name) {
                parts.push(`色彩：${palette.name}`);
            } else if (Array.isArray(palette) && palette.length > 0) {
                parts.push(`色彩：${palette.join(' + ')}`);
            }
        } catch {
            // Raw string (e.g. "奶油白主色 + 蜜桃粉高光")
            parts.push(`色彩：${ctx.colorPalette}`);
        }
    }

    // Lighting style
    if (ctx.lightingStyle) {
        parts.push(`光影：${ctx.lightingStyle}`);
    }

    // Texture
    if (ctx.textureStyle) {
        parts.push(`质感：${ctx.textureStyle}`);
    }

    // Tone guideline
    if (ctx.toneGuideline) {
        parts.push(`调性：${ctx.toneGuideline}`);
    }

    if (parts.length === 0) return [];

    return ['### 视觉风格', parts.join('，'), ''];
}

// =============================================================================
// Scene Context — Atmosphere & Environment
// =============================================================================

function generateSceneContext(scene: Scene): string[] {
    const lines: string[] = [];
    const parts: string[] = [];

    if (scene.name) {
        lines.push(`### 场景：${scene.name}`);
    }

    if (scene.description) {
        parts.push(scene.description);
    }

    const mood = (scene as any).mood;
    if (mood) {
        parts.push(`整体氛围${mood}`);
    }

    // Try to get location setting from episodeLocation if available
    const episodeLocation = (scene as any).episodeLocation;
    if (episodeLocation) {
        if (episodeLocation.setting) {
            parts.push(`环境：${episodeLocation.setting}`);
        }
        if (episodeLocation.mood && episodeLocation.mood !== mood) {
            parts.push(`场景情绪：${episodeLocation.mood}`);
        }
    }

    if (parts.length > 0) {
        lines.push(parts.join('。'));
        lines.push('');
    }

    return lines;
}

// =============================================================================
// Shot Block — Cinematic Narrative Style
// =============================================================================

function generateShotBlock(
    panel: Panel,
    index: number,
    startTime: number,
    duration: number,
    nextPanel: Panel | null,
    scene: Scene,
    characters: Character[]
): string[] {
    const shotLines: string[] = [];

    // --- Resolve best action description ---
    let action = panel.action || panel.imagePrompt || "";
    let cameraMotionKey = panel.cameraMotion;

    if (panel.shotSpecJson) {
        const spec = parseShotSpec(panel.shotSpecJson);
        if (spec && spec.type === 'video') {
            if (spec.parameters?.cameraMotion) cameraMotionKey = spec.parameters.cameraMotion;
            if (spec.inputs.positivePrompt) action = spec.inputs.positivePrompt;
        }
    }

    // --- Time label ---
    const endTime = startTime + duration;
    const timeLabel = `${startTime}-${endTime}秒`;

    // --- Narrative label (based on rhythm, position, or emotion) ---
    const narrativeLabel = getNarrativeLabel(panel);

    shotLines.push(`#### 镜头 ${index + 1} [${timeLabel}] ${narrativeLabel}`);

    // --- Fusion visual description with inline asset refs ---
    const fusionDesc = generateFusionDescription(panel, action, scene);
    shotLines.push(`**画面**: ${fusionDesc}`);

    // --- Inline asset references (start frame, scene background, characters) ---
    const assetRefs = generateInlineAssetRefs(panel, scene);
    if (assetRefs) {
        shotLines.push(`**参考**: ${assetRefs}`);
    }

    // --- Camera line: angle + type + focal + motion + DOF ---
    const cameraLine = generateCameraLine(panel, cameraMotionKey);
    if (cameraLine) {
        shotLines.push(`**运镜**: ${cameraLine}`);
    }

    // --- Atmosphere (timeOfDay + mood + emotion) ---
    const atmosphereLine = generateAtmosphereLine(panel, scene);
    if (atmosphereLine) {
        shotLines.push(`**氛围**: ${atmosphereLine}`);
    }

    // --- Speaker-attributed Dialogue ---
    if (panel.dialogue) {
        const dialogueLine = generateDialogueLine(panel, characters);
        shotLines.push(dialogueLine);
    }

    // --- Sound Design ---
    const soundLine = generateSoundDesignLine(panel);
    if (soundLine) {
        shotLines.push(`**音效**: ${soundLine}`);
    }

    // --- Text Overlays (sfxConfig) ---
    const textParams = generateTextOverlayLine(panel);
    if (textParams) {
        shotLines.push(`**字幕/文字**: ${textParams}`);
    }

    // --- Transition to next (with descriptive detail) ---
    const transitionLine = generateTransitionLine(panel);
    if (transitionLine) {
        shotLines.push(`**转场**: ${transitionLine}`);
    }

    // --- Shot Timeline (if available, include as-is for maximum detail) ---
    if (panel.shotTimeline) {
        shotLines.push('');
        shotLines.push(`**详细时间轴**:`);
        shotLines.push(panel.shotTimeline);
    }

    shotLines.push('');
    return shotLines;
}

// =============================================================================
// Fusion Description — Merge action + startFrame + camera into narrative
// =============================================================================

function generateFusionDescription(panel: Panel, action: string, scene: Scene): string {
    const parts: string[] = [];

    // Camera type (景别) as a prefix — e.g. "特写，"
    const cameraType = (panel as any).cameraType;
    if (cameraType && CAMERA_TYPE_CN[cameraType]) {
        parts.push(CAMERA_TYPE_CN[cameraType]);
    }

    // Start frame description gives the most vivid visual baseline
    const startFrameDesc = (panel as any).startFrameDescription;
    if (startFrameDesc) {
        parts.push(startFrameDesc);
    }

    // Main action
    if (action) {
        parts.push(action);
    }

    // Character info with acting direction
    if (panel.charactersOnScreen) {
        const names = splitCharactersString(panel.charactersOnScreen);
        const emotion = (panel as any).emotion;
        if (names.length > 0 && emotion) {
            parts.push(`${names.join('、')}，${emotion}`);
        }
    }

    return parts.join('，') || action;
}

// =============================================================================
// Inline Asset References — tie visual refs into the prompt
// =============================================================================

function generateInlineAssetRefs(panel: Panel, scene: Scene): string | null {
    const refs: string[] = [];

    // Start frame image
    if (panel.imageUrl) {
        refs.push(`分镜画面 @assets/01_start.jpg`);
    }

    // Scene reference image (background)
    const refImage = (scene as any).referenceImage;
    if (refImage?.imageUrl) {
        refs.push(`背景参考 @assets/03_style_ref.jpg`);
    }

    // Character references (inline mention)
    if (panel.charactersOnScreen) {
        const names = splitCharactersString(panel.charactersOnScreen);
        for (const name of names) {
            const sanitized = sanitizeFilename(name);
            refs.push(`${name}形象 @assets/${sanitized}_threeView.jpg`);
        }
    }

    return refs.length > 0 ? refs.join('，') : null;
}

// =============================================================================
// Camera Line — Technical cinematography description
// =============================================================================

function generateCameraLine(panel: Panel, cameraMotionKey: string | null | undefined): string {
    const parts: string[] = [];

    // Angle
    const cameraAngle = (panel as any).cameraAngle;
    if (cameraAngle && CAMERA_ANGLE_CN[cameraAngle]) {
        parts.push(CAMERA_ANGLE_CN[cameraAngle]);
    }

    // Shot type (景别)
    const cameraType = (panel as any).cameraType;
    if (cameraType && CAMERA_TYPE_CN[cameraType]) {
        parts.push(CAMERA_TYPE_CN[cameraType]);
    }

    // Focal length
    const focalLength = (panel as any).focalLength;
    if (focalLength) {
        parts.push(`焦距${focalLength}`);
    }

    // Camera motion with rhythm prefix
    if (cameraMotionKey) {
        const rhythmTag = (panel as any).rhythmTag;
        const speedPrefix = rhythmTag ? (RHYTHM_CN[rhythmTag] || '') : '';
        const motionCN = CAMERA_MOTION_CN[cameraMotionKey.toLowerCase()] || cameraMotionKey;
        parts.push(speedPrefix ? `${speedPrefix}${motionCN}` : motionCN);
    }

    // Depth of field
    const dof = (panel as any).depthOfField;
    if (dof && DEPTH_OF_FIELD_CN[dof]) {
        parts.push(DEPTH_OF_FIELD_CN[dof]);
    }

    return parts.join('，');
}

// =============================================================================
// Atmosphere — Light, Mood, Emotion
// =============================================================================

function generateAtmosphereLine(panel: Panel, scene: Scene): string {
    const parts: string[] = [];

    // Time of day → lighting description
    const timeOfDay = (panel as any).timeOfDay;
    if (timeOfDay && TIME_OF_DAY_CN[timeOfDay]) {
        parts.push(TIME_OF_DAY_CN[timeOfDay]);
    }

    // Scene mood
    const mood = (scene as any).mood;
    if (mood) {
        parts.push(mood);
    }

    // Character emotion (if distinct from scene mood)
    const emotion = (panel as any).emotion;
    if (emotion && emotion !== mood) {
        parts.push(`角色情绪：${emotion}`);
    }

    return parts.join('，');
}

// =============================================================================
// Sound Design — Parse soundDesignSpec JSON
// =============================================================================

function generateSoundDesignLine(panel: Panel): string | null {
    const specStr = (panel as any).soundDesignSpec;
    if (!specStr) return null;

    try {
        const spec = JSON.parse(specStr);
        const parts: string[] = [];

        if (spec.bgm) {
            const bgm = typeof spec.bgm === 'string' ? spec.bgm : spec.bgm.description || spec.bgm.type;
            if (bgm) parts.push(`配乐：${bgm}`);
        }

        if (spec.soundEffects && Array.isArray(spec.soundEffects)) {
            const sfxDescs = spec.soundEffects
                .map((sfx: any) => sfx.description || sfx.type || sfx.name)
                .filter(Boolean);
            if (sfxDescs.length > 0) {
                parts.push(`音效：${sfxDescs.join('、')}`);
            }
        }

        if (spec.voiceLine) {
            parts.push(`旁白/台词：${spec.voiceLine}`);
        }

        return parts.length > 0 ? parts.join('；') : null;
    } catch {
        return null;
    }
}

// =============================================================================
// Text Overlay — Parse sfxConfig JSON (often used for text layers)
// =============================================================================

function generateTextOverlayLine(panel: Panel): string | null {
    const sfxStr = (panel as any).sfxConfig;
    if (!sfxStr) return null;

    try {
        const config = JSON.parse(sfxStr);
        // Structure: { text, style, position }
        if (config.text) {
            const parts: string[] = [config.text];
            if (config.position) {
                // e.g. "center", "bottom-left", or coordinates
                parts.unshift(`[${config.position}]`);
            }
            if (config.style) {
                parts.push(`(${config.style})`);
            }
            return parts.join(' ');
        }
        return null;
    } catch {
        return null;
    }
}

// =============================================================================
// Speaker-Attributed Dialogue
// =============================================================================

function generateDialogueLine(panel: Panel, characters: Character[]): string {
    const dialogue = panel.dialogue || '';
    const emotion = (panel as any).emotion;

    // Try to identify the speaker from charactersOnScreen
    if (panel.charactersOnScreen) {
        const names = splitCharactersString(panel.charactersOnScreen);
        if (names.length === 1) {
            // Single character on screen = speaker is clear
            const speaker = names[0];
            const emotionNote = emotion ? `，${emotion}` : '';
            return `**对白**: ${speaker}说"${dialogue}"${emotionNote}`;
        } else if (names.length > 1) {
            // Multiple characters — try to match dialogue content with char name
            const matchedSpeaker = names.find(n => dialogue.includes(n));
            if (matchedSpeaker) {
                const emotionNote = emotion ? `，${emotion}` : '';
                return `**对白**: ${matchedSpeaker}说"${dialogue}"${emotionNote}`;
            }
            // Default: first character speaks with acting note
            const emotionNote = emotion ? `，${emotion}` : '';
            return `**对白**: ${names[0]}说"${dialogue}"${emotionNote}`;
        }
    }

    // Fallback: no speaker attribution
    return `**对白**: "${dialogue}"`;
}

// =============================================================================
// Transition Line — with descriptive detail
// =============================================================================

function generateTransitionLine(panel: Panel): string | null {
    const transitionType = (panel as any).transitionType;
    if (!transitionType) return null;

    const transitionCN = TRANSITION_CN[transitionType] || transitionType;

    // Add descriptive context for special transitions
    if (transitionType === 'fade') {
        return `→ ${transitionCN}（画面渐暗后渐亮）`;
    }
    if (transitionType === 'dissolve') {
        return `→ ${transitionCN}（画面交叉融合过渡）`;
    }

    return `→ ${transitionCN}`;
}

// =============================================================================
// Narrative Label — contextual header
// =============================================================================

function getNarrativeLabel(panel: Panel): string {
    // Use rhythmTag for narrative context
    const rhythmTag = (panel as any).rhythmTag;
    if (rhythmTag) {
        const rhythmDesc = RHYTHM_CN[rhythmTag];
        if (rhythmDesc) return `・${rhythmDesc}`;
    }

    // Use emotion for narrative context
    const emotion = (panel as any).emotion;
    if (emotion) return `・${emotion}`;

    return '';
}

// =============================================================================
// Character Section (Enhanced)
// =============================================================================

function generateCharacterSection(panels: Panel[], characters: Character[]): string[] {
    const lines: string[] = [];
    const uniqueCharNames = new Set<string>();
    const involvedCharacters: Character[] = [];

    panels.forEach(p => {
        if (p.charactersOnScreen) {
            const names = splitCharactersString(p.charactersOnScreen);
            names.forEach(n => {
                if (n) uniqueCharNames.add(n);
            });
        }
    });

    uniqueCharNames.forEach(name => {
        const char = characters.find(c => c.name === name);
        if (char) involvedCharacters.push(char);
    });

    if (uniqueCharNames.size > 0) {
        lines.push(`### 角色`);
        lines.push(`出场角色: ${Array.from(uniqueCharNames).join("、")}`);
        involvedCharacters.forEach(char => {
            const sanitizedName = sanitizeFilename(char.name);
            // Consolidated to 'assets' folder
            const baseRefPath = `assets/${sanitizedName}`;

            // Cast to check for forms (passed from backend)
            const charWithForms = char as any;

            // Determine available images (similar logic to exporter)
            const refs: string[] = [];

            if (charWithForms.forms && charWithForms.forms.length > 0) {
                // Try to resolve default form
                let targetForm = charWithForms.forms.find((f: any) => f.id === char.defaultFormId);
                if (!targetForm) {
                    targetForm = charWithForms.forms.find((f: any) => f.name === 'default') || charWithForms.forms[0];
                }

                if (targetForm) {
                    if (targetForm.threeViewImageUrl) refs.push(`@${baseRefPath}_threeView.jpg (三视图)`);
                    if (targetForm.faceSheetImageUrl) refs.push(`@${baseRefPath}_face.jpg (面部特写)`);
                }
            }

            // Build character line with appearance info
            const charParts: string[] = [`**${char.name}**`];
            if (refs.length > 0) {
                charParts.push(refs.join(", "));
            }
            lines.push(`- ${charParts.join(" ")}`);
        });
        lines.push("");
    }
    return lines;
}
