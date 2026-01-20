"use client";

import { useSession, signOut } from "next-auth/react";
import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import { User, LogOut, Settings, Shield } from "lucide-react";

// =============================================================================
// Types & Constants
// =============================================================================

interface MenuPosition {
    top: number;
    right: number;
}

interface MenuItem {
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    adminOnly?: boolean;
}

const MENU_ITEMS: MenuItem[] = [
    { href: "/profile", label: "个人资料", icon: User },
    { href: "/settings", label: "设置", icon: Settings },
    { href: "/admin", label: "管理控制台", icon: Shield, adminOnly: true },
];

const MENU_OFFSET = 8; // mt-2 = 8px
const MENU_Z_INDEX = 9999;

// =============================================================================
// Hooks
// =============================================================================

/**
 * 计算下拉菜单位置
 */
function useMenuPosition(
    isOpen: boolean,
    buttonRef: React.RefObject<HTMLButtonElement | null>
): MenuPosition | null {
    const [position, setPosition] = useState<MenuPosition | null>(null);

    useEffect(() => {
        if (isOpen && buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            setPosition({
                top: rect.bottom + MENU_OFFSET,
                right: window.innerWidth - rect.right,
            });
        } else {
            setPosition(null);
        }
    }, [isOpen, buttonRef]);

    return position;
}

/**
 * 点击外部区域关闭菜单
 */
function useClickOutside(
    isOpen: boolean,
    onClose: () => void,
    buttonRef: React.RefObject<HTMLButtonElement | null>,
    menuRef: React.RefObject<HTMLDivElement | null>
): void {
    useEffect(() => {
        if (!isOpen) return;

        function handleClickOutside(event: MouseEvent) {
            const target = event.target as Node;
            // 如果点击的是按钮或菜单内部，不关闭
            if (
                buttonRef.current?.contains(target) ||
                menuRef.current?.contains(target)
            ) {
                return;
            }
            onClose();
        }

        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [isOpen, onClose, buttonRef, menuRef]);
}

// =============================================================================
// Sub-components
// =============================================================================

interface AvatarButtonProps {
    user: {
        name?: string | null;
        email: string;
        image?: string | null;
    };
    onClick: () => void;
    buttonRef: React.RefObject<HTMLButtonElement | null>;
}

function AvatarButton({ user, onClick, buttonRef }: AvatarButtonProps) {
    const initials = user.name?.charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase();

    return (
        <button
            ref={buttonRef}
            onClick={onClick}
            className="flex items-center gap-2 p-1 rounded-full hover:bg-slate-700/50 transition-colors"
            aria-label="用户菜单"
            aria-expanded={false}
        >
            {user.image ? (
                <Image
                    src={user.image}
                    alt={user.name || "User"}
                    width={32}
                    height={32}
                    className="rounded-full object-cover"
                    unoptimized
                />
            ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white text-sm font-semibold">
                    {initials}
                </div>
            )}
        </button>
    );
}

interface UserInfoSectionProps {
    user: {
        name?: string | null;
        email: string;
    };
    isAdmin: boolean;
}

function UserInfoSection({ user, isAdmin }: UserInfoSectionProps) {
    return (
        <div className="px-4 py-3 border-b border-slate-700">
            <p className="text-sm font-medium text-white truncate">
                {user.name || user.email}
            </p>
            <p className="text-xs text-slate-400 truncate">{user.email}</p>
            {isAdmin && (
                <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 bg-purple-500/20 text-purple-300 text-xs rounded-full">
                    <Shield className="w-3 h-3" />
                    管理员
                </span>
            )}
        </div>
    );
}

interface MenuItemsProps {
    items: MenuItem[];
    isAdmin: boolean;
    onItemClick: () => void;
}

function MenuItems({ items, isAdmin, onItemClick }: MenuItemsProps) {
    const visibleItems = items.filter((item) => !item.adminOnly || isAdmin);

    return (
        <div className="py-1">
            {visibleItems.map((item) => {
                const Icon = item.icon;
                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        onClick={onItemClick}
                        className="flex items-center gap-3 px-4 py-2 text-sm text-slate-300 hover:bg-slate-700/50 transition-colors"
                    >
                        <Icon className="w-4 h-4" />
                        {item.label}
                    </Link>
                );
            })}
        </div>
    );
}

interface LogoutButtonProps {
    onLogout: () => void;
}

function LogoutButton({ onLogout }: LogoutButtonProps) {
    return (
        <div className="border-t border-slate-700 py-1">
            <button
                onClick={onLogout}
                className="flex items-center gap-3 w-full px-4 py-2 text-sm text-red-400 hover:bg-slate-700/50 transition-colors"
            >
                <LogOut className="w-4 h-4" />
                退出登录
            </button>
        </div>
    );
}

interface DropdownMenuProps {
    user: {
        name?: string | null;
        email: string;
    };
    isAdmin: boolean;
    position: MenuPosition;
    menuRef: React.RefObject<HTMLDivElement | null>;
    onClose: () => void;
}

function DropdownMenu({
    user,
    isAdmin,
    position,
    menuRef,
    onClose,
}: DropdownMenuProps) {
    const handleLogout = useCallback(() => {
        signOut({ callbackUrl: "/login" });
    }, []);

    return createPortal(
        <div
            ref={menuRef}
            className="fixed w-56 bg-slate-800 border border-slate-700 rounded-xl shadow-xl overflow-hidden"
            style={{
                top: `${position.top}px`,
                right: `${position.right}px`,
                zIndex: MENU_Z_INDEX,
            }}
            role="menu"
            aria-orientation="vertical"
        >
            <UserInfoSection user={user} isAdmin={isAdmin} />
            <MenuItems items={MENU_ITEMS} isAdmin={isAdmin} onItemClick={onClose} />
            <LogoutButton onLogout={handleLogout} />
        </div>,
        document.body
    );
}

// =============================================================================
// Main Component
// =============================================================================

/**
 * 用户菜单组件
 * 显示当前登录用户信息和操作菜单
 * 使用 Portal 渲染下拉菜单以避免 z-index 堆叠上下文问题
 */
export function UserMenu() {
    const { data: session, status } = useSession();
    const [isOpen, setIsOpen] = useState(false);
    const [mounted, setMounted] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);

    const menuPosition = useMenuPosition(isOpen, buttonRef);
    const toggleMenu = useCallback(() => setIsOpen((prev) => !prev), []);
    const closeMenu = useCallback(() => setIsOpen(false), []);

    useClickOutside(isOpen, closeMenu, buttonRef, menuRef);

    // 客户端挂载检查（SSR 安全）
    useEffect(() => {
        setMounted(true);
    }, []);

    // Loading state
    if (status === "loading") {
        return (
            <div
                className="w-8 h-8 rounded-full bg-slate-700 animate-pulse"
                aria-label="加载中"
            />
        );
    }

    // Not authenticated
    if (!session?.user) {
        return (
            <Link
                href="/login"
                className="px-4 py-2 text-sm font-medium text-white bg-purple-600 hover:bg-purple-500 rounded-lg transition-colors"
            >
                登录
            </Link>
        );
    }

    const user = session.user;
    const isAdmin = user.role === "admin";

    return (
        <div className="relative">
            <AvatarButton user={user} onClick={toggleMenu} buttonRef={buttonRef} />

            {mounted && isOpen && menuPosition && (
                <DropdownMenu
                    user={user}
                    isAdmin={isAdmin}
                    position={menuPosition}
                    menuRef={menuRef}
                    onClose={closeMenu}
                />
            )}
        </div>
    );
}
