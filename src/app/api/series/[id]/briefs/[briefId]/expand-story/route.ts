/**
 * API Route: Expand EpisodeBrief to Full Story
 * POST /api/series/[id]/briefs/[briefId]/expand-story
 * 
 * Takes an EpisodeBrief and uses AI to generate a complete story script
 */

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { expandBriefToStory, generateEpisodeSummary } from "@/lib/ai/storyExpander";
import type {
    StoryExpansionContext,
    SeriesContextForExpansion,
    CharacterForExpansion,
    LocationForExpansion,
    ItemForExpansion,
    EpisodeBriefForExpansion,
} from "@/lib/ai/storyExpander";

interface RouteParams {
    params: Promise<{
        id: string;
        briefId: string;
    }>;
}

export async function POST(
    request: NextRequest,
    { params }: RouteParams
) {
    try {
        const { id: seriesId, briefId } = await params;

        // Parse request body
        const body = await request.json().catch(() => ({}));
        const {
            targetWordCount,
            includeContext = true,
            customInstructions,
        } = body;

        // Fetch the EpisodeBrief
        const brief = await prisma.episodeBrief.findUnique({
            where: { id: briefId },
        });

        if (!brief || brief.seriesId !== seriesId) {
            return NextResponse.json(
                { error: "Episode brief not found" },
                { status: 404 }
            );
        }

        // Fetch series data
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
            include: {
                characters: true,
                locations: true,
                items: true,
            },
        });

        if (!series) {
            return NextResponse.json(
                { error: "Series not found" },
                { status: 404 }
            );
        }

        // Build series context
        const seriesContext: SeriesContextForExpansion = {
            name: series.name,
            description: series.description || undefined,
            stylePreset: series.stylePreset || undefined,
            toneGuideline: series.toneGuideline || undefined,
            terminology: series.terminology ? JSON.parse(series.terminology as string) : undefined,
        };

        // Build character context
        const characters: CharacterForExpansion[] = series.characters.map(char => ({
            name: char.name,
            description: char.description || "",
            appearance: char.appearance || undefined,
            clothing: char.clothing || undefined,
            personality: char.personality || undefined,
            gender: char.gender || undefined,
        }));

        // Build location context
        const locations: LocationForExpansion[] = series.locations.map(loc => ({
            name: loc.name,
            description: loc.description || "",
            setting: loc.setting || undefined,
            mood: loc.mood || undefined,
        }));

        // Build item context
        const items: ItemForExpansion[] = series.items.map(item => ({
            name: item.name,
            description: item.description || "",
            category: item.category || undefined,
        }));

        // Build brief context
        const briefContext: EpisodeBriefForExpansion = {
            episodeNumber: brief.episodeNumber,
            title: brief.title || undefined,
            synopsis: brief.synopsis,
            goal: brief.goal || undefined,
            hook: brief.hook || undefined,
            cliffhanger: brief.cliffhanger || undefined,
            focusCharacters: brief.focusCharacters
                ? JSON.parse(brief.focusCharacters as string)
                : undefined,
        };

        // Get previous episode summary if needed
        let previousEpisodeSummary: string | undefined;
        if (includeContext && brief.episodeNumber > 1) {
            // Find the previous episode brief
            const previousBrief = await prisma.episodeBrief.findFirst({
                where: {
                    seriesId,
                    episodeNumber: brief.episodeNumber - 1,
                },
            });

            // If previous brief has an episodeId, fetch the episode's story
            if (previousBrief?.episodeId) {
                const previousEpisode = await prisma.episode.findUnique({
                    where: { id: previousBrief.episodeId },
                    include: {
                        story: true,
                    },
                });

                // If previous episode has a story, generate summary
                if (previousEpisode?.story?.rawText) {
                    try {
                        previousEpisodeSummary = await generateEpisodeSummary(
                            previousEpisode.story.rawText
                        );
                    } catch (error) {
                        console.error("Failed to generate previous episode summary:", error);
                        // Continue without previous context
                    }
                }
            } else if (previousBrief?.synopsis) {
                // Fallback to using the brief's synopsis if no episode created yet
                previousEpisodeSummary = `前集梗概：${previousBrief.synopsis}`;
            }
        }

        // Build full expansion context
        const expansionContext: StoryExpansionContext = {
            series: seriesContext,
            brief: briefContext,
            characters,
            locations,
            items,
            previousEpisodeSummary,
            targetWordCount: targetWordCount || (series.targetDuration ? series.targetDuration * 100 / 60 : 1000),
        };

        // Expand the story
        const result = await expandBriefToStory(expansionContext);

        return NextResponse.json({
            success: true,
            data: {
                rawText: result.rawText,
                wordCount: result.wordCount,
                estimatedDuration: result.estimatedDuration,
                usedContext: {
                    previousEpisode: previousEpisodeSummary,
                    characters: characters.map(c => c.name),
                    locations: locations.map(l => l.name),
                    items: items.map(i => i.name),
                },
            },
        });

    } catch (error) {
        console.error("Error expanding story:", error);
        return NextResponse.json(
            {
                success: false,
                error: error instanceof Error ? error.message : "Failed to expand story"
            },
            { status: 500 }
        );
    }
}
