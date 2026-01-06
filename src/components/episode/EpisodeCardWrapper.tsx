"use client";

import { EpisodeCard } from "./EpisodeCard";
import type { Episode } from "@/types/episode";

interface EpisodeCardWrapperProps {
    episode: Episode;
}

export function EpisodeCardWrapper({ episode }: EpisodeCardWrapperProps) {
    return <EpisodeCard episode={episode} />;
}

