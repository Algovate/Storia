/**
 * 认证工具函数
 * 
 * 提供 API 路由中获取当前用户的便捷方法
 */
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { notFoundResponse } from "@/lib/api/utils";
import { parseApiTokenFromAuthorizationHeader, resolveApiTokenPrincipal } from "@/lib/auth/apiToken";

/**
 * 当前用户信息
 */
export interface CurrentUser {
    id: string;
    email: string;
    name?: string | null;
    role: string;
}

/**
 * 获取当前认证用户
 * 如果用户未认证，返回 null
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
    const session = await auth();
    if (!session?.user?.id) {
        // Continue to bearer token fallback for API clients.
    } else {
        return {
            id: session.user.id,
            email: session.user.email,
            name: session.user.name,
            role: session.user.role,
        };
    }

    try {
        const requestHeaders = await headers();
        const authorization = requestHeaders.get("authorization");
        const rawToken = parseApiTokenFromAuthorizationHeader(authorization);
        if (!rawToken) {
            return null;
        }

        const principal = await resolveApiTokenPrincipal(rawToken);
        if (!principal) {
            return null;
        }

        return {
            id: principal.user.id,
            email: principal.user.email,
            name: principal.user.name,
            role: principal.user.role,
        };
    } catch {
        // `headers()` may not be available in certain test/runtime contexts.
        return null;
    }
}

/**
 * 要求用户认证
 * 如果用户未认证，返回 401 响应
 */
export async function requireAuth(): Promise<CurrentUser | NextResponse> {
    const user = await getCurrentUser();
    if (!user) {
        return NextResponse.json(
            { error: "Unauthorized" },
            { status: 401 }
        );
    }
    return user;
}

/**
 * 要求管理员权限
 * 如果用户不是管理员，返回 403 响应
 */
export async function requireAdmin(): Promise<CurrentUser | NextResponse> {
    const result = await requireAuth();
    if (result instanceof NextResponse) {
        return result;
    }
    if (result.role !== "admin") {
        return NextResponse.json(
            { error: "Forbidden" },
            { status: 403 }
        );
    }
    return result;
}

/**
 * 检查是否是 NextResponse（用于类型守卫）
 */
export function isAuthError(result: CurrentUser | NextResponse): result is NextResponse {
    return result instanceof NextResponse;
}

/**
 * 资源类型
 */
export type ResourceType = "episode" | "series";

/**
 * 检查用户是否拥有指定资源
 * 管理员可以访问所有资源
 * 
 * @param resourceType - 资源类型（"episode" 或 "series"）
 * @param resourceId - 资源 ID
 * @param userId - 用户 ID
 * @returns 如果用户拥有资源或是管理员返回 true
 */


/**
 * 检查用户是否拥有指定资源
 * 管理员可以访问所有资源
 * 
 * @param resourceType - 资源类型（"episode" 或 "series"）
 * @param resourceId - 资源 ID
 * @param userId - 用户 ID
 * @returns 资源状态对象
 */
export async function checkResourceOwnership(
    resourceType: ResourceType,
    resourceId: string,
    userId: string
): Promise<{ exists: boolean; authorized: boolean }> {
    try {
        let resource: { userId: string | null } | null = null;

        if (resourceType === "episode") {
            resource = await prisma.episode.findUnique({
                where: { id: resourceId },
                select: { userId: true },
            });
        } else if (resourceType === "series") {
            resource = await prisma.series.findUnique({
                where: { id: resourceId },
                select: { userId: true },
            });
        }

        if (!resource) {
            return { exists: false, authorized: false };
        }

        // Allow access if resource has no owner (legacy data) or user owns it
        const authorized = resource.userId === null || resource.userId === userId;
        return { exists: true, authorized };
    } catch (error) {
        console.error(`Error checking ${resourceType} ownership:`, error);
        // Default to not authorized/not found on error to be safe
        return { exists: false, authorized: false };
    }
}

/**
 * 要求用户拥有资源或为管理员
 * 如果用户未认证、不是资源所有者且不是管理员，返回错误响应
 * 
 * @param resourceType - 资源类型（"episode" 或 "series"）
 * @param resourceId - 资源 ID
 * @returns 当前用户或错误响应
 */
export async function requireOwnership(
    resourceType: ResourceType,
    resourceId: string
): Promise<CurrentUser | NextResponse> {
    // First check authentication
    const authResult = await requireAuth();
    if (authResult instanceof NextResponse) {
        return authResult;
    }

    const user = authResult;

    // Admin can access everything
    if (user.role === "admin") {
        return user;
    }

    // Check ownership
    const { exists, authorized } = await checkResourceOwnership(resourceType, resourceId, user.id);

    if (!exists) {
        return notFoundResponse(resourceType === "episode" ? "Episode" : "Series");
    }

    if (!authorized) {
        return NextResponse.json(
            { error: "Forbidden - You do not have permission to access this resource" },
            { status: 403 }
        );
    }

    return user;
}

/**
 * 要求用户拥有 Episode 或为管理员
 * 便捷函数，等同于 requireOwnership("episode", episodeId)
 */
export async function requireEpisodeOwnership(episodeId: string): Promise<CurrentUser | NextResponse> {
    return requireOwnership("episode", episodeId);
}

/**
 * 要求用户拥有 Series 或为管理员
 * 便捷函数，等同于 requireOwnership("series", seriesId)
 */
export async function requireSeriesOwnership(seriesId: string): Promise<CurrentUser | NextResponse> {
    return requireOwnership("series", seriesId);
}
