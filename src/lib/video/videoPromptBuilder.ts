/**
 * Video Prompt Builder
 * 
 * Helper functions for camera motion and emotion descriptions.
 * Note: The main prompt building logic has been moved to templatePromptBuilder.ts
 * and aiSoraPrompt.ts which use the unified template engine.
 */

// =============================================================================
// Camera Motion Descriptions
// =============================================================================

const CAMERA_MOTION_DESCRIPTIONS: Record<string, string> = {
    // Static
    'static': 'static camera, fixed frame',
    'none': 'static camera',

    // Pan movements
    'pan-left': 'camera slowly pans left',
    'pan-right': 'camera slowly pans right',
    'pan': 'camera pans horizontally',

    // Tilt movements
    'tilt-up': 'camera tilts upward',
    'tilt-down': 'camera tilts downward',
    'tilt': 'camera tilts vertically',

    // Zoom movements
    'zoom-in': 'camera smoothly zooms in',
    'zoom-out': 'camera smoothly zooms out',
    'zoom': 'camera zooms',

    // Dolly/Track movements
    'dolly-in': 'camera dollies forward toward subject',
    'dolly-out': 'camera dollies backward from subject',
    'dolly': 'camera moves on dolly track',
    'track-left': 'camera tracks left following subject',
    'track-right': 'camera tracks right following subject',
    'track': 'camera tracks alongside subject',

    // Complex movements
    'orbit': 'camera orbits around subject',
    'crane-up': 'camera cranes upward',
    'crane-down': 'camera cranes downward',
    'handheld': 'handheld camera with subtle movement',
    'steadicam': 'smooth steadicam following shot',

    // Push/Pull
    'push-in': 'camera pushes in toward subject',
    'pull-out': 'camera pulls back from subject',
};

// =============================================================================
// Camera Angle Descriptions
// =============================================================================

const CAMERA_ANGLE_DESCRIPTIONS: Record<string, string> = {
    'eye-level': 'eye-level shot',
    'low-angle': 'low angle shot looking up',
    'high-angle': 'high angle shot looking down',
    'bird-eye': "bird's eye view from above",
    'worm-eye': "worm's eye view from below",
    'dutch': 'dutch angle tilted frame',
    'over-shoulder': 'over the shoulder shot',
    'pov': 'point of view shot',
};

// =============================================================================
// Emotion/Mood Descriptions
// =============================================================================

const EMOTION_DESCRIPTIONS: Record<string, string> = {
    // Positive emotions
    'happy': 'joyful and uplifting atmosphere',
    'excited': 'energetic and dynamic mood',
    'peaceful': 'calm and serene atmosphere',
    'hopeful': 'hopeful and optimistic tone',
    'romantic': 'romantic and tender mood',

    // Negative emotions
    'sad': 'melancholic and somber atmosphere',
    'angry': 'intense and aggressive mood',
    'fearful': 'tense and suspenseful atmosphere',
    'anxious': 'uneasy and nervous mood',

    // Neutral/Complex
    'mysterious': 'mysterious and intriguing atmosphere',
    'nostalgic': 'nostalgic and wistful mood',
    'dramatic': 'dramatic and intense atmosphere',
    'contemplative': 'thoughtful and reflective mood',
    'neutral': 'neutral atmosphere',
};

// =============================================================================
// Exported Helper Functions
// =============================================================================

/**
 * Get camera motion description for a motion type
 */
export function getCameraMotionDescription(motion: string): string | null {
    return CAMERA_MOTION_DESCRIPTIONS[motion.toLowerCase()] || null;
}

/**
 * Get emotion description for an emotion type
 */
export function getEmotionDescription(emotion: string): string | null {
    return EMOTION_DESCRIPTIONS[emotion.toLowerCase()] || null;
}