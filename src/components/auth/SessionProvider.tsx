"use client";

import { SessionProvider as NextAuthSessionProvider } from "next-auth/react";
import { ReactNode } from "react";

/**
 * SessionProvider 包装器
 * 为客户端组件提供认证会话上下文
 */
export function SessionProvider({ children }: { children: ReactNode }) {
    return <NextAuthSessionProvider>{children}</NextAuthSessionProvider>;
}
