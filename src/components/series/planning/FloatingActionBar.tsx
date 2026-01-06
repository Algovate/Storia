"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui";
import { useState } from "react";
import clsx from "clsx";

interface FloatingActionBarProps {
    onAddBrief: () => void;
    onAutoSplit: () => void;
}

export function FloatingActionBar({ onAddBrief, onAutoSplit }: FloatingActionBarProps) {
    const [isExpanded, setIsExpanded] = useState(false);

    return (
        <div className="fixed bottom-6 right-6 z-50 md:hidden">
            {/* Expanded Actions */}
            {isExpanded && (
                <div className="absolute bottom-16 right-0 flex flex-col gap-2 mb-2 animate-in slide-in-from-bottom-4 duration-200">
                    <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                            onAutoSplit();
                            setIsExpanded(false);
                        }}
                        className="shadow-lg whitespace-nowrap"
                    >
                        ✨ AI 智能分集
                    </Button>
                    <Button
                        size="sm"
                        onClick={() => {
                            onAddBrief();
                            setIsExpanded(false);
                        }}
                        className="shadow-lg whitespace-nowrap"
                    >
                        ✏️ 手动添加
                    </Button>
                </div>
            )}

            {/* Main FAB Button */}
            <Button
                size="icon"
                className={clsx(
                    "h-14 w-14 rounded-full shadow-lg transition-transform",
                    isExpanded && "rotate-45"
                )}
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <Plus className="h-6 w-6" />
            </Button>
        </div>
    );
}
