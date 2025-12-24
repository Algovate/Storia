"use client";

import { ToastContainer, useToast } from "@/components/ui";

export function DashboardToastProvider({ children }: { children: React.ReactNode }) {
    const toast = useToast();

    return (
        <>
            <ToastContainer toasts={toast.toasts} onClose={toast.removeToast} />
            {children}
        </>
    );
}

