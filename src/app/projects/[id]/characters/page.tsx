"use client";

import { use } from "react";
import { redirect } from "next/navigation";

interface CharactersPageProps {
    params: Promise<{ id: string }>;
}

export default function CharactersPage({ params }: CharactersPageProps) {
    const { id: projectId } = use(params);
    redirect(`/projects/${projectId}/story`);
}
