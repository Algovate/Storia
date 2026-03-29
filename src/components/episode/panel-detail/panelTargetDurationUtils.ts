import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";

export interface TargetDurationConfig {
    minDuration: number;
    maxDuration: number;
    defaultDuration: number;
    supportedDurations: number[];
    isDiscreteModel: boolean;
}

export function getTargetDurationConfig(
    modelCapabilities: VideoModelCapabilities | null
): TargetDurationConfig {
    const minDuration = modelCapabilities?.minDuration ?? 4;
    const maxDuration = modelCapabilities?.maxDuration ?? 12;
    const defaultDuration = modelCapabilities?.defaultDuration ?? modelCapabilities?.maxDuration ?? 12;
    const supportedDurations = [...(modelCapabilities?.supportedDurations ?? [])].sort((a, b) => a - b);

    return {
        minDuration,
        maxDuration,
        defaultDuration,
        supportedDurations,
        isDiscreteModel: supportedDurations.length > 0,
    };
}

export function buildRecommendedDurationOptions(config: TargetDurationConfig): number[] {
    if (config.supportedDurations.length > 0) {
        return config.supportedDurations;
    }

    const options: number[] = [];
    for (let duration = config.minDuration; duration <= config.maxDuration; duration += 1) {
        options.push(duration);
    }
    return options;
}

export function shouldAutoSelectDefaultDuration(
    videoModel: string | null | undefined,
    targetDuration: number | null,
    onTargetDurationChange?: (duration: number | null) => void
): boolean {
    return Boolean(videoModel && onTargetDurationChange && targetDuration === null);
}

export function formatDurationSeconds(duration: number): string {
    return Number.isInteger(duration) ? String(duration) : duration.toFixed(1).replace(/\.0$/, "");
}

export function getCustomDurationError(rawValue: string, config: TargetDurationConfig): string | null {
    if (!rawValue.trim()) {
        return "请输入时长";
    }

    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed) || parsed <= 0) {
        return "请输入有效秒数";
    }

    if (parsed < config.minDuration || parsed > config.maxDuration) {
        return `请输入 ${formatDurationSeconds(config.minDuration)} - ${formatDurationSeconds(config.maxDuration)} 秒`;
    }

    return null;
}

export function getModelDurationHint(config: TargetDurationConfig): string {
    if (config.isDiscreteModel) {
        return `模型原生支持 ${config.supportedDurations.map(formatDurationSeconds).join("/")} 秒；你设定的时长会在生成时按模型规则对齐`;
    }

    return `可输入 ${formatDurationSeconds(config.minDuration)} - ${formatDurationSeconds(config.maxDuration)} 秒`;
}
