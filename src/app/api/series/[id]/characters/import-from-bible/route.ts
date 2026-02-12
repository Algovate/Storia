import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { requireSeriesOwnership } from "@/lib/auth/utils";

interface ImportCharacter {
    name: string;
    description?: string;
    appearance?: string;
    clothing?: string;
    colors?: string;
    gender?: string;
    ageRange?: string;
    profession?: string | null;
    storyRole?: string | null;
    personality?: string | null;
}

export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: seriesId } = await params;

        // Check series ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) {
            return authResult;
        }

        const { characters } = await req.json() as { characters: ImportCharacter[] };

        // Verify series exists
        const series = await prisma.series.findUnique({
            where: { id: seriesId }
        });

        if (!series) {
            return NextResponse.json({ error: "Series not found" }, { status: 404 });
        }

        // Check for existing characters by name
        const existingCharacters = await prisma.seriesCharacter.findMany({
            where: {
                seriesId,
                name: { in: characters.map((c: ImportCharacter) => c.name) }
            },
            select: { name: true }
        });

        const existingNameSet = new Set(existingCharacters.map((c: { name: string }) => c.name));
        const toImport = characters.filter((c: ImportCharacter) => !existingNameSet.has(c.name));

        // Batch create new characters
        if (toImport.length > 0) {
            await prisma.seriesCharacter.createMany({
                data: toImport.map((char: ImportCharacter) => ({
                    seriesId,
                    name: char.name,
                    description: char.description || '',
                    appearance: char.appearance || '',
                    clothing: char.clothing || '',
                    colors: char.colors || '',
                    gender: char.gender && char.gender !== 'Unknown' ? char.gender : '',
                    ageRange: char.ageRange && char.ageRange !== 'Unknown' ? char.ageRange : '',
                    storyRole: char.storyRole || '',
                }))
            });
        }

        // Fetch the newly created characters
        const imported = await prisma.seriesCharacter.findMany({
            where: {
                seriesId,
                name: { in: toImport.map((c: ImportCharacter) => c.name) }
            },
            orderBy: { createdAt: 'desc' }
        });

        return NextResponse.json({
            success: true,
            data: {
                imported: toImport.length,
                skipped: characters.length - toImport.length,
                skippedNames: characters.filter((c: ImportCharacter) => existingNameSet.has(c.name)).map((c: ImportCharacter) => c.name),
                characters: imported
            }
        });
    } catch (error) {
        console.error("Error importing characters from story bible:", error);
        return NextResponse.json(
            { error: "Failed to import characters" },
            { status: 500 }
        );
    }
}
