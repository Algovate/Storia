"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button";
import { AlertTriangle, X } from "lucide-react";
import { cn } from "@/lib/infra/utils";

interface ConfirmDialogProps {
    open: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    variant?: "default" | "destructive";
    isLoading?: boolean;
    tertiaryAction?: {
        text: string;
        onClick: () => void;
        loading?: boolean;
    };
}

export function ConfirmDialog({
    open,
    onClose,
    onConfirm,
    title,
    message,
    confirmText = "确认",
    cancelText = "取消",
    variant = "default",
    isLoading = false,
    tertiaryAction,
}: ConfirmDialogProps) {
    useEffect(() => {
        if (open) {
            const handleEscape = (e: KeyboardEvent) => {
                if (e.key === "Escape" && !isLoading) {
                    onClose();
                }
            };
            document.addEventListener("keydown", handleEscape);
            document.body.style.overflow = "hidden";

            return () => {
                document.removeEventListener("keydown", handleEscape);
                document.body.style.overflow = "";
            };
        }
    }, [open, onClose, isLoading]);

    if (!open || typeof document === "undefined") return null;

    return createPortal(
        <div
            className="fixed inset-0 z-50 flex items-center justify-center"
            onClick={(e) => {
                if (e.target === e.currentTarget && !isLoading) {
                    onClose();
                }
            }}
        >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

            {/* Dialog */}
            <div className="relative bg-background rounded-lg shadow-xl border border-border max-w-md w-full mx-4 animate-in fade-in zoom-in-95 duration-200">
                <div className="p-6">
                    <div className="flex items-start gap-4">
                        <div
                            className={cn(
                                "h-10 w-10 rounded-full flex items-center justify-center shrink-0",
                                variant === "destructive"
                                    ? "bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400"
                                    : "bg-blue-100 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400"
                            )}
                        >
                            <AlertTriangle className="h-5 w-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h3 className="text-lg font-semibold mb-2">{title}</h3>
                            <p className="text-sm text-muted-foreground">{message}</p>
                        </div>
                        {!isLoading && (
                            <button
                                onClick={onClose}
                                className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        )}
                    </div>

                    <div className="flex items-center justify-end gap-3 mt-6">
                        {tertiaryAction && (
                            <Button
                                variant="secondary"
                                onClick={tertiaryAction.onClick}
                                disabled={isLoading || tertiaryAction.loading}
                                isLoading={tertiaryAction.loading}
                            >
                                {tertiaryAction.text}
                            </Button>
                        )}
                        <Button
                            variant="outline"
                            onClick={onClose}
                            disabled={isLoading}
                        >
                            {cancelText}
                        </Button>
                        <Button
                            variant={variant === "destructive" ? "destructive" : "default"}
                            onClick={onConfirm}
                            disabled={isLoading}
                            isLoading={isLoading}
                        >
                            {confirmText}
                        </Button>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
}
