"use client";

import Link from "next/link";
import { Image as ImageIcon, Video, Mic, MessageSquare, ArrowRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useRequireAdmin } from "@/hooks/useRequireAdmin";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { MODEL_TYPES, MODEL_TYPE_LABELS } from "@/lib/constants/model-types";

export default function PlaygroundLandingPage() {
    const { isLoading } = useRequireAdmin();

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <LoadingSpinner size="lg" text="正在验证权限..." />
            </div>
        );
    }

    const categories = [
        {
            id: MODEL_TYPES.IMAGE,
            title: MODEL_TYPE_LABELS[MODEL_TYPES.IMAGE] + "生成",
            description: "测试 Gemini、豆包、Flux 等文生图模型。",
            icon: ImageIcon,
            href: "/admin/playground/image",
            color: "text-blue-500",
            bgColor: "bg-blue-500/10",
        },
        {
            id: MODEL_TYPES.VIDEO,
            title: MODEL_TYPE_LABELS[MODEL_TYPES.VIDEO] + "生成",
            description: "测试文生视频与图生视频能力。",
            icon: Video,
            href: "/admin/playground/video",
            color: "text-purple-500",
            bgColor: "bg-purple-500/10",
        },
        {
            id: MODEL_TYPES.TTS,
            title: MODEL_TYPE_LABELS[MODEL_TYPES.TTS] + "合成",
            description: "评估语音合成模型与声音克隆。",
            icon: Mic,
            href: "/admin/playground/tts",
            color: "text-amber-500",
            bgColor: "bg-amber-500/10",
        },
        {
            id: MODEL_TYPES.TEXT,
            title: MODEL_TYPE_LABELS[MODEL_TYPES.TEXT],
            description: "实验提示词工程与大模型响应。",
            icon: MessageSquare,
            href: "/admin/playground/text",
            color: "text-green-500",
            bgColor: "bg-green-500/10",
        },
    ];

    return (
        <div className="min-h-screen bg-background p-8">
            <div className="max-w-5xl mx-auto space-y-8">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">模型试验场</h1>
                    <p className="text-muted-foreground mt-2 text-lg">
                        选择类别来测试与评估不同的 AI 模型。
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {categories.map((category) => (
                        <Link key={category.id} href={category.href} className="block group h-full">
                            <Card className="h-full transition-all hover:border-primary/50 hover:shadow-md cursor-pointer">
                                <CardHeader>
                                    <div className="flex items-start justify-between">
                                        <div className={`p-3 rounded-lg ${category.bgColor} ${category.color} mb-4`}>
                                            <category.icon className="w-6 h-6" />
                                        </div>
                                        <ArrowRight className="w-5 h-5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity -translate-x-2 group-hover:translate-x-0" />
                                    </div>
                                    <CardTitle className="text-xl">{category.title}</CardTitle>
                                    <CardDescription className="text-base mt-2">
                                        {category.description}
                                    </CardDescription>
                                </CardHeader>
                            </Card>
                        </Link>
                    ))}
                </div>
            </div>
        </div>
    );
}
