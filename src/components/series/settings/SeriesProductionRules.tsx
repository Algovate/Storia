import { Lock, Cog } from "lucide-react";
import { CompactSelect, SwitchRow } from "@/components/ui";

// Re-using constants from the main page or defining them here. 
// Ideally these should be in constants.ts
const VIDEO_MODELS = [
    { value: "local-ffmpeg", label: "镜头动效", badge: "快速", description: "基于镜头运动参数生成" },
    { value: "volcengine-seedance", label: "豆包 Seedance 1.5", badge: "推荐", description: "最高品质，首尾帧约束" },
    { value: "gptproto-sora2", label: "Sora 2 智能", badge: "4-25s", description: "自动选择最优 API 格式" },
];

const TTS_MODELS = [
    { value: "volcengine", label: "火山引擎", badge: "推荐", description: "豆包语音大模型" },
    { value: "gemini", label: "Gemini", badge: "备选", description: "Google Gemini TTS" },
];

const IMAGE_GEN_MODELS = [
    { value: "gemini", label: "Gemini 3 Pro Image", badge: "推荐", description: "多模态理解，高一致性" },
    { value: "doubao", label: "豆包·即梦", badge: "火山引擎", description: "风格化能力强" },
];

const IMAGE_RESOLUTIONS = [
    { value: "1K", label: "1K", badge: "标准" },
    { value: "2K", label: "2K", badge: "高清" },
    { value: "4K", label: "4K", badge: "超高清" },
];

interface SeriesProductionRulesProps {
    formState: {
        imageGenModel: string;
        videoModel: string;
        imageResolution: string;
        highFidelityMode: boolean;
        ttsModel: string;
        toneGuideline: string;
        lockImageGenModel: boolean;
        lockVideoModel: boolean;
        lockImageResolution: boolean;
        lockHighFidelityMode: boolean;
    };
    updateField: (key: string, value: unknown) => void;
}

export function SeriesProductionRules({ formState, updateField }: SeriesProductionRulesProps) {
    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold">生产规范</h3>
                <p className="text-sm text-muted-foreground">制定硬性生产标准与锁定参数</p>
            </div>

            <div className="p-4 rounded-lg bg-primary/5 border border-primary/10 flex items-start gap-3">
                <Lock className="h-5 w-5 text-primary mt-0.5" />
                <div className="space-y-1">
                    <h4 className="text-sm font-medium text-primary">关于参数锁定</h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                        开启“锁定”开关后，该参数将强制应用到本系列下的所有剧集项目中，且在项目中不可修改。这有助于保持全系列的技术规格统一。
                    </p>
                </div>
            </div>

            <div className="p-6 rounded-xl border bg-card shadow-sm grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Image Model Lock */}
                <div className="space-y-4">
                    <CompactSelect
                        label="图像生成模型"
                        value={formState.imageGenModel}
                        options={IMAGE_GEN_MODELS}
                        onChange={(v) => updateField("imageGenModel", v)}
                    />
                    <SwitchRow
                        icon={Lock}
                        label="锁定图像模型"
                        description="所有剧集必须使用此模型"
                        checked={formState.lockImageGenModel}
                        onCheckedChange={(v) => updateField("lockImageGenModel", v)}
                    />
                </div>

                {/* Video Model Lock */}
                <div className="space-y-4">
                    <CompactSelect
                        label="视频生成模型"
                        value={formState.videoModel}
                        options={VIDEO_MODELS}
                        onChange={(v) => updateField("videoModel", v)}
                    />
                    <SwitchRow
                        icon={Lock}
                        label="锁定视频模型"
                        description="所有剧集必须使用此模型"
                        checked={formState.lockVideoModel}
                        onCheckedChange={(v) => updateField("lockVideoModel", v)}
                    />
                </div>

                {/* Resolution Lock */}
                <div className="space-y-4">
                    <CompactSelect
                        label="图像分辨率"
                        value={formState.imageResolution}
                        options={IMAGE_RESOLUTIONS}
                        onChange={(v) => updateField("imageResolution", v)}
                    />
                    <SwitchRow
                        icon={Lock}
                        label="锁定分辨率"
                        description="所有剧集限制为此分辨率"
                        checked={formState.lockImageResolution}
                        onCheckedChange={(v) => updateField("lockImageResolution", v)}
                    />
                </div>

                {/* High Fidelity Lock */}
                <div className="space-y-4">
                    <SwitchRow
                        icon={Cog}
                        label="高保真模式 (High Fidelity)"
                        description="启用 Nano Banana Pro 进行更严格的角色一致性控制"
                        checked={formState.highFidelityMode}
                        onCheckedChange={(v) => updateField("highFidelityMode", v)}
                    />
                    <SwitchRow
                        icon={Lock}
                        label="锁定高保真模式"
                        description="强制所有剧集开启或关闭此模式"
                        checked={formState.lockHighFidelityMode}
                        onCheckedChange={(v) => updateField("lockHighFidelityMode", v)}
                    />
                </div>
            </div>

            <div className="p-6 rounded-xl border bg-card shadow-sm space-y-6">
                <h4 className="text-sm font-medium">音频规范</h4>
                <CompactSelect
                    label="默认 TTS 模型"
                    value={formState.ttsModel}
                    options={TTS_MODELS}
                    onChange={(v) => updateField("ttsModel", v)}
                />
                <div className="space-y-3">
                    <label className="text-sm font-medium text-muted-foreground">文案语气指南</label>
                    <textarea
                        placeholder="描述系列的整体语气风格，如：温暖治愈、紧张刺激、幽默轻松..."
                        value={formState.toneGuideline}
                        onChange={(e) => updateField("toneGuideline", e.target.value)}
                        className="w-full min-h-[120px] p-4 rounded-lg border border-input bg-background/50 focus:bg-background text-sm leading-relaxed resize-y focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                    />
                </div>
            </div>
        </div>
    );
}
