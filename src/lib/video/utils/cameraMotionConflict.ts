import type { ShotTimelinePlan } from "@/types/keyframes";

const CAMERA_MOTION_HINTS: Record<string, string[]> = {
    zoom_in: ["zoomin", "pushin", "推进", "推镜", "推近"],
    zoom_out: ["zoomout", "pullout", "拉远", "拉镜", "后拉"],
    pan_left: ["panleft", "leftpan", "左移", "左摇", "向左"],
    pan_right: ["panright", "rightpan", "右移", "右摇", "向右"],
    shake: ["shake", "jitter", "抖动", "晃动", "手持"],
    static: ["static", "locked", "lockoff", "固定", "定镜", "静止"],
};

function normalizeCameraText(value: string | null | undefined): string {
    if (!value) return "";
    return value
        .toLowerCase()
        .replace(/[\s,.:;()\-_/\\]/g, "");
}

export function hasCameraMotionConflict(
    panelCameraMotion: string | null | undefined,
    shotTimelinePlan: ShotTimelinePlan | null
): boolean {
    if (!panelCameraMotion || !shotTimelinePlan?.phases?.length) return false;

    const firstPhaseCameraInfo = normalizeCameraText(shotTimelinePlan.phases[0]?.cameraInfo);
    if (!firstPhaseCameraInfo) return false;

    const normalizedMotion = normalizeCameraText(panelCameraMotion);
    const hints = CAMERA_MOTION_HINTS[normalizedMotion] || [normalizedMotion];
    const matched = hints.some((hint) => hint && firstPhaseCameraInfo.includes(hint));
    return !matched;
}
