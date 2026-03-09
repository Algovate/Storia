"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import {
    Loader2,
    Search,
    Trash2,
    Shield,
    ShieldAlert,
    MoreVertical,
    User as UserIcon,
    Plus
} from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/components/ui/Toast";
import { useRequireAdmin } from "@/hooks/useRequireAdmin";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter
} from "@/components/ui/Dialog";
import { Label } from "@/components/ui/Label";

interface User {
    id: string;
    name: string | null;
    email: string | null;
    role: string;
    image: string | null;
    createdAt: string;
    _count: {
        episodes: number;
        series: number;
    };
}

interface Pagination {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

export default function UserManagementPage() {
    const { isLoading: isVerifying } = useRequireAdmin();

    const [users, setUsers] = useState<User[]>([]);
    const [pagination, setPagination] = useState<Pagination | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const toast = useToast();
    const roleLabelMap: Record<string, string> = {
        admin: "管理员",
        editor: "编辑",
        user: "用户",
    };
    // Extract stable error method to avoid recreating fetchUsers on every toast event
    const showError = toast.error;

    // Add User State
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [isAdding, setIsAdding] = useState(false);
    const [newUserForm, setNewUserForm] = useState({
        email: "",
        password: "",
        name: "",
        role: "user"
    });

    // Search debounce
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(1); // Reset to first page on search
        }, 500);
        return () => clearTimeout(timer);
    }, [search]);

    // Fetch users
    const fetchUsers = useCallback(async () => {
        setIsLoading(true);
        try {
            const params = new URLSearchParams({
                page: page.toString(),
                limit: "10",
                search: debouncedSearch,
            });
            const res = await fetch(`/api/users?${params}`);
            if (!res.ok) throw new Error("获取用户失败");
            const data = await res.json();
            setUsers(data.users);
            setPagination(data.pagination);
        } catch (_error) {
            showError("加载用户失败");
        } finally {
            setIsLoading(false);
        }
    }, [page, debouncedSearch, showError]);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    // Actions
    const handleUpdateRole = async (userId: string, newRole: string) => {
        try {
            const res = await fetch(`/api/users/${userId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ role: newRole }),
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "更新角色失败");
            }

            toast.success(`已更新用户角色：${roleLabelMap[newRole] ?? newRole}`);
            fetchUsers(); // Refresh list
        } catch (error) {
            toast.error((error as Error).message);
        }
    };

    const handleDeleteUser = async (userId: string) => {
        try {
            const res = await fetch(`/api/users/${userId}`, {
                method: "DELETE",
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "删除用户失败");
            }

            toast.success("用户已删除");
            fetchUsers(); // Refresh list
        } catch (error) {
            toast.error((error as Error).message);
        }
    };

    const handleAddUser = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newUserForm.email || !newUserForm.password) {
            toast.error("邮箱和密码为必填项");
            return;
        }
        setIsAdding(true);
        try {
            const res = await fetch("/api/users", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(newUserForm),
            });
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "创建用户失败");
            }
            toast.success("用户创建成功");
            setIsAddOpen(false);
            setNewUserForm({ email: "", password: "", name: "", role: "user" });
            fetchUsers();
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setIsAdding(false);
        }
    };

    // State for confirm dialog
    const [deleteId, setDeleteId] = useState<string | null>(null);

    if (isVerifying) {
        return (
            <div className="flex items-center justify-center h-full">
                <LoadingSpinner size="lg" text="正在验证权限..." />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">用户管理</h2>
                <p className="text-muted-foreground">
                    管理系统用户、角色与权限。
                </p>
            </div>

            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <CardTitle>用户列表</CardTitle>
                        <div className="flex items-center gap-2">
                            <div className="relative w-64">
                                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="搜索用户..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="pl-8"
                                />
                            </div>
                            <Button onClick={() => setIsAddOpen(true)}>
                                <Plus className="h-4 w-4 mr-2" />
                                添加用户
                            </Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-muted/50 text-muted-foreground font-medium">
                                <tr>
                                    <th className="px-4 py-3">用户</th>
                                    <th className="px-4 py-3">角色</th>
                                    <th className="px-4 py-3">统计</th>
                                    <th className="px-4 py-3">加入时间</th>
                                    <th className="px-4 py-3 text-right">操作</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {isLoading ? (
                                    <tr>
                                        <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                                            <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                                            正在加载用户...
                                        </td>
                                    </tr>
                                ) : users.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                                            未找到用户。
                                        </td>
                                    </tr>
                                ) : (
                                    users.map((user) => (
                                        <tr key={user.id} className="hover:bg-muted/5 transition-colors">
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary overflow-hidden">
                                                        {user.image ? (
                                                            <div className="relative w-full h-full">
                                                                <Image
                                                                    src={user.image}
                                                                    alt={user.name || "用户"}
                                                                    fill
                                                                    className="object-cover"
                                                                    unoptimized
                                                                />
                                                            </div>
                                                        ) : (
                                                            <UserIcon className="h-4 w-4" />
                                                        )}
                                                    </div>
                                                    <div>
                                                        <div className="font-medium text-foreground">{user.name || "未命名用户"}</div>
                                                        <div className="text-xs text-muted-foreground">{user.email}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <Badge variant={user.role === "admin" ? "default" : "secondary"}>
                                                    {roleLabelMap[user.role] ?? user.role}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                <div className="flex gap-3 text-xs">
                                                    <span title="创建的系列">S: {user._count.series}</span>
                                                    <span title="创建的剧集">E: {user._count.episodes}</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                                                {format(new Date(user.createdAt), "MMM d, yyyy")}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button variant="ghost" size="icon" className="h-8 w-8">
                                                            <MoreVertical className="h-4 w-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuLabel>操作</DropdownMenuLabel>
                                                        <DropdownMenuSeparator />
                                                        {user.role !== "admin" ? (
                                                            <DropdownMenuItem onClick={() => handleUpdateRole(user.id, "admin")}>
                                                                <ShieldAlert className="mr-2 h-4 w-4" />
                                                                提升为管理员
                                                            </DropdownMenuItem>
                                                        ) : (
                                                            <DropdownMenuItem onClick={() => handleUpdateRole(user.id, "user")}>
                                                                <Shield className="mr-2 h-4 w-4" />
                                                                降级为用户
                                                            </DropdownMenuItem>
                                                        )}
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem
                                                            onClick={() => setDeleteId(user.id)}
                                                            className="text-destructive focus:text-destructive"
                                                        >
                                                            <Trash2 className="mr-2 h-4 w-4" />
                                                            删除用户
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {pagination && pagination.totalPages > 1 && (
                        <div className="flex items-center justify-end gap-2 mt-4">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                disabled={page === 1 || isLoading}
                            >
                                上一页                            </Button>
                            <div className="text-sm text-muted-foreground">
                                第 {page} / {pagination.totalPages} 页                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                                disabled={page === pagination.totalPages || isLoading}
                            >
                                下一页                            </Button>
                        </div>
                    )}
                </CardContent>
            </Card>

            <ConfirmDialog
                open={!!deleteId}
                onClose={() => setDeleteId(null)}
                title="删除用户"
                message="确定要删除该用户吗？此操作无法撤销，并会删除其所有数据。"
                onConfirm={() => {
                    if (deleteId) {
                        handleDeleteUser(deleteId);
                        setDeleteId(null);
                    }
                }}
                confirmText="删除用户"
                variant="destructive"
            />

            <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>添加新用户</DialogTitle>
                        <DialogDescription>
                            填写以下信息以创建新用户，密码将使用 bcrypt 加密保存。
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleAddUser}>
                        <div className="space-y-4 my-4">
                            <div className="space-y-2">
                                <Label htmlFor="email">邮箱</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    placeholder="user@example.com"
                                    value={newUserForm.email}
                                    onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="password">密码</Label>
                                <Input
                                    id="password"
                                    type="password"
                                    placeholder="不少于 6 个字符"
                                    value={newUserForm.password}
                                    onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                                    required
                                    minLength={6}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="name">显示名称</Label>
                                <Input
                                    id="name"
                                    placeholder="（选填）"
                                    value={newUserForm.name}
                                    onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="role">角色</Label>
                                <select
                                    id="role"
                                    className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                    value={newUserForm.role}
                                    onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value })}
                                >
                                    <option value="user">用户</option>
                                    <option value="editor">编辑</option>
                                    <option value="admin">管理员</option>
                                </select>
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>
                                取消
                            </Button>
                            <Button type="submit" disabled={isAdding}>
                                {isAdding ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                {isAdding ? "创建中..." : "保存创建"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}