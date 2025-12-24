"use client";

import { Card, CardContent } from "@/components/ui";
import { Button } from "@/components/ui";
import { ArrowRight, Lightbulb } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface NextStepSuggestionProps {
    projectId: string;
    project: {
        story?: { scenes?: any[] } | null;
        characters?: Array<{ referenceImage?: { isConfirmed: boolean } | null }>;
        panels?: Array<{ imageUrl?: string | null }>;
    } | null;
}

export function NextStepSuggestion({ projectId, project }: NextStepSuggestionProps) {
    const router = useRouter();

    if (!project) return null;

    const hasStory = !!project.story;
    const hasScenes = (project.story?.scenes?.length ?? 0) > 0;
    const hasCharacters = (project.characters?.length ?? 0) > 0;
    const hasConfirmedRefs = project.characters?.some((c) => c.referenceImage?.isConfirmed) ?? false;
    const hasPanels = (project.panels?.length ?? 0) > 0;
    const hasGeneratedPanels = project.panels?.some((p) => p.imageUrl) ?? false;

    let suggestion: { message: string; action: string; href: string } | null = null;

    if (!hasStory) {
        suggestion = {
            message: "开始创建你的故事，输入故事文本后系统会自动解析为分镜",
            action: "输入故事",
            href: `/projects/${projectId}/story`,
        };
    } else if (!hasConfirmedRefs) {
        suggestion = {
            message: "故事已解析完成，现在需要生成并确认角色母图以确保一致性",
            action: "管理角色",
            href: `/projects/${projectId}/characters`,
        };
    } else if (!hasPanels) {
        suggestion = {
            message: "角色已确认，现在可以编辑分镜并开始生成漫画格",
            action: "编辑分镜",
            href: `/projects/${projectId}/panels`,
        };
    } else if (!hasGeneratedPanels) {
        suggestion = {
            message: "分镜已准备就绪，可以开始生成漫画格了",
            action: "开始生成",
            href: `/projects/${projectId}/panels`,
        };
    } else {
        suggestion = {
            message: "漫画格已生成完成，可以导出你的作品了",
            action: "导出作品",
            href: `/projects/${projectId}/export`,
        };
    }

    if (!suggestion) return null;

    return (
        <Card className="border-primary/20 bg-primary/5">
            <CardContent className="p-4">
                <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 mt-0.5">
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                            <Lightbulb className="h-4 w-4 text-primary" />
                        </div>
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm text-muted-foreground mb-2">{suggestion.message}</p>
                        <Link href={suggestion.href}>
                            <Button size="sm" variant="default" className="gap-2">
                                {suggestion.action}
                                <ArrowRight className="h-3 w-3" />
                            </Button>
                        </Link>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

