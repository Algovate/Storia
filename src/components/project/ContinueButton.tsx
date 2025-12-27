"use client";

import { Button } from "@/components/ui";
import { ChevronRight } from "lucide-react";

interface ContinueButtonProps {
    enabled: boolean;
    onClick: () => void;
    disabledMessage?: string;
}

export function ContinueButton({ enabled, onClick, disabledMessage = "请先确认所有角色设定" }: ContinueButtonProps) {
    if (enabled) {
        return (
            <Button
                onClick={onClick}
                size="sm"
                className="w-full bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 hover:-translate-y-0.5 transition-all duration-200 font-medium"
            >
                进入创作工坊
                <ChevronRight className="h-4 w-4 ml-1.5" />
            </Button>
        );
    }

    return (
        <div className="flex flex-col items-center gap-2">
            <Button
                variant="outline"
                className="w-full opacity-50 cursor-not-allowed"
                disabled
            >
                进入创作工坊
                <ChevronRight className="h-4 w-4 ml-1.5" />
            </Button>
            <p className="text-[10px] text-muted-foreground">
                {disabledMessage}
            </p>
        </div>
    );
}

