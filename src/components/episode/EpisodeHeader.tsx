"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookText, LayoutGrid, Settings, Edit2, Check, X, Loader2, Info, Film } from "lucide-react";
import { Button, HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui";
import { cn } from "@/lib/infra/utils";
import { UnifiedTopBar, TopBarDivider, Branding } from "@/components/layout";
import { UserMenu } from "@/components/auth/UserMenu";
import { useEpisode } from "@/hooks/useEpisode";

interface EpisodeHeaderProps {
    episodeId: string;
    episodeName?: string;
    seriesId?: string;
    seriesName?: string;
    className?: string;
    center?: React.ReactNode;
    children?: React.ReactNode;
    // Inline edit props
    onNameUpdate?: (newName: string) => Promise<{ success: boolean; message?: string }>;
    isUpdating?: boolean;
}

export function EpisodeHeader({
    episodeId,
    episodeName,
    seriesId,
    seriesName,
    className,
    center,
    children,
    onNameUpdate,
    isUpdating = false
}: EpisodeHeaderProps) {
    const pathname = usePathname();
    const [isEditing, setIsEditing] = useState(false);
    const [editingName, setEditingName] = useState(episodeName || "");
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const buttonClickRef = useRef(false);

    const tabs = useMemo(() => [
        {
            id: "story",
            label: "剧本创作",
            href: `/episodes/${episodeId}/story`,
            icon: BookText,
            active: pathname.includes("/story"),
        },
        {
            id: "panels",
            label: "导演分镜",
            href: `/episodes/${episodeId}/panels`,
            icon: LayoutGrid,
            active: pathname.includes("/panels"),
        },
        {
            id: "settings",
            label: "设置",
            href: `/episodes/${episodeId}/settings`,
            icon: Settings,
            active: pathname.includes("/settings"),
        },
    ], [episodeId, pathname]);

    // Update editing name when episodeName changes externally
    useEffect(() => {
        if (!isEditing) {
            setEditingName(episodeName || "");
        }
    }, [episodeName, isEditing]);

    // Focus input when entering edit mode
    useEffect(() => {
        if (isEditing && inputRef.current) {
            inputRef.current.focus();
            inputRef.current.select();
        }
    }, [isEditing]);

    useEffect(() => {
        const activeTab = tabs.find((tab) => tab.active);
        if (!activeTab) {
            return;
        }
        document.title = `${activeTab.label} - 好剧工坊`;
    }, [pathname, tabs]);

    const handleStartEdit = () => {
        setEditingName(episodeName || "");
        setError(null);
        setIsEditing(true);
    };

    const handleCancel = () => {
        setEditingName(episodeName || "");
        setError(null);
        buttonClickRef.current = false;
        setIsEditing(false);
    };

    const handleSave = async () => {
        const trimmedName = editingName.trim();

        // Validation
        if (!trimmedName) {
            setError("剧集名称不能为空");
            return;
        }

        const MAX_NAME_LENGTH = 100;
        if (trimmedName.length > MAX_NAME_LENGTH) {
            setError(`剧集名称不能超过${MAX_NAME_LENGTH}个字符`);
            return;
        }

        if (trimmedName === episodeName) {
            setIsEditing(false);
            return;
        }

        if (!onNameUpdate) {
            setIsEditing(false);
            return;
        }

        setIsSaving(true);
        setError(null);

        try {
            const result = await onNameUpdate(trimmedName);
            if (result.success) {
                setIsEditing(false);
            } else {
                setError(result.message || "保存失败");
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "保存失败");
        } finally {
            setIsSaving(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter") {
            e.preventDefault();
            handleSave();
        } else if (e.key === "Escape") {
            e.preventDefault();
            handleCancel();
        }
    };

    const handleBlur = () => {
        // Don't auto-save if user clicked a button (save/cancel)
        if (buttonClickRef.current) {
            buttonClickRef.current = false;
            return;
        }

        // Only auto-save on blur if name has changed and is valid
        const MAX_NAME_LENGTH = 100;
        if (editingName.trim() !== episodeName && editingName.trim().length > 0 && editingName.trim().length <= MAX_NAME_LENGTH) {
            handleSave();
        } else if (editingName.trim() === episodeName) {
            setIsEditing(false);
        }
    };

    const handleButtonMouseDown = () => {
        buttonClickRef.current = true;
    };

    const leftContent = (
        <div className="flex items-center gap-4">
            <div className="flex items-center">
                <Branding variant="compact" className="mr-3" />

                {seriesId && seriesName && (
                    <>
                        <TopBarDivider />
                        <Link href={`/series/${seriesId}`} className="hover:underline hover:text-primary transition-colors">
                            <span className="font-medium text-sm text-muted-foreground hover:text-foreground hidden sm:block max-w-[150px] truncate">
                                {seriesName}
                            </span>
                        </Link>
                    </>
                )}

                <TopBarDivider />
                {isEditing && onNameUpdate ? (
                    <div className="flex items-center gap-2">
                        <div className="relative">
                            <input
                                ref={inputRef}
                                type="text"
                                value={editingName}
                                onChange={(e) => {
                                    setEditingName(e.target.value);
                                    setError(null);
                                }}
                                onKeyDown={handleKeyDown}
                                onBlur={handleBlur}
                                disabled={isSaving || isUpdating}
                                maxLength={100} // Matches schema validation
                                className={cn(
                                    "px-2 py-1 rounded border bg-background text-sm font-medium",
                                    "focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary",
                                    "min-w-[120px] max-w-[200px]",
                                    error && "border-destructive"
                                )}
                            />
                            {error && (
                                <div className="absolute top-full left-0 mt-1 px-2 py-1 text-xs text-destructive bg-destructive/10 rounded border border-destructive/20 whitespace-nowrap z-50">
                                    {error}
                                </div>
                            )}
                            {!error && editingName.length > 80 && (
                                <div className="absolute top-full left-0 mt-1 px-2 py-0.5 text-xs text-amber-600 bg-amber-50 dark:bg-amber-900/20 rounded whitespace-nowrap z-50">
                                    {editingName.length}/100
                                </div>
                            )}
                        </div>
                        <div className="flex items-center gap-1">
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={handleSave}
                                onMouseDown={handleButtonMouseDown}
                                disabled={isSaving || isUpdating}
                                title="保存"
                            >
                                {isSaving || isUpdating ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                    <Check className="h-3 w-3 text-green-600" />
                                )}
                            </Button>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={handleCancel}
                                onMouseDown={handleButtonMouseDown}
                                disabled={isSaving || isUpdating}
                                title="取消"
                            >
                                <X className="h-3 w-3 text-muted-foreground" />
                            </Button>
                        </div>
                    </div>
                ) : (
                    <div className="flex items-center gap-2 group">
                        <span className="font-medium text-sm truncate max-w-[200px] text-foreground">
                            {episodeName || "剧集"}
                        </span>
                        {onNameUpdate && (
                            <button
                                onClick={handleStartEdit}
                                className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-muted rounded"
                                title="点击编辑剧集名称"
                            >
                                <Edit2 className="h-3 w-3 text-muted-foreground" />
                            </button>
                        )}
                    </div>
                )}
            </div>

            <nav className="flex items-center space-x-1">
                {tabs.map((tab) => (
                    <Link key={tab.id} href={tab.href}>
                        <div
                            className={cn(
                                "flex items-center px-3 py-1.5 rounded-md text-sm font-medium transition-colors",
                                tab.active
                                    ? "bg-primary/10 text-primary"
                                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                            )}
                        >
                            <tab.icon className="mr-2 h-4 w-4" />
                            {tab.label}
                        </div>
                    </Link>
                ))}
            </nav>
        </div>
    );

    const { episode } = useEpisode({ episodeId });

    const rightContent = (
        <div className="flex items-center space-x-2">
            {children}

            {episode?.brief && (
                <HoverCard openDelay={0}>
                    <HoverCardTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-foreground" title="剧情梗概">
                            <Info className="h-5 w-5" />
                        </Button>
                    </HoverCardTrigger>
                    <HoverCardContent className="w-80 max-h-[80vh] overflow-y-auto" align="end" sideOffset={8}>
                        <div className="space-y-4">
                            <h4 className="font-semibold text-sm">剧情梗概</h4>
                            <div className="text-sm text-foreground/90 whitespace-pre-wrap leading-relaxed">{episode.brief.synopsis}</div>

                            {(episode.brief.goal || episode.brief.hook || episode.brief.cliffhanger) && (
                                <div className="border-t border-border/50 pt-3 flex flex-col gap-3">
                                    {episode.brief.goal && (
                                        <div className="space-y-1">
                                            <h5 className="text-xs font-medium text-muted-foreground">本集目标</h5>
                                            <p className="text-sm bg-muted/40 p-2 rounded">{episode.brief.goal}</p>
                                        </div>
                                    )}
                                    {episode.brief.hook && (
                                        <div className="space-y-1">
                                            <h5 className="text-xs font-medium text-muted-foreground">开篇钩子</h5>
                                            <p className="text-sm bg-muted/40 p-2 rounded">{episode.brief.hook}</p>
                                        </div>
                                    )}
                                    {episode.brief.cliffhanger && (
                                        <div className="space-y-1">
                                            <h5 className="text-xs font-medium text-muted-foreground">结尾悬念</h5>
                                            <p className="text-sm bg-muted/40 p-2 rounded">{episode.brief.cliffhanger}</p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </HoverCardContent>
                </HoverCard>
            )}

            <div className="pl-2 border-l border-border/50 ml-2">
                <UserMenu />
            </div>
        </div>
    );

    return (
        <UnifiedTopBar
            left={leftContent}
            center={center}
            right={rightContent}
            className={className}
        />
    );
}
