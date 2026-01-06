"use client";

import { use } from "react";
import { redirect } from "next/navigation";

interface CharactersPageProps {
    params: Promise<{ id: string }>;
}

export default function CharactersPage({ params }: CharactersPageProps) {
    const { id: episodeId } = use(params);
    redirect(`/episodes/${episodeId}/story`);
}
