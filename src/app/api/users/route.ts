import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { requireAdmin } from "@/lib/auth/utils";
import { successResponse, handleApiError } from "@/lib/api/utils";

// GET /api/users - List all users (Admin only)
export async function GET(request: NextRequest) {
    try {
        // Enforce Admin Access
        const authResult = await requireAdmin();
        if (authResult instanceof NextResponse) return authResult;

        const { searchParams } = new URL(request.url);
        const page = parseInt(searchParams.get("page") || "1");
        const limit = parseInt(searchParams.get("limit") || "20");
        const search = searchParams.get("search") || "";

        const skip = (page - 1) * limit;

        const where = search ? {
            OR: [
                { name: { contains: search } },
                { email: { contains: search } }
            ]
        } : {};

        const [users, total] = await Promise.all([
            prisma.user.findMany({
                where,
                select: {
                    id: true,
                    name: true,
                    email: true,
                    role: true,
                    image: true,
                    createdAt: true,
                    _count: {
                        select: {
                            series: true,
                            episodes: true
                        }
                    }
                },
                orderBy: { createdAt: "desc" },
                skip,
                take: limit,
            }),
            prisma.user.count({ where })
        ]);

        return successResponse({
            users,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit)
            }
        });

    } catch (error) {
        return handleApiError(error, "fetch users");
    }
}
