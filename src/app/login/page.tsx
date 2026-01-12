"use client";

import { useState, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

/**
 * 登录表单组件 (需要 useSearchParams，必须放在 Suspense 中)
 */
function LoginForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const callbackUrl = searchParams.get("callbackUrl") || "/";
    const error = searchParams.get("error");

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState(
        error === "CredentialsSignin" ? "邮箱或密码错误" : ""
    );

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setErrorMessage("");

        try {
            const result = await signIn("credentials", {
                email,
                password,
                redirect: false,
            });

            if (result?.error) {
                setErrorMessage("邮箱或密码错误");
            } else {
                router.push(callbackUrl);
                router.refresh();
            }
        } catch {
            setErrorMessage("登录失败，请稍后重试");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="bg-slate-800/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-8 shadow-2xl">
            <h2 className="text-2xl font-semibold text-white mb-6 text-center">
                登录
            </h2>

            <form onSubmit={handleSubmit} className="space-y-5">
                {/* Email */}
                <div>
                    <label
                        htmlFor="email"
                        className="block text-sm font-medium text-slate-300 mb-1.5"
                    >
                        邮箱
                    </label>
                    <input
                        id="email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                        placeholder="your@email.com"
                    />
                </div>

                {/* Password */}
                <div>
                    <label
                        htmlFor="password"
                        className="block text-sm font-medium text-slate-300 mb-1.5"
                    >
                        密码
                    </label>
                    <input
                        id="password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                        placeholder="••••••••"
                    />
                </div>

                {/* Error Message */}
                {errorMessage && (
                    <p className="text-red-400 text-sm text-center bg-red-500/10 py-2 px-4 rounded-lg">
                        {errorMessage}
                    </p>
                )}

                {/* Submit Button */}
                <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3 px-4 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-semibold rounded-lg shadow-lg shadow-purple-500/25 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {isLoading ? (
                        <span className="flex items-center justify-center gap-2">
                            <svg
                                className="animate-spin h-5 w-5"
                                viewBox="0 0 24 24"
                                fill="none"
                            >
                                <circle
                                    className="opacity-25"
                                    cx="12"
                                    cy="12"
                                    r="10"
                                    stroke="currentColor"
                                    strokeWidth="4"
                                />
                                <path
                                    className="opacity-75"
                                    fill="currentColor"
                                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                                />
                            </svg>
                            登录中...
                        </span>
                    ) : (
                        "登录"
                    )}
                </button>
            </form>

            {/* Register Link */}
            <div className="mt-6 text-center">
                <p className="text-slate-400">
                    还没有账号？{" "}
                    <Link
                        href="/register"
                        className="text-purple-400 hover:text-purple-300 font-medium transition-colors"
                    >
                        立即注册
                    </Link>
                </p>
            </div>
        </div>
    );
}

/**
 * 加载状态骨架
 */
function LoginFormSkeleton() {
    return (
        <div className="bg-slate-800/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-8 shadow-2xl animate-pulse">
            <div className="h-8 bg-slate-700 rounded w-24 mx-auto mb-6" />
            <div className="space-y-5">
                <div>
                    <div className="h-4 bg-slate-700 rounded w-12 mb-1.5" />
                    <div className="h-12 bg-slate-700 rounded" />
                </div>
                <div>
                    <div className="h-4 bg-slate-700 rounded w-12 mb-1.5" />
                    <div className="h-12 bg-slate-700 rounded" />
                </div>
                <div className="h-12 bg-slate-700 rounded" />
            </div>
        </div>
    );
}

/**
 * 登录页面
 */
export default function LoginPage() {
    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
            <div className="w-full max-w-md">
                {/* Logo/Brand */}
                <div className="text-center mb-8">
                    <h1 className="text-4xl font-bold text-white mb-2">好剧工坊</h1>
                    <p className="text-slate-400">让好故事动起来</p>
                </div>

                {/* Login Card with Suspense */}
                <Suspense fallback={<LoginFormSkeleton />}>
                    <LoginForm />
                </Suspense>

                {/* Footer */}
                <p className="mt-8 text-center text-slate-500 text-sm">
                    © 2024 好剧工坊. All rights reserved.
                </p>
            </div>
        </div>
    );
}
