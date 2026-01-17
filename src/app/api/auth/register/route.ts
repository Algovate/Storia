/**
 * 用户注册 API
 * POST /api/auth/register
 */
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/infra/db";
import { z } from "zod";

const registerSchema = z.object({
    email: z.string().email("请输入有效的邮箱地址"),
    password: z.string().min(6, "密码至少需要6个字符"),
    name: z.string().optional(),
});

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const validatedData = registerSchema.parse(body);

        // 检查邮箱是否已存在
        const existingUser = await prisma.user.findUnique({
            where: { email: validatedData.email },
        });

        if (existingUser) {
            return NextResponse.json(
                { error: "此邮箱已被注册" },
                { status: 400 }
            );
        }

        // 哈希密码
        const hashedPassword = await bcrypt.hash(validatedData.password, 12);

        // 创建用户
        // 如果是第一个用户，设为管理员
        const userCount = await prisma.user.count();
        const isFirstUser = userCount === 0;

        const user = await prisma.user.create({
            data: {
                email: validatedData.email,
                password: hashedPassword,
                name: validatedData.name || validatedData.email.split("@")[0],
                role: isFirstUser ? "admin" : "user",
            },
        });

        return NextResponse.json({
            success: true,
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
            },
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { error: error.errors[0].message },
                { status: 400 }
            );
        }

        console.error("Registration error:", error);
        return NextResponse.json(
            { error: "注册失败，请稍后重试" },
            { status: 500 }
        );
    }
}
