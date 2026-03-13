"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, RefreshCw, Eye, Trash2, Power, PowerOff } from "lucide-react";
import { useRequireAdmin } from "@/hooks/useRequireAdmin";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Badge } from "@/components/ui/Badge";

interface UserOption {
    id: string;
    email: string;
    name: string | null;
    role: string;
}

interface ApiTokenRecord {
    id: string;
    name: string;
    tokenPrefix: string;
    isActive: boolean;
    expiresAt: string | null;
    lastUsedAt: string | null;
    createdAt: string;
    user: UserOption;
    createdBy: {
        id: string;
        email: string;
        name: string | null;
    };
}

export default function ApiTokensAdminPage() {
    const { isLoading: isVerifying } = useRequireAdmin();
    const toast = useToast();
    const toastRef = useRef(toast);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    const [users, setUsers] = useState<UserOption[]>([]);
    const [tokens, setTokens] = useState<ApiTokenRecord[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isCreating, setIsCreating] = useState(false);
    const [revealedById, setRevealedById] = useState<Record<string, string>>({});
    const [form, setForm] = useState({
        name: "",
        userId: "",
        expiresAt: "",
    });

    const fetchUsers = useCallback(async () => {
        const response = await fetch("/api/users?limit=100");
        if (!response.ok) throw new Error("Failed to fetch users");
        const payload = await response.json();
        setUsers(payload.users || []);
    }, []);

    const fetchTokens = useCallback(async () => {
        const response = await fetch("/api/admin/api-tokens");
        if (!response.ok) throw new Error("Failed to fetch api tokens");
        const payload = await response.json();
        setTokens(payload.tokens || []);
    }, []);

    const loadAll = useCallback(async () => {
        setIsLoading(true);
        try {
            await Promise.all([fetchUsers(), fetchTokens()]);
        } finally {
            setIsLoading(false);
        }
    }, [fetchTokens, fetchUsers]);

    const refreshAll = useCallback(async () => {
        try {
            await loadAll();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "加载失败");
        }
    }, [loadAll, toast]);

    useEffect(() => {
        void loadAll().catch((error) => {
            toastRef.current.error(error instanceof Error ? error.message : "加载失败");
        });
    }, [loadAll]);

    const handleCreateToken = useCallback(async () => {
        if (!form.name.trim() || !form.userId) {
            toast.error("请输入 token 名称并选择映射用户");
            return;
        }

        setIsCreating(true);
        try {
            const response = await fetch("/api/admin/api-tokens", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: form.name.trim(),
                    userId: form.userId,
                    expiresAt: form.expiresAt || null,
                }),
            });
            const payload = await response.json();
            if (!response.ok) {
                throw new Error(payload.error || "创建 token 失败");
            }

            const plaintextToken = payload.plaintextToken as string | undefined;
            if (plaintextToken) {
                setRevealedById((prev) => ({ ...prev, [payload.token.id]: plaintextToken }));
            }

            setForm({ name: "", userId: "", expiresAt: "" });
            await fetchTokens();
            toast.success("API token 创建成功");
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "创建 token 失败");
        } finally {
            setIsCreating(false);
        }
    }, [fetchTokens, form, toast]);

    const handleToggleActive = useCallback(async (token: ApiTokenRecord) => {
        try {
            const response = await fetch(`/api/admin/api-tokens/${token.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ isActive: !token.isActive }),
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(payload.error || "更新 token 状态失败");
            }
            await fetchTokens();
            toast.success(token.isActive ? "Token 已禁用" : "Token 已启用");
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "更新 token 状态失败");
        }
    }, [fetchTokens, toast]);

    const handleDelete = useCallback(async (token: ApiTokenRecord) => {
        try {
            const response = await fetch(`/api/admin/api-tokens/${token.id}`, {
                method: "DELETE",
            });
            if (!response.ok) {
                const payload = await response.json().catch(() => ({}));
                throw new Error(payload.error || "删除 token 失败");
            }
            setRevealedById((prev) => {
                const next = { ...prev };
                delete next[token.id];
                return next;
            });
            await fetchTokens();
            toast.success("Token 已撤销");
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "删除 token 失败");
        }
    }, [fetchTokens, toast]);

    const handleReveal = useCallback(async (tokenId: string) => {
        try {
            const response = await fetch(`/api/admin/api-tokens/${tokenId}/secret`);
            const payload = await response.json();
            if (!response.ok) {
                throw new Error(payload.error || "读取明文 token 失败");
            }
            if (typeof payload.plaintextToken === "string") {
                setRevealedById((prev) => ({ ...prev, [tokenId]: payload.plaintextToken }));
                toast.success("已显示明文 token");
            }
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "读取明文 token 失败");
        }
    }, [toast]);

    const mappedUsers = useMemo(
        () => users.map((u) => ({ ...u, label: `${u.name || "Unnamed"} (${u.email})` })),
        [users],
    );

    if (isVerifying) {
        return (
            <div className="flex items-center justify-center h-full">
                <LoadingSpinner size="lg" text="正在验证权限..." />
            </div>
        );
    }

    if (isLoading) {
        return (
            <div className="flex items-center justify-center p-12">
                <Loader2 className="h-8 w-8 animate-spin" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">API Token 管理</h1>
                    <p className="text-muted-foreground">创建并管理映射到不同用户的 Storia API token。</p>
                </div>
                <Button variant="outline" onClick={() => void refreshAll()}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    刷新
                </Button>
            </div>

            <div className="rounded-lg border p-4 space-y-3">
                <h2 className="text-lg font-semibold">创建 Token</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="space-y-1">
                        <Label htmlFor="token-name">名称</Label>
                        <Input
                            id="token-name"
                            value={form.name}
                            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                            placeholder="例如：LTX Desktop - Alice"
                        />
                    </div>
                    <div className="space-y-1">
                        <Label htmlFor="token-user">映射用户</Label>
                        <select
                            id="token-user"
                            value={form.userId}
                            onChange={(e) => setForm((prev) => ({ ...prev, userId: e.target.value }))}
                            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                        >
                            <option value="">请选择用户</option>
                            {mappedUsers.map((user) => (
                                <option key={user.id} value={user.id}>
                                    {user.label}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="space-y-1">
                        <Label htmlFor="token-expiry">过期时间（可选）</Label>
                        <Input
                            id="token-expiry"
                            type="datetime-local"
                            value={form.expiresAt}
                            onChange={(e) => setForm((prev) => ({ ...prev, expiresAt: e.target.value }))}
                        />
                    </div>
                </div>
                <div>
                    <Button onClick={() => void handleCreateToken()} disabled={isCreating}>
                        {isCreating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                        创建 Token
                    </Button>
                </div>
            </div>

            <div className="rounded-lg border overflow-hidden">
                <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                        <tr>
                            <th className="text-left px-4 py-2">名称</th>
                            <th className="text-left px-4 py-2">映射用户</th>
                            <th className="text-left px-4 py-2">状态</th>
                            <th className="text-left px-4 py-2">Token</th>
                            <th className="text-left px-4 py-2">最近使用</th>
                            <th className="text-left px-4 py-2">操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        {tokens.map((token) => (
                            <tr key={token.id} className="border-t">
                                <td className="px-4 py-2">
                                    <div className="font-medium">{token.name}</div>
                                    <div className="text-xs text-muted-foreground">
                                        创建于 {new Date(token.createdAt).toLocaleString()}
                                    </div>
                                </td>
                                <td className="px-4 py-2">
                                    <div>{token.user.name || "Unnamed User"}</div>
                                    <div className="text-xs text-muted-foreground">{token.user.email}</div>
                                </td>
                                <td className="px-4 py-2">
                                    <Badge variant={token.isActive ? "default" : "secondary"}>
                                        {token.isActive ? "Active" : "Disabled"}
                                    </Badge>
                                </td>
                                <td className="px-4 py-2">
                                    <div className="font-mono text-xs">{revealedById[token.id] || `${token.tokenPrefix}...`}</div>
                                </td>
                                <td className="px-4 py-2 text-xs text-muted-foreground">
                                    {token.lastUsedAt ? new Date(token.lastUsedAt).toLocaleString() : "Never"}
                                </td>
                                <td className="px-4 py-2">
                                    <div className="flex items-center gap-2">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => void handleReveal(token.id)}
                                            title="查看明文 token"
                                        >
                                            <Eye className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => void handleToggleActive(token)}
                                            title={token.isActive ? "禁用" : "启用"}
                                        >
                                            {token.isActive ? <PowerOff className="h-4 w-4" /> : <Power className="h-4 w-4" />}
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => void handleDelete(token)}
                                            title="撤销 token"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
