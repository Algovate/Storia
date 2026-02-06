
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, MonitorPlay, MessageSquare, Image as ImageIcon, Wand2, Settings2, FileText, Music, Shield, RefreshCw } from "lucide-react";
import { useModels } from "../useModels";
import { useAIConfig } from "../useAIConfig";
import { AIModels } from "@/lib/config/loader";
import { MODEL_TYPES } from "@/lib/constants/model-types";
import { ModelSelector } from "./ModelSelector";

interface ModelSectionProps {
    title: string;
    description: string;
    icon: React.ReactNode;
    children: React.ReactNode;
}

function ModelSection({ title, description, icon, children }: ModelSectionProps) {
    return (
        <Card className="border shadow-sm">
            <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                    <div className="p-2 bg-primary/10 rounded-lg text-primary">
                        {icon}
                    </div>
                    <div>
                        <CardTitle className="text-lg">{title}</CardTitle>
                        <CardDescription>{description}</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {children}
            </CardContent>
        </Card>
    );
}

export function ModelAssignment() {
    const { models, isLoading: isLoadingModels } = useModels();
    const { config, isLoading: isLoadingConfig, updateModelMapping, isSaving } = useAIConfig();

    if (isLoadingModels || isLoadingConfig) {
        return (
            <div className="flex items-center justify-center p-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                <span className="ml-2 text-muted-foreground">正在加载配置...</span>
            </div>
        );
    }

    if (!config) {
        return (
            <div className="p-6 text-center text-muted-foreground border border-dashed rounded-lg">
                无法加载配置，请刷新重试。
            </div>
        );
    }

    // Helper to render a selector with less boilerplate
    const renderSelector = (
        label: string,
        configKey: keyof AIModels,
        modelType: string,
        description?: string
    ) => (
        <ModelSelector
            label={label}
            description={description}
            configKey={configKey}
            modelType={modelType}
            currentValue={config.models[configKey] || "default"}
            models={models}
            isSaving={isSaving}
            onUpdate={updateModelMapping}
        />
    );

    return (
        <div className="space-y-6">
            <ModelSection
                title="故事与文本"
                description="故事生成、解析、优化相关的文本模型配置"
                icon={<FileText className="h-5 w-5" />}
            >
                {renderSelector("故事解析", "story_parse", MODEL_TYPES.TEXT, "自然语言转分镜")}
                {renderSelector("故事生成", "story_generation", MODEL_TYPES.TEXT, "创意故事生成")}
                {renderSelector("故事优化", "story_improvement", MODEL_TYPES.TEXT, "文本润色与改进")}
                {renderSelector("剧本生成", "story_script", MODEL_TYPES.TEXT, "分镜前的剧本生成")}
                {renderSelector("动作分析", "action_analysis", MODEL_TYPES.TEXT, "分析动作语义与分镜参数")}
                {renderSelector("漫画模式检测", "comic_mode_detection", MODEL_TYPES.TEXT, "故事类型与风格分析")}
            </ModelSection>

            <ModelSection
                title="图像生成"
                description="角色、场景、分镜图像生成模型"
                icon={<ImageIcon className="h-5 w-5" />}
            >
                {renderSelector("图像生成", "image_generation", MODEL_TYPES.IMAGE, "基础分镜与资源生成")}
                {renderSelector("高保真图像", "high_fidelity_image_generation", MODEL_TYPES.IMAGE, "多角色强一致性场景")}
                {renderSelector("图像编辑", "image_edit", MODEL_TYPES.IMAGE, "画面局部重绘与修改")}
            </ModelSection>

            <ModelSection
                title="视频制作"
                description="视频感知、导演规划与 Prompt 生成"
                icon={<MonitorPlay className="h-5 w-5" />}
            >
                {renderSelector("视频导演", "video_director", MODEL_TYPES.TEXT, "运镜与蒙太奇规划")}
                {renderSelector("视频感知", "video_perception", MODEL_TYPES.TEXT, "视觉与语音参数分析")}
                {renderSelector("视频 Prompt", "video_prompt_generation", MODEL_TYPES.TEXT, "生成视频模型专用提示词")}
                {renderSelector("视频生成", "video_generation", MODEL_TYPES.VIDEO, "分镜视频生成")}
                {renderSelector("角色参考视频", "character_ref_video", MODEL_TYPES.VIDEO, "角色 360 度展示视频")}
            </ModelSection>

            <ModelSection
                title="音频制作"
                description="TTS 与音频导演配置"
                icon={<Music className="h-5 w-5" />}
            >
                {renderSelector("音频导演", "audio_director", MODEL_TYPES.TEXT, "音效与配乐规划")}
                {renderSelector("语音合成 (TTS)", "tts", MODEL_TYPES.TTS, "角色配音与旁白")}
            </ModelSection>

            <ModelSection
                title="辅助功能"
                description="审核、检测与时间轴规划"
                icon={<Settings2 className="h-5 w-5" />}
            >
                {renderSelector("内容审核", "content_sanitizer", MODEL_TYPES.TEXT, "文本安全过滤")}
                {renderSelector("相似度检查", "similarity_check", MODEL_TYPES.TEXT, "生成一致性校验")}
                {renderSelector("Shot Timeline", "shot_timeline_analysis", MODEL_TYPES.TEXT, "分镜时间轴规划")}
            </ModelSection>
        </div>
    );
}
