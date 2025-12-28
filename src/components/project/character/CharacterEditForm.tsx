import { Button, Textarea, Input } from "@/components/ui";
import { Save, X } from "lucide-react";
import { VOICES } from "@/config/voice";
import type { Character, VoiceConfig } from "@/types/project";

interface CharacterEditFormProps {
    editData: {
        name: string;
        description: string;
        appearance: string;
        clothing: string;
        colors: string;
        gender: string;
        ageRange: string;
        voiceConfig: VoiceConfig;
    };
    onEditDataChange: (data: CharacterEditFormProps["editData"]) => void;
    onSave: () => void;
    onCancel: () => void;
}

export function CharacterEditForm({ editData, onEditDataChange, onSave, onCancel }: CharacterEditFormProps) {
    return (
        <div className="space-y-3">
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">名称</label>
                <Input
                    value={editData.name}
                    onChange={(e) => onEditDataChange({ ...editData, name: e.target.value })}
                    className="h-8 text-sm mt-1"
                />
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">简介</label>
                <Textarea
                    value={editData.description}
                    onChange={(e) => onEditDataChange({ ...editData, description: e.target.value })}
                    className="min-h-[60px] text-sm mt-1 resize-none"
                />
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">外貌</label>
                <Textarea
                    value={editData.appearance}
                    onChange={(e) => onEditDataChange({ ...editData, appearance: e.target.value })}
                    className="min-h-[60px] text-sm mt-1 resize-none"
                />
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">服装</label>
                <Input
                    value={editData.clothing}
                    onChange={(e) => onEditDataChange({ ...editData, clothing: e.target.value })}
                    className="h-8 text-sm mt-1"
                />
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">配色</label>
                <Input
                    value={editData.colors}
                    onChange={(e) => onEditDataChange({ ...editData, colors: e.target.value })}
                    className="h-8 text-sm mt-1"
                    placeholder="如: 蓝色, 白色"
                />
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">性别</label>
                <select
                    value={editData.gender}
                    onChange={(e) => onEditDataChange({ ...editData, gender: e.target.value })}
                    className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                >
                    <option value="">未设置</option>
                    <option value="male">男</option>
                    <option value="female">女</option>
                    <option value="other">其他</option>
                </select>
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">年龄感</label>
                <select
                    value={editData.ageRange}
                    onChange={(e) => onEditDataChange({ ...editData, ageRange: e.target.value })}
                    className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                >
                    <option value="">未设置</option>
                    <option value="child">儿童</option>
                    <option value="teen">青少年</option>
                    <option value="adult">成人</option>
                    <option value="elder">老年</option>
                </select>
            </div>

            {/* Voice Configuration Section */}
            <div className="pt-2 border-t">
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-2 block">音线配置</label>

                <div className="space-y-2">
                    <div>
                        <label className="text-[10px] text-muted-foreground">基础音色</label>
                        <select
                            value={editData.voiceConfig.voiceId}
                            onChange={(e) => onEditDataChange({
                                ...editData,
                                voiceConfig: { ...editData.voiceConfig, voiceId: e.target.value }
                            })}
                            className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                        >
                            {VOICES.map(voice => (
                                <option key={voice.id} value={voice.id}>
                                    {voice.name} ({voice.gender === 'male' ? '男' : '女'})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="text-[10px] text-muted-foreground">音色</label>
                        <select
                            value={editData.voiceConfig.timbre || ""}
                            onChange={(e) => onEditDataChange({
                                ...editData,
                                voiceConfig: {
                                    ...editData.voiceConfig,
                                    timbre: e.target.value ? (e.target.value as 'light' | 'thick') : undefined
                                }
                            })}
                            className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                        >
                            <option value="">默认</option>
                            <option value="light">轻</option>
                            <option value="thick">厚</option>
                        </select>
                    </div>

                    <div>
                        <label className="text-[10px] text-muted-foreground">语速</label>
                        <select
                            value={editData.voiceConfig.speed || ""}
                            onChange={(e) => onEditDataChange({
                                ...editData,
                                voiceConfig: {
                                    ...editData.voiceConfig,
                                    speed: e.target.value ? (e.target.value as 'slow' | 'normal' | 'fast') : undefined
                                }
                            })}
                            className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                        >
                            <option value="">默认 (normal)</option>
                            <option value="slow">慢</option>
                            <option value="normal">中</option>
                            <option value="fast">快</option>
                        </select>
                    </div>

                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            id="emotionVariation"
                            checked={editData.voiceConfig.emotionVariation || false}
                            onChange={(e) => onEditDataChange({
                                ...editData,
                                voiceConfig: {
                                    ...editData.voiceConfig,
                                    emotionVariation: e.target.checked
                                }
                            })}
                            className="h-4 w-4 rounded border-gray-300"
                        />
                        <label htmlFor="emotionVariation" className="text-[10px] text-muted-foreground">
                            支持情绪变化
                        </label>
                    </div>

                    <div>
                        <label className="text-[10px] text-muted-foreground">说话习惯</label>
                        <Input
                            value={editData.voiceConfig.speechHabits || ""}
                            onChange={(e) => onEditDataChange({
                                ...editData,
                                voiceConfig: {
                                    ...editData.voiceConfig,
                                    speechHabits: e.target.value || undefined
                                }
                            })}
                            className="h-8 text-sm mt-1"
                            placeholder="如：喜欢用'嗯'开头"
                        />
                    </div>
                </div>
            </div>
            <div className="flex gap-2 pt-2">
                <Button size="sm" variant="outline" onClick={onCancel} className="flex-1">
                    <X className="h-3.5 w-3.5 mr-1" />
                    取消
                </Button>
                <Button size="sm" onClick={onSave} className="flex-1">
                    <Save className="h-3.5 w-3.5 mr-1" />
                    保存
                </Button>
            </div>
        </div>
    );
}
