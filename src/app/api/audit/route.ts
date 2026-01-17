import { NextResponse } from "next/server";
import prisma from "@/lib/infra/db";

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const episodeId = searchParams.get("episodeId");
        const type = searchParams.get("type");
        const limit = parseInt(searchParams.get("limit") || "50");

        const logs = await prisma.directorAuditLog.findMany({
            where: {
                ...(episodeId ? { episodeId } : {}),
                ...(type ? { type } : {}),
            },
            orderBy: {
                createdAt: "desc"
            },
            take: limit,
            include: {
                episode: {
                    select: { name: true }
                },
                panel: {
                    select: { order: true }
                }
            }
        });

        return NextResponse.json({
            count: logs.length,
            logs: logs.map(log => ({
                ...log,
                input: safeJsonParse(log.input),
                output: safeJsonParse(log.output),
                metadata: safeJsonParse(log.metadata),
            }))
        });

    } catch (error) {
        return NextResponse.json(
            { error: "Failed to fetch audit logs", details: error instanceof Error ? error.message : String(error) },
            { status: 500 }
        );
    }
}

export async function DELETE(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const type = searchParams.get("type"); // Optional: clear only specific type

        // If type is provided, delete only matching logs, otherwise delete ALL
        const where = type ? { type } : {};

        const result = await prisma.directorAuditLog.deleteMany({
            where: where
        });

        return NextResponse.json({
            success: true,
            count: result.count,
            message: `Deleted ${result.count} audit logs${type ? ` of type ${type}` : ''}`
        });

    } catch (error) {
        return NextResponse.json(
            { error: "Failed to clear audit logs", details: error instanceof Error ? error.message : String(error) },
            { status: 500 }
        );
    }
}

function safeJsonParse(val: string | null) {
    if (!val) return null;
    try {
        const parsed = JSON.parse(val);
        // If it's a number or simple string look-alike in JSON, return it.
        // But often prompts are just raw strings, so JSON.parse might fail or return just string.
        return parsed;
    } catch {
        return val; // Return raw string if not JSON
    }
}
