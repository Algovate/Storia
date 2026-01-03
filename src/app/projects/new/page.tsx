"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Input, ChipSelector, CompactSelect } from "@/components/ui";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, type RepresentationType } from "@/lib/styleProfiles";
import { Sparkles, Loader2, AlertCircle, ArrowLeft, Clock, Volume2 } from "lucide-react";

const DURATION_OPTIONS = [
    { value: "60", label: "30-60秒", badge: "短视频" },
    { value: "180", label: "2-3分钟", badge: "推荐" },
    { value: "300", label: "5分钟", badge: "长片" },
];

const TTS_OPTIONS = [
    { value: "volcengine", label: "火山引擎", badge: "推荐", description: "300+ 高品质音色" },
    { value: "gemini", label: "Gemini TTS", badge: "多语言", description: "Google 语音" },
];

export default function NewProjectPage() {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Form state
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [ttsModel, setTtsModel] = useState("volcengine");
    const [representationType, setRepresentationType] = useState<RepresentationType>("comic");
    const [stylePreset, setStylePreset] = useState<string | null>(null);
    const [styleDetail, setStyleDetail] = useState("");
    const [targetDuration, setTargetDuration] = useState("180");

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        try {
            const response = await fetch("/api/projects", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name,
                    description,
                    ttsModel,
                    representationType,
                    stylePreset,
                    styleDetail,
                    targetDuration: parseInt(targetDuration),
                }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "创建项目失败");
            }

            const project = await response.json();
            router.push(`/projects/${project.id}`);
        } catch (err) {
            setError(err instanceof Error ? err.message : "创建项目失败");
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <div className="min-h-screen bg-background flex flex-col">
            {/* Minimal Header */}
            <header className="border-b bg-background/95 backdrop-blur-sm sticky top-0 z-50">
                <div className="max-w-2xl mx-auto px-4 h-14 flex items-center gap-3">
                    <Link href="/" className="p-2 -ml-2 rounded-lg hover:bg-muted transition-colors">
                        <ArrowLeft className="h-5 w-5" />
                    </Link>
                    <div className="flex items-center gap-2">
                        <Sparkles className="h-5 w-5 text-primary" />
                        <h1 className="text-lg font-semibold">新建项目</h1>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="flex-1 py-6">
                <div className="max-w-2xl mx-auto px-4">
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Error Alert */}
                        {error && (
                            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-center gap-3">
                                <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0" />
                                <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
                            </div>
                        )}

                        {/* Basic Info Section */}
                        <div className="p-4 rounded-xl bg-card/50 border space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                                    项目名称 <span className="text-red-500">*</span>
                                </label>
                                <Input
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="例如：小灯泡的故事"
                                    required
                                    maxLength={100}
                                    disabled={isLoading}
                                    className="h-10"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                                    项目描述 <span className="text-muted-foreground">(可选)</span>
                                </label>
                                <textarea
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder="简单描述你的故事..."
                                    maxLength={500}
                                    disabled={isLoading}
                                    className="w-full min-h-[80px] p-3 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-y"
                                />
                            </div>
                        </div>

                        {/* Style Section */}
                        <div className="p-4 rounded-xl bg-card/50 border space-y-4">
                            <ChipSelector
                                label="表现类型"
                                options={REPRESENTATION_TYPES.map(t => ({ value: t.value, label: t.label }))}
                                value={representationType}
                                onChange={(v) => { setRepresentationType(v as RepresentationType); setStylePreset(null); }}
                                note="必选"
                            />
                            <ChipSelector
                                label="类型内风格"
                                options={STYLE_PRESET_CATALOG[representationType].map(p => ({ value: p.id, label: p.label }))}
                                value={stylePreset}
                                onChange={setStylePreset}
                                allowNull
                                note="可选"
                            />
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                                    细化描述 <span className="text-muted-foreground">(可选)</span>
                                </label>
                                <Input
                                    value={styleDetail}
                                    onChange={(e) => setStyleDetail(e.target.value)}
                                    placeholder="例如：noir lighting, gritty texture..."
                                    disabled={isLoading}
                                    className="h-9"
                                />
                            </div>
                        </div>

                        {/* Duration & TTS Section */}
                        <div className="p-4 rounded-xl bg-card/50 border space-y-4">
                            <div className="space-y-2">
                                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                                    <Clock className="h-3.5 w-3.5" />
                                    目标时长
                                </label>
                                <div className="flex flex-wrap gap-2">
                                    {DURATION_OPTIONS.map((opt) => (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() => setTargetDuration(opt.value)}
                                            className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${targetDuration === opt.value
                                                ? "bg-primary text-primary-foreground shadow-sm"
                                                : "bg-muted/50 hover:bg-muted text-foreground"
                                                }`}
                                        >
                                            <span>{opt.label}</span>
                                            {opt.badge && (
                                                <span className={`ml-1.5 text-[10px] px-1.5 py-0.5 rounded ${targetDuration === opt.value
                                                    ? "bg-primary-foreground/20"
                                                    : "bg-muted"
                                                    }`}>
                                                    {opt.badge}
                                                </span>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                                    <Volume2 className="h-3.5 w-3.5" />
                                    语音合成 <span className="text-muted-foreground">(创建后不可改)</span>
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                    {TTS_OPTIONS.map((opt) => (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() => setTtsModel(opt.value)}
                                            className={`flex flex-col items-start p-3 rounded-lg border-2 text-left transition-all ${ttsModel === opt.value
                                                ? "border-primary bg-primary/5"
                                                : "border-transparent bg-muted/30 hover:bg-muted/50"
                                                }`}
                                        >
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-medium">{opt.label}</span>
                                                <span className={`text-[10px] px-1.5 py-0.5 rounded ${ttsModel === opt.value
                                                    ? "bg-primary/20 text-primary"
                                                    : "bg-muted text-muted-foreground"
                                                    }`}>
                                                    {opt.badge}
                                                </span>
                                            </div>
                                            <span className="text-xs text-muted-foreground mt-0.5">{opt.description}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Submit */}
                        <div className="flex items-center justify-between pt-2">
                            <Link href="/">
                                <Button type="button" variant="ghost" size="sm" disabled={isLoading}>
                                    取消
                                </Button>
                            </Link>
                            <Button type="submit" disabled={isLoading || !name.trim()} size="lg">
                                {isLoading ? (
                                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" />创建中...</>
                                ) : (
                                    <><Sparkles className="mr-2 h-4 w-4" />创建项目</>
                                )}
                            </Button>
                        </div>
                    </form>
                </div>
            </main>
        </div>
    );
}
