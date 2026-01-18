/**
 * 用户注册 API
 * POST /api/auth/register
 * 
 * 注意：注册功能已禁用
 */
import { NextResponse } from "next/server";

export async function POST(request: Request) {
    // 注册功能已禁用
    return NextResponse.json(
        { error: "注册功能已禁用" },
        { status: 403 }
    );
}
