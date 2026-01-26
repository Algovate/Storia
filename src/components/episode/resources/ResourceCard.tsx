import { useState, useEffect, ReactNode } from "react";
import Image from "next/image";
import { Button, Badge } from "@/components/ui";
import {
    Loader2, Check, Wand2, ChevronDown, ChevronUp,
    Edit2, Eye, Link2, LucideIcon
} from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { ArtifactHistoryButton } from "@/components/artifacts/ArtifactHistoryButton";
import type { ResourceType } from "@/lib/artifacts/resourceArtifactMap";

interface ResourceUsage {
    scenes?: Array<{ id: string; name: string | null; order: number }>;
    panels?: Array<{ id: string; order: number }>;
}

interface ResourceCardProps<T> {
    resource: T & {
        id: string;
        name: string;
        imageUrl?: string | null;
        thumbnailUrl?: string | null;
        isConfirmed?: boolean;
    };
    isGenerating?: boolean;
    isExpanded: boolean;
    onGenerate?: () => void;
    onDryRun?: () => void;
    onConfirm?: () => void;
    onImageClick?: () => void;
    onToggleExpand: () => void;
    onEdit?: () => void;
    onUpload?: (file: File) => Promise<void>;
    episodeId?: string;

    // Customization
    icon: LucideIcon;
    renderHeader?: (resource: T) => ReactNode;
    renderDetails?: (resource: T) => ReactNode;
    renderBadges?: (resource: T) => ReactNode;
    editButtonLabel?: string;
    uploadTooltip?: string;
    generateTooltip?: string;
    usageApiPath?: string;

    // Artifact history
    resourceType?: ResourceType; // For artifact history
    showHistoryButton?: boolean; // Show history button
}

