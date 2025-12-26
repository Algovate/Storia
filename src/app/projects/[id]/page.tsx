import { notFound, redirect } from "next/navigation";
import prisma from "@/lib/db";

interface ProjectPageProps {
    params: Promise<{ id: string }>;
}

export default async function ProjectPage({ params }: ProjectPageProps) {
    const { id } = await params;

    const project = await prisma.project.findUnique({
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

    if (!project) {
        notFound();
    }

    // Strict Redirection Logic
    // If story has sufficient content or scenes, go to Creation Workshop
    // Otherwise, go to Story Workshop
    const hasStory = (project.story?.rawText?.length || 0) > 10 || (project.story?.scenes?.length || 0) > 0;

    if (!hasStory) {
        redirect(`/projects/${id}/story`);
    } else {
        redirect(`/projects/${id}/panels`);
    }

    // This component will never render
    return null;
}
