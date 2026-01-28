"use client";

import { useEffect, ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/infra/utils";

interface DialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    children: ReactNode;
    className?: string;
}

export function Dialog({ open, onOpenChange, children, className }: DialogProps) {
    useEffect(() => {
        if (open) {
            const handleEscape = (e: KeyboardEvent) => {
                if (e.key === "Escape") {
                    onOpenChange(false);
                }
            };
            document.addEventListener("keydown", handleEscape);
            document.body.style.overflow = "hidden";

            return () => {
                document.removeEventListener("keydown", handleEscape);
                document.body.style.overflow = "";
            };
        }
    }, [open, onOpenChange]);

    if (!open || typeof document === "undefined") return null;

    return createPortal(
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={(e) => {
                if (e.target === e.currentTarget) {
                    onOpenChange(false);
                }
            }}
        >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm pointer-events-none" />

            {/* Dialog Container */}
            <div className={cn(
                "relative bg-background rounded-lg shadow-xl border border-border w-full mx-auto animate-in fade-in zoom-in-95 duration-200 overflow-hidden",
                className || "max-w-md"
            )}>
                {children}
            </div>
        </div>,
        document.body
    );
}

interface DialogContentProps {
    children: ReactNode;
    className?: string;
}

export function DialogContent({ children, className }: DialogContentProps) {
    return <div className={cn("p-6 overflow-hidden", className)}>{children}</div>;
}

interface DialogHeaderProps {
    children: ReactNode;
    className?: string;
}

export function DialogHeader({ children, className }: DialogHeaderProps) {
    return <div className={cn("mb-4", className)}>{children}</div>;
}

interface DialogTitleProps {
    children: ReactNode;
    className?: string;
}

export function DialogTitle({ children, className }: DialogTitleProps) {
    return <h3 className={cn("text-lg font-semibold", className)}>{children}</h3>;
}

interface DialogDescriptionProps {
    children: ReactNode;
    className?: string;
}

export function DialogDescription({ children, className }: DialogDescriptionProps) {
    return <p className={cn("text-sm text-muted-foreground", className)}>{children}</p>;
}

interface DialogFooterProps {
    children: ReactNode;
    className?: string;
}

export function DialogFooter({ children, className }: DialogFooterProps) {
    return <div className={cn("flex items-center justify-end gap-3 mt-6", className)}>{children}</div>;
}
