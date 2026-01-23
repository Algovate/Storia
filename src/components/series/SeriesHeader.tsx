"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Trash2, Edit2, Check, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui";
import { UnifiedTopBar, TopBarDivider, Branding } from "@/components/layout";
import { UserMenu } from "@/components/auth/UserMenu";
import { cn } from "@/lib/infra/utils";

export interface BreadcrumbItem {
    label: string;
    href?: string;
}

interface SeriesHeaderProps {
    seriesName: string;
    onDelete?: () => void;
    breadcrumbs?: BreadcrumbItem[];
    // Deprecated props kept for compatibility if needed, but unused in new design
    currentMode?: string;
    onModeChange?: (mode: any) => void;
    // New props
    series?: any; // To support the page passing full series if needed in future, currently just name used
    onRefresh?: () => void;
    // Inline edit props
    onNameUpdate?: (newName: string) => Promise<{ success: boolean; message?: string }>;
    isUpdating?: boolean;
}

export function SeriesHeader({ 
    seriesName, 
    onDelete, 
    breadcrumbs = [],
    onNameUpdate,
    isUpdating = false
}: SeriesHeaderProps) {
    const [isEditing, setIsEditing] = useState(false);
    const [editingName, setEditingName] = useState(seriesName);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const buttonClickRef = useRef(false);

    // Update editing name when seriesName changes externally
    useEffect(() => {
        if (!isEditing) {
            setEditingName(seriesName);
        }
    }, [seriesName, isEditing]);

    // Focus input when entering edit mode
    useEffect(() => {
        if (isEditing && inputRef.current) {
            inputRef.current.focus();
            inputRef.current.select();
        }
    }, [isEditing]);

    const handleStartEdit = () => {
        setEditingName(seriesName);
        setError(null);
        setIsEditing(true);
    };

    const handleCancel = () => {
        setEditingName(seriesName);
        setError(null);
        buttonClickRef.current = false; // Reset button click flag
        setIsEditing(false);
    };

    const handleSave = async () => {
        const trimmedName = editingName.trim();
        
        // Validation
        if (!trimmedName) {
            setError("系列名称不能为空");
            return;
        }
        
        if (trimmedName.length > 100) {
            setError("系列名称不能超过100个字符");
            return;
        }

        if (trimmedName === seriesName) {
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
        if (editingName.trim() !== seriesName && editingName.trim().length > 0 && editingName.trim().length <= 100) {
            handleSave();
        } else if (editingName.trim() === seriesName) {
            setIsEditing(false);
        }
    };

    const handleButtonMouseDown = () => {
        buttonClickRef.current = true;
    };

    // Find the last breadcrumb item (current page name) for inline editing
    const lastBreadcrumb = breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1] : null;
    const isLastBreadcrumbEditable = lastBreadcrumb && !lastBreadcrumb.href && onNameUpdate;

    const leftContent = (
        <div className="flex items-center gap-4">
            <div className="flex items-center">
                <Branding variant="compact" className="mr-3" />
                <TopBarDivider />
                <div className="flex items-center gap-2 text-sm">
                    {breadcrumbs.length > 0 ? (
                        <>
                            {breadcrumbs.slice(0, -1).map((item, index) => (
                                <div key={index} className="flex items-center">
                                    {index > 0 && <span className="mx-2 text-muted-foreground">/</span>}
                                    {item.href ? (
                                        <Link href={item.href} className="hover:text-foreground text-muted-foreground transition-colors">
                                            {item.label}
                                        </Link>
                                    ) : (
                                        <span className="font-medium text-foreground">{item.label}</span>
                                    )}
                                </div>
                            ))}
                            {lastBreadcrumb && (
                                <>
                                    <span className="mx-2 text-muted-foreground">/</span>
                                    {isEditing && isLastBreadcrumbEditable ? (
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
                                                    maxLength={100}
                                                    className={cn(
                                                        "px-2 py-1 rounded border bg-background text-sm font-medium",
                                                        "focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary",
                                                        "min-w-[120px] max-w-[300px]",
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
                                            <span className="font-medium text-foreground">{lastBreadcrumb.label}</span>
                                            {isLastBreadcrumbEditable && (
                                                <button
                                                    onClick={handleStartEdit}
                                                    className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-muted rounded"
                                                    title="点击编辑系列名称"
                                                >
                                                    <Edit2 className="h-3 w-3 text-muted-foreground" />
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </>
                            )}
                        </>
                    ) : (
                        isEditing && onNameUpdate ? (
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
                                        maxLength={100}
                                        className={cn(
                                            "px-2 py-1 rounded border bg-background text-sm font-medium",
                                            "focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary",
                                            "min-w-[120px] max-w-[300px]",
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
                                <span className="font-medium text-foreground">{seriesName}</span>
                                {onNameUpdate && (
                                    <button
                                        onClick={handleStartEdit}
                                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-muted rounded"
                                        title="点击编辑系列名称"
                                    >
                                        <Edit2 className="h-3 w-3 text-muted-foreground" />
                                    </button>
                                )}
                            </div>
                        )
                    )}
                </div>
            </div>
        </div>
    );

    const rightContent = (
        <div className="flex items-center space-x-2">
            {onDelete && (
                <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={onDelete}
                    title="删除系列"
                >
                    <Trash2 className="h-4 w-4" />
                </Button>
            )}
            <div className="pl-2 border-l border-border/50 ml-2">
                <UserMenu />
            </div>
        </div>
    );

    return (
        <UnifiedTopBar
            left={leftContent}
            right={rightContent}
        />
    );
}
