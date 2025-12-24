"use client";

import { Button, ToastContainer, useToast } from "@/components/ui";
import { DeleteProjectButton } from "./DeleteProjectButton";
import { Settings } from "lucide-react";

interface ProjectActionsProps {
    projectId: string;
    projectName: string;
}

export function ProjectActions({ projectId, projectName }: ProjectActionsProps) {
    const toast = useToast();

    return (
        <>
            <ToastContainer toasts={toast.toasts} onClose={toast.removeToast} />
            <div className="flex items-center gap-2">
                <DeleteProjectButton
                    projectId={projectId}
                    projectName={projectName}
                    variant="ghost"
                    size="icon"
                    className="hidden sm:flex"
                />
                <Button variant="ghost" size="icon" className="hidden sm:flex">
                    <Settings className="h-4 w-4" />
                </Button>
            </div>
        </>
    );
}

