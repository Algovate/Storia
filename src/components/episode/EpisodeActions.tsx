"use client";

import { Button, ToastContainer, useToast } from "@/components/ui";
import { DeleteEpisodeButton } from "./DeleteEpisodeButton";
import { Settings } from "lucide-react";

interface EpisodeActionsProps {
    projectId: string;
    projectName: string;
}

export function EpisodeActions({ projectId, projectName }: EpisodeActionsProps) {
    const toast = useToast();

    return (
        <>
            <ToastContainer toasts={toast.toasts} onClose={toast.removeToast} />
            <div className="flex items-center gap-2">
                <DeleteEpisodeButton
                    episodeId={projectId}
                    episodeName={projectName}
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

