"use client";

import { Button } from "@/components/ui";
import { DeleteEpisodeButton } from "./DeleteEpisodeButton";
import { Settings } from "lucide-react";

interface EpisodeActionsProps {
    episodeId: string;
    episodeName: string;
}

export function EpisodeActions({ episodeId, episodeName }: EpisodeActionsProps) {
    return (
        <div className="flex items-center gap-2">
                <DeleteEpisodeButton
                    episodeId={episodeId}
                    episodeName={episodeName}
                    variant="ghost"
                    size="icon"
                    className="hidden sm:flex"
                />
                <Button variant="ghost" size="icon" className="hidden sm:flex">
                    <Settings className="h-4 w-4" />
                </Button>
        </div>
    );
}

