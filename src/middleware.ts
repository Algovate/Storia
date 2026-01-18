/**
 * Next.js 中间件 - 路由保护
 * 
 * 未认证用户访问受保护页面时自动重定向到登录页
 * 默认所有路径都需要认证，只有明确标记为公开的路径才允许未登录访问
 */
import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

// 公开路径（不需要认证）
const publicPaths = [
    "/login",
    "/register",
    "/api/auth",
    "/api/health",
];

export default auth((req) => {
    const { pathname } = req.nextUrl;

    // 设置 pathname 头以便在布局中使用（在所有响应中设置）
    const setPathnameHeader = (response: NextResponse) => {
        response.headers.set("x-pathname", pathname);
        return response;
    };

    // 检查是否是公开路径
    const isPublicPath = publicPaths.some((path) => pathname.startsWith(path));
    if (isPublicPath) {
        return setPathnameHeader(NextResponse.next());
    }

    // 默认所有路径都需要认证（除非是公开路径）
    // 检查用户是否已认证
    const isAuthenticated = !!req.auth?.user;

    if (!isAuthenticated) {
        // 重定向到登录页，并保存原始 URL
        const loginUrl = new URL("/login", req.url);
        loginUrl.searchParams.set("callbackUrl", pathname);
        return NextResponse.redirect(loginUrl);
    }

    return setPathnameHeader(NextResponse.next());
});

export const config = {
    // 匹配所有路径，除了静态资源
    matcher: [
        /*
         * Match all request paths except:
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         * - public folder
         */
        "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    ],
};
