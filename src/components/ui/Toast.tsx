"use client";

import { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, XCircle, AlertCircle, Info, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/infra/utils";

export type ToastType = "success" | "error" | "info" | "warning" | "loading";

export interface Toast {
    id: string;
    message: string;
    type: ToastType;
}

interface ToastContextType {
    toasts: Toast[];
    showToast: (message: string, type?: ToastType) => string;
    removeToast: (id: string, delay?: number) => void;
    dismiss: (id?: string) => void;
    success: (message: string) => string;
    error: (message: string) => string;
    info: (message: string) => string;
    warning: (message: string) => string;
    loading: (message: string) => string;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

interface ToastProps {
    toast: Toast;
    onClose: (id: string) => void;
}

const toastIcons = {
    success: CheckCircle2,
    error: XCircle,
    info: Info,
    warning: AlertCircle,
    loading: Loader2,
};

const toastStyles = {
    success: "text-green-600 dark:text-green-400 bg-green-50/50 dark:bg-green-950/30 border-green-200/50 dark:border-green-800/50",
    error: "text-red-600 dark:text-red-400 bg-red-50/50 dark:bg-red-950/30 border-red-200/50 dark:border-red-800/50",
    info: "text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/30 border-blue-200/50 dark:border-blue-800/50",
    warning: "text-amber-600 dark:text-amber-400 bg-amber-50/50 dark:bg-amber-950/30 border-amber-200/50 dark:border-amber-800/50",
    loading: "text-zinc-600 dark:text-zinc-400 bg-zinc-50/50 dark:bg-zinc-950/30 border-zinc-200/50 dark:border-zinc-800/50",
};

function ToastComponent({ toast, onClose }: ToastProps) {
    const [isVisible, setIsVisible] = useState(true); // Default to true to ensure visibility
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    useEffect(() => {
        // Auto close timer for non-loading toasts
        if (toast.type !== 'loading') {
            const timer = setTimeout(() => {
                setIsVisible(false);
                setTimeout(() => onCloseRef.current(toast.id), 300);
            }, 4000);

            return () => {
                clearTimeout(timer);
            };
        }
    }, [toast.id, toast.type]);

    const Icon = toastIcons[toast.type];

    return (
        <div
            className={cn(
                "group relative flex items-start gap-3 p-4 pr-10 rounded-xl border backdrop-blur-md shadow-lg transition-all duration-300 min-w-[320px] max-w-[420px] select-none",
                "bg-white/95 dark:bg-zinc-900/95", // Increased opacity
                toastStyles[toast.type],
                // Simple fade in/out based on isVisible
                isVisible
                    ? "opacity-100 translate-y-0 scale-100"
                    : "opacity-0 -translate-y-4 scale-95"
            )}
            role="alert"
        >
            <Icon className={cn("h-5 w-5 shrink-0 mt-0.5", toast.type === 'loading' && "animate-spin")} />
            <div className="flex-1 text-sm font-medium text-zinc-900 dark:text-zinc-100 leading-tight">
                {toast.message}
            </div>
            <button
                onClick={() => {
                    setIsVisible(false);
                    setTimeout(() => onClose(toast.id), 300);
                }}
                className="absolute top-2 right-2 p-1.5 rounded-full text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/10 transition-colors opacity-100"
                aria-label="Close"
            >
                <X className="h-4 w-4" />
            </button>
        </div>
    );
}

// Export for backward compatibility if needed, but Provider handles it
export function ToastContainer({ toasts, onClose }: { toasts: Toast[]; onClose: (id: string) => void }) {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) return null;

    return createPortal(
        <div
            className="fixed top-6 left-1/2 -translate-x-1/2 flex flex-col gap-3 pointer-events-none items-center"
            style={{ zIndex: 99999 }} // Force high z-index
        >
            {toasts.map((toast) => (
                <div key={toast.id} className="pointer-events-auto transition-all duration-300 ease-out">
                    <ToastComponent toast={toast} onClose={onClose} />
                </div>
            ))}
        </div>,
        document.body
    );
}

let toastIdCounter = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([]);

    const removeToast = useCallback((id: string) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const showToast = useCallback((message: string, type: ToastType = "info") => {
        const id = `toast-${++toastIdCounter}`;
        setToasts((prev) => [...prev, { id, message, type }]);
        return id;
    }, []);

    const dismiss = useCallback((id?: string) => {
        if (id) {
            removeToast(id);
        } else {
            setToasts([]);
        }
    }, [removeToast]);

    const success = useCallback((message: string) => showToast(message, "success"), [showToast]);
    const error = useCallback((message: string) => showToast(message, "error"), [showToast]);
    const info = useCallback((message: string) => showToast(message, "info"), [showToast]);
    const warning = useCallback((message: string) => showToast(message, "warning"), [showToast]);
    const loading = useCallback((message: string) => showToast(message, "loading"), [showToast]);

    const contextValue = useMemo(() => ({
        toasts,
        showToast,
        removeToast,
        dismiss,
        success,
        error,
        info,
        warning,
        loading,
    }), [toasts, showToast, removeToast, dismiss, success, error, info, warning, loading]);

    return (
        <ToastContext.Provider value={contextValue}>
            {children}
            <ToastContainer toasts={toasts} onClose={removeToast} />
        </ToastContext.Provider>
    );
}

export function useToast() {
    const context = useContext(ToastContext);
    if (!context) {
        throw new Error("useToast must be used within a ToastProvider");
    }
    return context;
}
