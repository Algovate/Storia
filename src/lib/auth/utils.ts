/**
 * 认证工具函数
 * 
 * 提供 API 路由中获取当前用户的便捷方法
 */
import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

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
        return null;
    }
    return {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        role: session.user.role,
    };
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
