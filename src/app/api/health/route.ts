/**
 * 健康检查端点
 * 用于监控应用状态和部署验证
 */

import { NextResponse } from "next/server";
import prisma from "@/lib/infra/db";

export const dynamic = "force-dynamic";

export async function GET() {
    const startTime = Date.now();
    
    try {
        // 检查数据库连接
        await prisma.$queryRaw`SELECT 1`;
        
        const responseTime = Date.now() - startTime;
        
        return NextResponse.json({
            status: "ok",
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            responseTime: `${responseTime}ms`,
            environment: process.env.NODE_ENV || "development",
            version: process.env.npm_package_version || "0.1.0",
            database: "connected",
            git: {
                commitHash: process.env.NEXT_PUBLIC_GIT_COMMIT_HASH || "unknown",
                branch: process.env.NEXT_PUBLIC_GIT_BRANCH || "unknown",
                commitDate: process.env.NEXT_PUBLIC_GIT_COMMIT_DATE || "unknown",
            },
        }, { status: 200 });
    } catch (error) {
        const responseTime = Date.now() - startTime;
        
        return NextResponse.json({
            status: "error",
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            responseTime: `${responseTime}ms`,
            environment: process.env.NODE_ENV || "development",
            database: "disconnected",
            error: error instanceof Error ? error.message : "Unknown error",
        }, { status: 503 });
    }
}
