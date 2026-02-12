"use client";

import { StoryKnowledgeBase } from "@/lib/ai/story/types";
import { Button } from "@/components/ui/Button";
import { Download, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { useState, useEffect } from "react";

interface OutlineCharacterColumnProps {
    seriesId: string;
    storyBible: StoryKnowledgeBase;
}

export function OutlineCharacterColumn({ seriesId, storyBible }: OutlineCharacterColumnProps) {
    const [isImporting, setIsImporting] = useState(false);
    const [existingCharacterNames, setExistingCharacterNames] = useState<Set<string>>(new Set());

    // Fetch existing characters from library
    useEffect(() => {
        fetch(`/api/series/${seriesId}/characters`)
            .then(res => res.ok ? res.json() : [])
            .then(data => {
                const names = new Set<string>(data.map((c: { name: string }) => c.name));
                setExistingCharacterNames(names);
            })
            .catch(() => {/* ignore */ });
    }, [seriesId]);

    const handleImportCharacters = async () => {
        if (!storyBible?.characters || storyBible.characters.length === 0) {
            alert('没有角色可导入');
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
                throw new Error('Import failed');
            }

            const result = await res.json();

            if (result.data.skipped > 0) {
                alert(`成功导入 ${result.data.imported} 个角色\n跳过 ${result.data.skipped} 个已存在的角色`);
            } else {
                alert(`成功导入 ${result.data.imported} 个角色到角色库`);
            }
        } catch (error) {
            console.error('Import error:', error);
            alert('导入失败，请重试');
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
                                const exists = existingCharacterNames.has(char.name);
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
