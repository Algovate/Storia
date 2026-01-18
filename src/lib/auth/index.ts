/**
 * Auth.js (NextAuth v5) 配置
 * 
 * 支持邮箱密码登录，可扩展 OAuth 提供商
 */
import NextAuth, { type NextAuthConfig } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
// import { PrismaAdapter } from "@auth/prisma-adapter"; // JWT 策略下不需要 adapter
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/infra/db";

/**
 * 扩展 Session 类型以包含用户 ID 和角色
 */
declare module "next-auth" {
    interface Session {
        user: {
            id: string;
            email: string;
            name?: string | null;
            image?: string | null;
            role: string;
        };
    }

    interface User {
        id?: string;
        role?: string;
    }
}

// NextAuth v5 使用 @auth/core/jwt 而不是 next-auth/jwt
declare module "@auth/core/jwt" {
    interface JWT {
        id: string;
        role: string;
    }
}

export const authConfig: NextAuthConfig = {
    // 注意: 使用 JWT 策略时不需要 adapter，因为 JWT 不存储在数据库中
    // adapter: PrismaAdapter(prisma), // JWT 策略下禁用 adapter
    // 设置信任的主机，允许从公网URL访问（部署环境必需）
    // NextAuth v5 会自动从 AUTH_URL 环境变量读取公网URL
    // 如果未设置 AUTH_URL，会尝试从请求头推断（需要 trustHost: true）
    trustHost: true,
    session: {
        strategy: "jwt", // 使用 JWT 模式以支持 Credentials provider
    },
    pages: {
        signIn: "/login",
        // signUp: "/register", // Auth.js 不支持自定义注册页面，需自行实现
        error: "/login",
    },
    providers: [
        CredentialsProvider({
            name: "credentials",
            credentials: {
                email: { label: "邮箱", type: "email" },
                password: { label: "密码", type: "password" },
            },
            async authorize(credentials) {
                if (!credentials?.email || !credentials?.password) {
                    return null;
                }

                const email = credentials.email as string;
                const password = credentials.password as string;

                const user = await prisma.user.findUnique({
                    where: { email },
                });

                if (!user || !user.password) {
                    return null;
                }

                const isPasswordValid = await bcrypt.compare(password, user.password);

                if (!isPasswordValid) {
                    return null;
                }

                return {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    image: user.image,
                    role: user.role,
                };
            },
        }),
        // 可在此处添加更多 OAuth 提供商
        // GoogleProvider({
        //   clientId: process.env.GOOGLE_CLIENT_ID!,
        //   clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        // }),
    ],
    callbacks: {
        async jwt({ token, user }) {
            if (user) {
                token.id = user.id || "";
                token.role = user.role || "user";
            }
            return token;
        },
        async session({ session, token }) {
            if (session.user) {
                session.user.id = token.id as string;
                session.user.role = token.role as string;
            }
            return session;
        },
        async authorized({ auth }) {
            // 返回 true 表示已认证
            return !!auth?.user;
        },
    },
};

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
