"use client";

import { ScrollArea } from "@/components/ui";
import { ScriptBeatCard } from "./ScriptBeatCard";
import { LayoutList } from "lucide-react";
import type { ScriptBeat } from "@/types/script";

interface ScriptBeatBoardProps {
    beats: ScriptBeat[];
    className?: string;
}

export function ScriptBeatBoard({ beats, className }: ScriptBeatBoardProps) {
    if (!beats || beats.length === 0) {
        return (
            <div className="h-full flex items-center justify-center text-muted-foreground text-sm p-8 text-center">
                <div className="space-y-2">
                    <LayoutList className="h-8 w-8 mx-auto opacity-30" />
                    <p className="text-xs">使用 AI 解析生成节拍</p>
                </div>
            </div>
        );
    }

    return (
        <ScrollArea className={className}>
            <div className="p-3 space-y-1.5">
                {beats.map((beat, index) => (
                    <ScriptBeatCard
                        key={beat.id || index}
                        beat={beat}
                        index={index}
                    />
                ))}
            </div>
        </ScrollArea>
    );
}
