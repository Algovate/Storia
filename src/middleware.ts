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
    "/landing",
    "/api/auth",
    "/api/health",
];

export default auth((req) => {
    const { pathname } = req.nextUrl;
    const authorization = req.headers.get("authorization") || "";
    const hasBearerToken = authorization.toLowerCase().startsWith("bearer ");

    // Never run auth gating for Next.js internals/static assets.
    // If these are intercepted, chunk/HMR requests can fail with syntax/chunk-load errors.
    if (pathname.startsWith("/_next/") || pathname === "/favicon.ico") {
        return NextResponse.next();
    }

    // 设置 pathname 头以便在布局中使用（在所有响应中设置）
    const setPathnameHeader = (response: NextResponse) => {
        response.headers.set("x-pathname", pathname);
        return response;
    };

    // 检查是否是公开路径
    const isPublicPath = publicPaths.some((path) => pathname.startsWith(path));

    // 检查用户是否已认证
    const isAuthenticated = !!req.auth?.user;

    // 如果已登录用户访问 landing 页面，重定向到 dashboard
    if (isAuthenticated && pathname === "/landing") {
        return NextResponse.redirect(new URL("/", req.url));
    }

    if (isPublicPath) {
        return setPathnameHeader(NextResponse.next());
    }

    // Allow API requests carrying a bearer token to continue.
    // Route-level auth utilities will validate token integrity and authorization.
    if (pathname.startsWith("/api") && hasBearerToken) {
        return setPathnameHeader(NextResponse.next());
    }

    // 默认所有路径都需要认证（除非是公开路径）
    if (!isAuthenticated) {
        // 如果是 API 路径，返回 401 而不是重定向
        if (pathname.startsWith("/api")) {
            return NextResponse.json(
                { error: "Authentication required" },
                { status: 401 }
            );
        }

        // 如果访问根路径，重定向到 landing 页面
        if (pathname === "/") {
            return NextResponse.redirect(new URL("/landing", req.url));
        }
        // 其他受保护路径重定向到登录页，并保存原始 URL
        const loginUrl = new URL("/login", req.url);
        loginUrl.searchParams.set("callbackUrl", pathname);
        return NextResponse.redirect(loginUrl);
    }

    return setPathnameHeader(NextResponse.next());
});

export const config = {
    // Match all routes except Next.js internals and static/media files.
    matcher: [
        /*
         * Match all request paths except:
         * - _next/* (Next.js internals: static chunks, image, HMR, build manifests)
         * - favicon.ico (favicon file)
         * - media files (images, videos, audio)
         */
        "/((?!_next/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|mp3|webm|ogg|wav)$).*)",
    ],
};
