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
            const refPath = `references/${sanitizedName}.jpg`;

            if (char.description) {
                // EXPLICIT REFERENCE for Omni Mode
                lines.push(`- **${char.name}** @${refPath}: ${char.description}`);
            } else {
                lines.push(`- **${char.name}** @${refPath}`);
            }
        });
        lines.push("");
    }

    // 3. Shot-by-Shot Detailed Breakdown
    lines.push(`### SHOT LIST`);
    panels.forEach((panel, index) => {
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

        lines.push(`#### Shot ${index + 1}`);
        lines.push(`- **Visual/Action**: ${action}`);
        lines.push(`- **Camera Movement**: ${cameraInfo}`);
        if (dialogue) lines.push(`- **Key Dialogue**: "${dialogue}"`);
        lines.push("");
    });

    return lines.join("\n");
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
