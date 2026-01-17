import { notFound, redirect } from "next/navigation";
import prisma from "@/lib/infra/db";

interface EpisodePageProps {
    params: Promise<{ id: string }>;
}

export default async function EpisodePage({ params }: EpisodePageProps) {
    const { id } = await params;

    const episode = await prisma.episode.findUnique({
        where: { id },
        include: {
            story: {
                select: {
                    rawText: true,
                    scenes: {
                        select: { id: true }
                    }
                }
            }
        },
    });

    if (!episode) {
        notFound();
    }

    // Strict Redirection Logic
    // If story has sufficient content or scenes, go to Creation Workshop
    // Otherwise, go to Story Workshop
    const hasStory = (episode.story?.rawText?.length || 0) > 10 || (episode.story?.scenes?.length || 0) > 0;

    if (!hasStory) {
        redirect(`/episodes/${id}/story`);
    } else {
        redirect(`/episodes/${id}/panels`);
    }

    // This component will never render
    return null;
}
