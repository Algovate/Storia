"use client";

import { useMemo } from "react";
import { Card, CardContent } from "@/components/ui";
import { Button } from "@/components/ui";
import { ArrowRight, Lightbulb } from "lucide-react";
import Link from "next/link";

interface NextStepSuggestionProps {
    episodeId: string;
    episode: {
        story?: {
            scenes?: Array<{
                id: string;
                name?: string | null;
                referenceImage?: { isConfirmed: boolean; imageUrl?: string | null } | null;
            }>;
        } | null;
        characters?: Array<{
            id: string;
            name: string;
            defaultForm?: {
                threeViewImageUrl?: string | null;
                faceSheetImageUrl?: string | null;
                itemDesignImageUrl?: string | null;
                actionPoseImageUrl?: string | null;
                outfitDesignImageUrl?: string | null;
            } | null;
        }>;
        items?: Array<{
            id: string;
            name: string;
            imageUrl?: string | null;
        }>;
        panels?: Array<{ imageUrl?: string | null }>;
    } | null;
}

export function NextStepSuggestion({ episodeId, episode }: NextStepSuggestionProps) {
    const suggestion = useMemo(() => {
        if (!episode) return null;

        const hasStory = !!episode.story;
        const hasPanels = (episode.panels?.length ?? 0) > 0;
        const hasGeneratedPanels = episode.panels?.some((p) => p.imageUrl) ?? false;

        // Check character references
        const charactersWithConfirmedRefs =
            episode.characters?.filter((c) => {
                const f = c.defaultForm;
                return !!(f && (f.faceSheetImageUrl || f.threeViewImageUrl || f.actionPoseImageUrl || f.outfitDesignImageUrl || f.itemDesignImageUrl));
            }) || [];
        const hasAllCharacterRefs =
            episode.characters && episode.characters.length > 0
                ? charactersWithConfirmedRefs.length === episode.characters.length
                : true;

        // Check scene references
        const scenesWithConfirmedRefs =
            episode.story?.scenes?.filter((s) => s.referenceImage?.imageUrl) || [];
        const hasAllSceneRefs =
            episode.story?.scenes && episode.story.scenes.length > 0
                ? scenesWithConfirmedRefs.length === episode.story.scenes.length
                : true;

        // Check item references
        const itemsWithRefs =
            episode.items?.filter((i) => i.imageUrl) || [];
        const hasAllItemRefs =
            episode.items && episode.items.length > 0
                ? itemsWithRefs.length === episode.items.length
                : true;

        const missingCharacterCount =
            (episode.characters?.length || 0) - charactersWithConfirmedRefs.length;
        const missingSceneCount =
            (episode.story?.scenes?.length || 0) - scenesWithConfirmedRefs.length;
        const missingItemCount = (episode.items?.length || 0) - itemsWithRefs.length;

        const totalMissing = missingCharacterCount + missingSceneCount + missingItemCount;

        if (!hasStory) {
            return {
                message: "开始创建你的故事，输入故事文本后系统会自动解析为分镜",
                action: "输入故事",
                href: `/episodes/${episodeId}/story`,
            };
        } else if (!hasAllCharacterRefs || !hasAllSceneRefs || !hasAllItemRefs) {
            const missingTypes: string[] = [];
            if (missingCharacterCount > 0) {
                missingTypes.push(`${missingCharacterCount} 个角色`);
            }
            if (missingSceneCount > 0) {
                missingTypes.push(`${missingSceneCount} 个场景`);
            }
            if (missingItemCount > 0) {
                missingTypes.push(`${missingItemCount} 个物品`);
            }

            return {
                message: `发现 ${totalMissing} 个资源缺少参考图（${missingTypes.join("、")}），建议先生成以确保视觉一致性`,
                action: "生成参考图",
                href: `/episodes/${episodeId}/story`,
            };
        } else if (!hasPanels) {
            return {
                message: "参考图已确认，现在可以编辑分镜并开始生成漫画格",
                action: "编辑分镜",
                href: `/episodes/${episodeId}/panels`,
            };
        } else if (!hasGeneratedPanels) {
            return {
                message: "分镜已准备就绪，可以开始生成漫画格了",
                action: "开始生成",
                href: `/episodes/${episodeId}/panels`,
            };
        } else {
            return {
                message: "漫画格已生成完成，可以导出你的作品了",
                action: "导出作品",
                href: `/episodes/${episodeId}/export`,
            };
        }
    }, [episodeId, episode]);

    if (!episode || !suggestion) return null;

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
