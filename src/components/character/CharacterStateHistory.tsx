"use client";

import { useState, useEffect } from "react";
import { Loader2, History, Brain, Heart, Users, Activity } from "lucide-react";

interface CharacterStateSnapshot {
    id: string;
    characterId: string;
    projectId: string;
    episodeOrder: number;
    knowledgeState?: { knows?: string[]; doesntKnow?: string[]; suspects?: string[] } | null;
    relationships?: Array<{ targetId: string; relation: string; sentiment: string; intensity: number }> | null;
    emotionalState?: string | null;
    physicalState?: string | null;
    createdAt: string;
    project?: {
        id: string;
        name: string;
        episodeNumber?: number | null;
        seasonNumber?: number | null;
    } | null;
}

interface CharacterStateHistoryProps {
    characterId: string;
    characterName?: string;
}

export function CharacterStateHistory({ characterId, characterName }: CharacterStateHistoryProps) {
    const [isLoading, setIsLoading] = useState(true);
    const [history, setHistory] = useState<CharacterStateSnapshot[]>([]);
    const [name, setName] = useState(characterName || "");

    useEffect(() => {
        async function fetchHistory() {
            try {
                const res = await fetch(`/api/characters/${characterId}/state-history`);
                if (res.ok) {
                    const data = await res.json();
                    setHistory(data.history || []);
                    if (data.character?.name) {
                        setName(data.character.name);
                    }
                }
            } catch (error) {
                console.error("Failed to fetch character state history:", error);
            } finally {
                setIsLoading(false);
            }
        }
        fetchHistory();
    }, [characterId]);

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
        );
    }

    if (history.length === 0) {
        return (
            <div className="text-center py-8 border-2 border-dashed rounded-xl bg-muted/30">
                <History className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground font-medium">暂无状态历史</p>
                <p className="text-xs text-muted-foreground mt-1">
                    角色状态会在剧集完成后自动记录
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-muted-foreground" />
                <h4 className="font-medium">{name} 的状态历史</h4>
                <span className="text-xs text-muted-foreground">({history.length} 条记录)</span>
            </div>

            <div className="relative">
                {/* Timeline line */}
                <div className="absolute left-4 top-0 bottom-0 w-px bg-border" />

                <div className="space-y-4">
                    {history.map((snapshot, idx) => (
                        <div key={snapshot.id} className="relative pl-10">
                            {/* Timeline dot */}
                            <div className={`absolute left-2.5 top-3 w-3 h-3 rounded-full border-2 ${idx === history.length - 1
                                    ? "bg-primary border-primary"
                                    : "bg-background border-muted-foreground"
                                }`} />

                            <div className="p-4 rounded-xl border bg-card hover:border-primary/30 transition-colors">
                                {/* Header */}
                                <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-medium">
                                            {snapshot.project?.seasonNumber && `S${snapshot.project.seasonNumber}`}
                                            E{snapshot.project?.episodeNumber || snapshot.episodeOrder}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            {snapshot.project?.name || "未知剧集"}
                                        </span>
                                    </div>
                                    {idx === history.length - 1 && (
                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                                            当前
                                        </span>
                                    )}
                                </div>

                                {/* Content */}
                                <div className="space-y-3">
                                    {/* Emotional State */}
                                    {snapshot.emotionalState && (
                                        <div className="flex items-start gap-2">
                                            <Heart className="h-3.5 w-3.5 text-pink-500 mt-0.5 flex-shrink-0" />
                                            <div>
                                                <span className="text-xs text-muted-foreground">情感状态</span>
                                                <p className="text-sm">{snapshot.emotionalState}</p>
                                            </div>
                                        </div>
                                    )}

                                    {/* Physical State */}
                                    {snapshot.physicalState && (
                                        <div className="flex items-start gap-2">
                                            <Activity className="h-3.5 w-3.5 text-green-500 mt-0.5 flex-shrink-0" />
                                            <div>
                                                <span className="text-xs text-muted-foreground">身体状态</span>
                                                <p className="text-sm">{snapshot.physicalState}</p>
                                            </div>
                                        </div>
                                    )}

                                    {/* Knowledge State */}
                                    {snapshot.knowledgeState && (
                                        <div className="flex items-start gap-2">
                                            <Brain className="h-3.5 w-3.5 text-blue-500 mt-0.5 flex-shrink-0" />
                                            <div className="space-y-1">
                                                <span className="text-xs text-muted-foreground">知识状态</span>
                                                {snapshot.knowledgeState.knows && snapshot.knowledgeState.knows.length > 0 && (
                                                    <p className="text-xs">
                                                        <span className="text-green-600">知道：</span>
                                                        {snapshot.knowledgeState.knows.join("、")}
                                                    </p>
                                                )}
                                                {snapshot.knowledgeState.suspects && snapshot.knowledgeState.suspects.length > 0 && (
                                                    <p className="text-xs">
                                                        <span className="text-amber-600">怀疑：</span>
                                                        {snapshot.knowledgeState.suspects.join("、")}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {/* Relationships */}
                                    {snapshot.relationships && snapshot.relationships.length > 0 && (
                                        <div className="flex items-start gap-2">
                                            <Users className="h-3.5 w-3.5 text-purple-500 mt-0.5 flex-shrink-0" />
                                            <div>
                                                <span className="text-xs text-muted-foreground">关系变化</span>
                                                <div className="flex flex-wrap gap-1 mt-1">
                                                    {snapshot.relationships.map((rel, i) => (
                                                        <span
                                                            key={i}
                                                            className={`text-[10px] px-1.5 py-0.5 rounded ${rel.sentiment === "positive"
                                                                    ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300"
                                                                    : rel.sentiment === "negative"
                                                                        ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                                                                        : "bg-muted text-muted-foreground"
                                                                }`}
                                                        >
                                                            {rel.relation}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* No data fallback */}
                                    {!snapshot.emotionalState && !snapshot.physicalState &&
                                        !snapshot.knowledgeState && !snapshot.relationships && (
                                            <p className="text-xs text-muted-foreground italic">暂无详细状态记录</p>
                                        )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
