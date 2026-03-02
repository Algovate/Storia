"use client";

import { StoryKnowledgeBase } from "@/lib/ai/story/types";
import { Button } from "@/components/ui/Button";
import { Download, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ui/Toast";

interface OutlineCharacterColumnProps {
    seriesId: string;
    storyBible: StoryKnowledgeBase;
}

function extractCharacterNames(payload: unknown): string[] {
    if (Array.isArray(payload)) {
        return payload
            .map((item) => (typeof item === "object" && item && "name" in item ? String((item as { name: unknown }).name) : ""))
            .map((name) => name.trim())
            .filter(Boolean);
    }

    if (
        payload &&
        typeof payload === "object" &&
        "data" in payload &&
        Array.isArray((payload as { data: unknown }).data)
    ) {
        return extractCharacterNames((payload as { data: unknown[] }).data);
    }

    return [];
}

export function OutlineCharacterColumn({ seriesId, storyBible }: OutlineCharacterColumnProps) {
    const [isImporting, setIsImporting] = useState(false);
    const [existingCharacterNames, setExistingCharacterNames] = useState<Set<string>>(new Set());
    const { success, error: showError, warning } = useToast();

    const refreshExistingCharacterNames = useCallback(
        async (showWarningOnError: boolean) => {
            try {
                const res = await fetch(`/api/series/${seriesId}/characters`);
                if (!res.ok) {
                    throw new Error("角色库读取失败");
                }

                const payload = await res.json();
                const names = new Set(extractCharacterNames(payload));
                setExistingCharacterNames(names);
            } catch {
                if (showWarningOnError) {
                    warning("读取角色库失败，已存在状态可能不准确");
                }
            }
        },
        [seriesId, warning]
    );

    // Fetch existing characters from library
    useEffect(() => {
        void refreshExistingCharacterNames(false);
    }, [refreshExistingCharacterNames]);

    const handleImportCharacters = async () => {
        if (!storyBible?.characters || storyBible.characters.length === 0) {
            warning("没有角色可导入");
            return;
        }

        setIsImporting(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/characters/import-from-bible`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ characters: storyBible.characters })
            });

            if (!res.ok) {
                const errorPayload = await res.json().catch(() => null);
                const message =
                    errorPayload && typeof errorPayload === "object" && "error" in errorPayload
                        ? String((errorPayload as { error: unknown }).error)
                        : "导入失败";
                throw new Error(message);
            }

            const result = await res.json();
            const importedCount = Number(result?.data?.imported ?? 0);
            const skippedCount = Number(result?.data?.skipped ?? 0);
            const importedNames = extractCharacterNames(result?.data?.characters);

            if (importedNames.length > 0) {
                setExistingCharacterNames((prev) => {
                    const merged = new Set(prev);
                    importedNames.forEach((name) => merged.add(name.trim()));
                    return merged;
                });
            } else {
                await refreshExistingCharacterNames(false);
            }

            if (importedCount > 0 && skippedCount > 0) {
                success(`成功导入 ${importedCount} 个角色，跳过 ${skippedCount} 个已存在角色`);
            } else if (importedCount > 0) {
                success(`成功导入 ${importedCount} 个角色到角色库`);
            } else if (skippedCount > 0) {
                warning(`未导入新角色，已跳过 ${skippedCount} 个角色`);
            } else {
                warning("未检测到可导入角色");
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : "导入失败，请重试";
            showError(message);
        } finally {
            setIsImporting(false);
        }
    };

    return (
        <div className="col-span-3 flex flex-col gap-4 overflow-hidden h-full">
            <div className="border rounded-xl bg-card shadow-sm flex flex-col h-full overflow-hidden transition-all hover:shadow-md">
                <div className="p-3 border-b bg-muted/30 backdrop-blur-sm flex items-center justify-between sticky top-0 z-10">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                        角色阵容 <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded-full">{storyBible.characters?.length || 0}</span>
                    </h3>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleImportCharacters}
                        disabled={isImporting || !storyBible.characters?.length}
                        className="h-7 text-xs px-2 hover:bg-primary/10 hover:text-primary transition-colors"
                    >
                        <Download className="w-3.5 h-3.5 mr-1" />
                        {isImporting ? '导入...' : '导入到库'}
                    </Button>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar p-3">
                    {storyBible.characters && storyBible.characters.length > 0 ? (
                        <div className="space-y-3">
                            {storyBible.characters.map((char, idx) => {
                                const exists = existingCharacterNames.has(char.name.trim());
                                return (
                                    <div key={idx} className={`group p-3.5 rounded-lg border shadow-sm transition-all hover:shadow-md ${exists ? 'bg-primary/5 border-primary/20' : 'bg-card hover:bg-muted/20 hover:border-primary/20'}`}>
                                        <div className="flex justify-between items-start mb-2">
                                            <span className="font-bold text-sm text-foreground/90 group-hover:text-primary transition-colors">{char.name}</span>
                                            {exists && (
                                                <div className="bg-background rounded-full p-0.5 shadow-sm">
                                                    <CheckCircle2 className="w-4 h-4 text-primary" />
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex flex-wrap gap-1.5 mb-2.5">
                                            {char.gender && char.gender !== 'Unknown' && (
                                                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-5 font-normal bg-muted text-muted-foreground/80">
                                                    {char.gender}
                                                </Badge>
                                            )}
                                            {char.ageRange && char.ageRange !== 'Unknown' && (
                                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 font-normal border-muted-foreground/30 text-muted-foreground/80">
                                                    {char.ageRange}
                                                </Badge>
                                            )}
                                        </div>

                                        {char.description && (
                                            <p className="text-xs text-muted-foreground/90 line-clamp-3 leading-relaxed group-hover:text-foreground/80 transition-colors">
                                                {char.description}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                            <span className="text-xs">暂无角色数据</span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
