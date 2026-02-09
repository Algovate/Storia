import { Scene, Panel, Character } from "@prisma/client";
import { parseShotSpec } from "@/types/shotSpec";
import { sanitizeFilename, splitCharactersString } from "../filenameUtils";

export function generateOmniRefPrompt(scene: Scene, panels: Panel[], characters: Character[]): string {
    const lines: string[] = [];

    // --- Omni Reference Mode Prompt ---
    // Focus: Maximum Detail, Control, Atmosphere, and Technical Specs

    // 1. Global Scene & Atmosphere
    lines.push(`### SCENE & ATMOSPHERE`);
    lines.push(`Environment: ${scene.description || "General setting"}`);
    // Extract time of day or lighting if possible from description or explicitly add if we had that data
    lines.push("");

    // 2. Character Roster & Appearance
    const charSection = generateCharacterSection(panels, characters);
    if (charSection.length > 0) {
        lines.push(...charSection);
    }

    // 3. Shot-by-Shot Detailed Breakdown
    lines.push(`### SHOT LIST`);
    panels.forEach((panel, index) => {
        lines.push(...processPanelShotDetails(panel, index));
    });

    return lines.join("\n");
}

function processPanelShotDetails(panel: Panel, index: number): string[] {
    const shotLines: string[] = [];
    let action = panel.action || panel.imagePrompt || "";
    let cameraInfo = "Static";
    let dialogue = panel.dialogue || "";
    let cameraKey = panel.cameraMotion;

    if (panel.shotSpecJson) {
        const spec = parseShotSpec(panel.shotSpecJson);
        if (spec && spec.type === 'video') {
            if (spec.parameters?.cameraMotion) cameraKey = spec.parameters.cameraMotion;
            if (spec.inputs.positivePrompt) action = spec.inputs.positivePrompt;
        }
    }

    if (cameraKey) cameraInfo = mapCameraMotion(cameraKey);

    shotLines.push(`#### Shot ${index + 1}`);
    shotLines.push(`- **Visual/Action**: ${action}`);
    shotLines.push(`- **Camera Movement**: ${cameraInfo}`);
    if (dialogue) shotLines.push(`- **Key Dialogue**: "${dialogue}"`);

    // Insert Shot Timeline if available (Omni Ref / Sora Mode)
    if (panel.shotTimeline) {
        shotLines.push("");
        shotLines.push(`**Detailed Shot Timeline**:`);
        shotLines.push(panel.shotTimeline);
    }

    shotLines.push("");
    return shotLines;
}

function mapCameraMotion(motion: string): string {
    const map: Record<string, string> = {
        'zoom_in': 'Zoom In',
        'zoom_out': 'Zoom Out',
        'pan_left': 'Pan Left',
        'pan_right': 'Pan Right',
        'static': 'Static Frame',
        'shake': 'Handheld Shake',
        'tilt_up': 'Tilt Up',
        'tilt_down': 'Tilt Down',
        'follow': 'Tracking/Follow Shot'
    };
    return map[motion.toLowerCase()] || 'Static Frame';
}

function numToChinese(num: number): string {
    return String(num);
}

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
        lines.push(`### CHARACTERS`);
        lines.push(`Active Characters: ${Array.from(uniqueCharNames).join(", ")}`);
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
                    if (targetForm.threeViewImageUrl) refs.push(`@${baseRefPath}_threeView.jpg (Three View)`);
                    if (targetForm.faceSheetImageUrl) refs.push(`@${baseRefPath}_face.jpg (Face Close-up)`);
                    if (targetForm.actionPoseImageUrl) refs.push(`@${baseRefPath}_action.jpg (Action Pose)`);
                    if (targetForm.outfitDesignImageUrl) refs.push(`@${baseRefPath}_outfit.jpg (Outfit)`);
                }
            }

            // Fallback for prompt if logic fails or no forms logic applies yet (safe default)
            if (refs.length === 0) {
                refs.push(`@${baseRefPath}.jpg`);
            }

            const refString = refs.join(", ");

            if (char.description) {
                // EXPLICIT REFERENCE for Omni Mode
                lines.push(`- **${char.name}** ${refString}: ${char.description}`);
            } else {
                lines.push(`- **${char.name}** ${refString}`);
            }
        });
        lines.push("");
    }
    return lines;
}