export function ResourceCard<T extends Record<string, any>>({
    resource,
    isGenerating = false,
    isExpanded,
    onGenerate,
    onDryRun,
    onConfirm,
    onImageClick,
    onToggleExpand,
    onEdit,
    onUpload,
    episodeId,
    icon: Icon,
    renderHeader,
    renderDetails,
    renderBadges,
    editButtonLabel = "编辑资料",
    uploadTooltip = "上传参考图",
    generateTooltip, // Will default based on context
    usageApiPath,
    resourceType,
    showHistoryButton = false,
}: ResourceCardProps<T>) {
    const hasImage = !!resource.imageUrl;
    const isConfirmed = resource.isConfirmed || false;
    const [usage, setUsage] = useState<ResourceUsage | null>(null);
    const [loadingUsage, setLoadingUsage] = useState(false);
    const [isUploading, setIsUploading] = useState(false);

    // 加载使用情况
    useEffect(() => {
        if (isExpanded && episodeId && usageApiPath && !usage && !loadingUsage) {
            setLoadingUsage(true);
            fetch(usageApiPath)
                .then(res => res.ok ? res.json() : null)
                .then(data => setUsage(data))
                .catch(() => setUsage(null))
                .finally(() => setLoadingUsage(false));
        }
    }, [isExpanded, episodeId, usageApiPath, usage, loadingUsage]);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file && onUpload) {
            try {
                setIsUploading(true);
                await onUpload(file);
            } finally {
                setIsUploading(false);
                // Clear the input value so the same file can be selected again if needed
                e.target.value = "";
            }
        }
    };

    return (
        <div
            className={cn(
                "relative rounded-xl overflow-hidden border",
                "bg-card card-hover",
                isConfirmed && "ring-1 ring-green-500/50 border-green-500/50 bg-green-50/5 dark:bg-green-900/10",
                isExpanded && "ring-1 ring-primary/20",
                "group"
            )}
        >
            {/* Collapsed Header */}
            <div
                className="flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={onToggleExpand}
            >
                {/* Thumbnail */}
                <div className="relative h-14 w-14 rounded-full overflow-hidden shrink-0 border bg-muted/50 shadow-sm ring-2 ring-background group-hover:scale-105 transition-transform duration-300">
                    {resource.thumbnailUrl || resource.imageUrl ? (
                        <Image
                            src={resource.thumbnailUrl || resource.imageUrl!}
                            alt={resource.name}
                            fill
                            className={cn(
                                "object-cover",
                                resourceType === "character" ? "object-top" : "object-center"
                            )}
                            sizes="56px"
                        />
                    ) : (
                        <div className="absolute inset-0 flex items-center justify-center bg-muted/30">
                            {isGenerating || isUploading ? (
                                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                            ) : (
                                <Icon className="h-6 w-6 text-muted-foreground/20" />
                            )}
                        </div>
                    )}
                    {/* Status indicator */}
                    {isConfirmed && (
                        <div className="absolute bottom-0 right-0 h-4 w-4 rounded-full bg-green-500 flex items-center justify-center border-[1.5px] border-white dark:border-zinc-900 shadow-sm">
                            <Check className="h-2.5 w-2.5 text-white" />
                        </div>
                    )}
                    {hasImage && !isConfirmed && (
                        <div className="absolute bottom-0 right-0 h-4 w-4 rounded-full bg-amber-400 flex items-center justify-center border-[1.5px] border-white dark:border-zinc-900 animate-pulse shadow-sm" />
                    )}
                </div>

                {/* Info - Custom Header */}
                <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
                    {renderHeader ? renderHeader(resource) : (
                        <h4 className="font-bold text-sm truncate text-foreground/90">{resource.name}</h4>
                    )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    {onUpload && (
                        <>
                            <input
                                type="file"
                                id={`upload-${resource.id}`}
                                className="hidden"
                                accept="image/*"
                                onChange={handleFileChange}
                                disabled={isUploading || isGenerating}
                            />
                            <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 rounded-full hover:bg-muted"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    document.getElementById(`upload-${resource.id}`)?.click();
                                }}
                                disabled={isUploading || isGenerating}
                                title={uploadTooltip}
                            >
                                {isUploading ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Edit2 className="h-4 w-4" /> // Using Edit2 as Upload icon alternative if Link2 is confuse, or we should import "Upload"
                                )}
                            </Button>
                        </>
                    )}
                    {onGenerate && (
                        <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 rounded-full hover:bg-muted"
                            onClick={(e) => {
                                e.stopPropagation();
                                onGenerate();
                            }}
                            onContextMenu={(e) => {
                                if (onDryRun) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    onDryRun();
                                }
                            }}
                            disabled={isGenerating || isUploading}
                            title={generateTooltip || (hasImage ? "重新生成 (右键预览)" : "AI 生成图片 (右键预览)")}
                        >
                            {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                        </Button>
                    )}
                    {hasImage && onConfirm && (
                        <Button
                            size="icon"
                            variant="ghost"
                            className={`h-8 w-8 rounded-full ${isConfirmed
                                ? 'bg-green-100 dark:bg-green-900/30 text-green-600'
                                : 'hover:bg-green-100 text-green-600'
                                }`}
                            onClick={(e) => {
                                e.stopPropagation();
                                if (!isConfirmed) {
                                    onConfirm();
                                }
                            }}
                            disabled={isConfirmed}
                            title={isConfirmed ? "已确认" : "确认图片"}
                        >
                            <Check className="h-4 w-4" />
                        </Button>
                    )}
                    <div className="w-px h-4 bg-border/50 mx-1"></div>
                    {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-muted-foreground dark:text-muted-foreground/90" />
                    ) : (
                        <ChevronDown className="h-4 w-4 text-muted-foreground dark:text-muted-foreground/90" />
                    )}
                </div>
            </div>

            {/* Expanded Content */}
            {isExpanded && (
                <div className="border-t p-4 space-y-4 animate-in slide-in-from-top-2 duration-300 bg-muted/10">
                    {/* Full Reference Image (Large) */}
                    {resource.imageUrl && (
                        <div
                            className={cn(
                                "relative w-full rounded-xl overflow-hidden bg-muted cursor-zoom-in group/image shadow-sm ring-1 ring-border/50",
                                resourceType === "character" ? "aspect-[3/4] max-h-[500px]" :
                                    resourceType === "item" ? "aspect-square max-h-[500px]" : "aspect-video"
                            )}
                            onClick={(e) => {
                                e.stopPropagation();
                                onImageClick?.();
                            }}
                        >
                            <Image
                                src={resource.imageUrl}
                                alt={resource.name}
                                fill
                                className={cn(
                                    "object-cover group-hover/image:scale-105 transition-transform duration-700",
                                    resourceType === "character" ? "object-top" : "object-center"
                                )}
                                sizes="(max-width: 360px) 100vw, 360px"
                            />
                            <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover/image:bg-black/20 transition-all duration-300">
                                <Eye className="h-8 w-8 text-white/0 group-hover/image:text-white/100 scale-90 group-hover/image:scale-100 transition-all duration-300 drop-shadow-md" />
                            </div>

                            {/* History Button (overlay) - shows on hover */}
                            {showHistoryButton && resourceType && (
                                <ArtifactHistoryButton
                                    resourceType={resourceType}
                                    resourceId={resource.id}
                                    variant="icon"
                                    resourceName={resource.name}
                                />
                            )}

                            {/* Floating Status */}
                            {isConfirmed && (
                                <div className="absolute top-3 right-3 bg-green-500/90 backdrop-blur-sm text-white text-[10px] px-2.5 py-1 rounded-full font-bold shadow-sm flex items-center gap-1.5 border border-white/20">
                                    <Check className="h-3 w-3" /> 已确认
                                </div>
                            )}
                        </div>
                    )}

                    {/* Resource Info */}
                    <div className="space-y-3">
                        {/* Custom Details */}
                        {renderDetails && renderDetails(resource)}

                        {/* Custom Badges */}
                        {renderBadges && (
                            <div className="flex gap-2 flex-wrap">
                                {renderBadges(resource)}
                            </div>
                        )}

                        {/* Usage Info */}
                        {usage && (usage.scenes && usage.scenes.length > 0 || usage.panels && usage.panels.length > 0) && (
                            <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20 p-3">
                                <div className="flex items-center gap-2 mb-2">
                                    <Link2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                                    <div className="text-[10px] font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wider">使用情况</div>
                                </div>
                                <div className="space-y-2 text-xs">
                                    {usage.scenes && usage.scenes.length > 0 && (
                                        <div>
                                            <span className="text-muted-foreground dark:text-muted-foreground/90">被 </span>
                                            <span className="font-semibold text-foreground">{usage.scenes.length} 个场景</span>
                                            <span className="text-muted-foreground dark:text-muted-foreground/90"> 使用：</span>
                                            <div className="mt-1 flex flex-wrap gap-1">
                                                {usage.scenes.slice(0, 5).map(scene => (
                                                    <Badge key={scene.id} variant="outline" className="text-[10px] bg-background/50 dark:bg-background/70">
                                                        {scene.name || `场景 ${scene.order + 1}`}
                                                    </Badge>
                                                ))}
                                                {usage.scenes.length > 5 && (
                                                    <span className="text-[10px] text-muted-foreground dark:text-muted-foreground/90">等 {usage.scenes.length} 个</span>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                    {usage.panels && usage.panels.length > 0 && (
                                        <div>
                                            <span className="text-muted-foreground dark:text-muted-foreground/90">被 </span>
                                            <span className="font-semibold text-foreground">{usage.panels.length} 个分镜</span>
                                            <span className="text-muted-foreground dark:text-muted-foreground/90"> 使用</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                        {loadingUsage && (
                            <div className="flex items-center gap-2 text-xs text-muted-foreground dark:text-muted-foreground/90">
                                <Loader2 className="h-3 w-3 animate-spin" />
                                <span>加载使用情况...</span>
                            </div>
                        )}

                        {/* History Button */}
                        {showHistoryButton && resourceType && (
                            <ArtifactHistoryButton
                                resourceType={resourceType}
                                resourceId={resource.id}
                                variant="button"
                                size="sm"
                                resourceName={resource.name}
                                className="w-full"
                            />
                        )}

                        {/* Edit Button */}
                        {onEdit && (
                            <Button
                                size="sm"
                                variant="outline"
                                className="w-full h-9 text-xs font-medium border-dashed hover:border-solid hover:bg-muted/50 transition-all"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onEdit();
                                }}
                            >
                                <Edit2 className="h-3.5 w-3.5 mr-2 opacity-50" />
                                {editButtonLabel}
                            </Button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
