import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { badRequestResponse } from "@/lib/api/utils";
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

const importPayloadSchema = z.object({
    characters: z.array(
        z.object({
            name: z.string().trim().min(1, "角色名称不能为空"),
            description: z.string().optional(),
            appearance: z.string().optional(),
            clothing: z.string().optional(),
            colors: z.string().optional(),
            gender: z.string().optional(),
            ageRange: z.string().optional(),
            profession: z.string().nullable().optional(),
            storyRole: z.string().nullable().optional(),
            personality: z.string().nullable().optional(),
        })
    ).min(1, "至少需要一个角色"),
});

const normalizeName = (name: string) => name.trim();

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

        const rawBody = await req.json().catch(() => null);
        const parsed = importPayloadSchema.safeParse(rawBody);
        if (!parsed.success) {
            const firstMessage = parsed.error.issues[0]?.message ?? "请求参数不合法";
            return badRequestResponse(firstMessage);
        }

        const normalizedCharacters = parsed.data.characters.map((character) => ({
            ...character,
            name: normalizeName(character.name),
        }));

        const uniqueMap = new Map<string, ImportCharacter>();
        for (const character of normalizedCharacters) {
            if (!uniqueMap.has(character.name)) {
                uniqueMap.set(character.name, character);
            }
        }
        const characters = Array.from(uniqueMap.values());

        // Verify series exists
        const series = await prisma.series.findUnique({
            where: { id: seriesId }
        });

        if (!series) {
            return NextResponse.json({ error: "Series not found" }, { status: 404 });
        }

        // Check for existing characters by normalized name
        const existingCharacters = await prisma.seriesCharacter.findMany({
            where: {
                seriesId,
            },
            select: { name: true }
        });

        const existingNameSet = new Set(existingCharacters.map((c: { name: string }) => normalizeName(c.name)));
        const toImport = characters.filter((c: ImportCharacter) => !existingNameSet.has(c.name));

        // Batch create new characters
        if (toImport.length > 0) {
            await prisma.seriesCharacter.createMany({
                data: toImport.map((char: ImportCharacter) => ({
                    seriesId,
                    name: char.name,
                    description: char.description || "",
                    appearance: char.appearance || "",
                    clothing: char.clothing || "",
                    colors: char.colors || "",
                    gender: char.gender && char.gender !== "Unknown" ? char.gender : "",
                    ageRange: char.ageRange && char.ageRange !== "Unknown" ? char.ageRange : "",
                    storyRole: char.storyRole || "",
                }))
            });
        }

        // Fetch the newly created characters
        const imported = await prisma.seriesCharacter.findMany({
            where: {
                seriesId,
                name: { in: toImport.map((c: ImportCharacter) => c.name) }
            },
            orderBy: { createdAt: "desc" }
        });

        const skippedNames = normalizedCharacters
            .map((character) => character.name)
            .filter((name) => !toImport.some((importedCharacter) => importedCharacter.name === name));

        return NextResponse.json({
            success: true,
            data: {
                imported: toImport.length,
                skipped: normalizedCharacters.length - toImport.length,
                skippedNames,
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
