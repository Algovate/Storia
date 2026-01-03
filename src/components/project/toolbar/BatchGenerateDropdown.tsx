"use client";

import { LucideIcon, Loader2, RotateCcw } from "lucide-react";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui";
import { cn } from "@/lib/utils";

export type BatchGenType = 'image' | 'audio' | 'video' | 'sfx' | 'endframe';
export type BatchGenMode = 'fill' | 'force';

interface BatchGenerateDropdownProps {
    type: BatchGenType;
    icon: LucideIcon;
    label: string;
    fillLabel: string;
    disabled: boolean;
    reason?: string;
    isLoading: boolean;
    colorClass: string;
    onGenerate: (type: BatchGenType, mode: BatchGenMode) => void;
}

export function BatchGenerateDropdown({
    type,
    icon: Icon,
    label,
    fillLabel,
    disabled,
    reason,
    isLoading,
    colorClass,
    onGenerate,
}: BatchGenerateDropdownProps) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    disabled={disabled}
                    variant="ghost"
                    size="icon"
                    className={cn("h-7 w-7 text-muted-foreground", colorClass)}
                    title={reason || label}
                    aria-label={label}
                >
                    {isLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                        <Icon className="h-3.5 w-3.5" />
                    )}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="w-40 will-change-transform">
                <DropdownMenuItem onClick={() => onGenerate(type, 'fill')}>
                    <Icon className="h-4 w-4 mr-2" />
                    {fillLabel}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onGenerate(type, 'force')}>
                    <RotateCcw className="h-4 w-4 mr-2" />
                    重新生成全部
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
