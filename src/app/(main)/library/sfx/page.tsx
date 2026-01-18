"use client";

import React, { useEffect, useState, useMemo } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Download, AlertCircle, CheckCircle2, Trash2, Search, Filter } from "lucide-react";
import { SFXCategory } from "@/lib/audio/sfxCategories";
import { SFXCard } from "@/components/library/SFXCard";
import { cn } from "@/lib/infra/utils";

interface SFXStatus extends EnhancedSoundEffect {
    status: "present" | "missing";
}

// Enhanced Sound Effect Type helper
import { EnhancedSoundEffect } from "@/lib/audio/sfxCategories";

export default function SFXLibraryPage() {
    const [sfxList, setSfxList] = useState<SFXStatus[]>([]);
    const [loading, setLoading] = useState(true);
    const [isSyncing, setIsSyncing] = useState(false);
    const [isCleaning, setIsCleaning] = useState(false);

    // Filters
    const [activeCategory, setActiveCategory] = useState<string>("all");
    const [filterStatus, setFilterStatus] = useState<"all" | "present" | "missing">("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [playingId, setPlayingId] = useState<string | null>(null);

    const categories: SFXCategory[] = [
        "impact", "environment", "foley", "ui", "transition", "emotion"
    ];

    const fetchStatus = async () => {
        try {
            setLoading(true);
            const res = await fetch("/api/library/sfx/status");
            if (!res.ok) throw new Error("Failed to fetch SFX status");
            const data = await res.json();
            setSfxList(data);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchStatus();
    }, []);

    // Filter Logic
    const filteredList = useMemo(() => {
        let results = sfxList;

        // Category
        if (activeCategory !== 'all') {
            results = results.filter(s => s.category === activeCategory);
        }

        // Status
        if (filterStatus !== 'all') {
            results = results.filter(s => s.status === filterStatus);
        }

        // Search
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            results = results.filter(s =>
                s.name.toLowerCase().includes(q) ||
                s.filename.toLowerCase().includes(q) ||
                s.category.includes(q)
            );
        }

        return results;
    }, [sfxList, activeCategory, filterStatus, searchQuery]);

    // Stats
    const missingCount = sfxList.filter(s => s.status === 'missing').length;
    const totalCount = sfxList.length;


    // Handlers
    const handleReset = async () => {
        const confirmResult = confirm("清理操作：\n1. 删除 0 字节无效文件\n2. 从列表中移除所有缺失项 (Prune)\n\n确定要执行吗？");
        if (!confirmResult) return;

        try {
            setIsCleaning(true);
            const res = await fetch("/api/library/sfx/clean", {
                method: "POST",
                body: JSON.stringify({ prune: true }),
                headers: { 'Content-Type': 'application/json' }
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            alert(data.message);
            await fetchStatus();
        } catch (error) {
            console.error(error);
            alert("Cleanup failed.");
        } finally {
            setIsCleaning(false);
        }
    };

    const handleSync = async () => {
        try {
            setIsSyncing(true);
            const res = await fetch("/api/library/sfx/sync", { method: "POST" });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Sync failed");

            alert(data.message);
            await fetchStatus();
        } catch (error) {
            console.error(error);
            alert("Sync failed. Check console for details.");
        } finally {
            setIsSyncing(false);
        }
    };

    return (
        <div className="h-full flex flex-col space-y-6 container mx-auto py-6 max-w-7xl">
            {/* Header Area */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight mb-1 bg-gradient-to-r from-primary to-primary/50 bg-clip-text text-transparent">
                        音效素材库
                    </h1>
                    <div className="flex items-center gap-3 text-sm text-muted-foreground">
                        <Badge variant="outline" className="px-2 py-0.5 h-6">
                            共 {totalCount} 个资源
                        </Badge>
                        {missingCount > 0 ? (
                            <span className="text-destructive flex items-center gap-1.5 bg-destructive/10 px-2 py-0.5 rounded-full text-xs font-medium">
                                <AlertCircle className="h-3.5 w-3.5" />
                                {missingCount} 缺失
                            </span>
                        ) : (
                            <span className="text-green-500 flex items-center gap-1.5 bg-green-500/10 px-2 py-0.5 rounded-full text-xs font-medium">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                全部就绪
                            </span>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <Button onClick={handleReset} variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive" disabled={isCleaning}>
                        {isCleaning ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                        清理
                    </Button>
                    <Button onClick={handleSync} disabled={isSyncing} className="shadow-lg shadow-primary/20">
                        {isSyncing ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                同步中...
                            </>
                        ) : (
                            <>
                                <Download className="mr-2 h-4 w-4" />
                                同步缺失资源
                            </>
                        )}
                    </Button>
                </div>
            </div>

            {/* Controls Area */}
            <div className="flex flex-col md:flex-row gap-4 items-center bg-muted/30 p-2 rounded-xl border">
                {/* Search */}
                <div className="relative w-full md:w-64">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        placeholder="搜索音效..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9 h-10 border-muted-foreground/20"
                    />
                </div>

                {/* Status Filter */}
                <div className="flex bg-muted rounded-lg p-1 gap-1">
                    <Button
                        variant={filterStatus === 'all' ? 'secondary' : 'ghost'}
                        size="sm"
                        className="h-8 text-xs px-3"
                        onClick={() => setFilterStatus('all')}
                    >
                        全部
                    </Button>
                    <Button
                        variant={filterStatus === 'present' ? 'secondary' : 'ghost'}
                        size="sm"
                        className="h-8 text-xs px-3 text-green-600"
                        onClick={() => setFilterStatus('present')}
                    >
                        可用
                    </Button>
                    <Button
                        variant={filterStatus === 'missing' ? 'secondary' : 'ghost'}
                        size="sm"
                        className="h-8 text-xs px-3 text-destructive"
                        onClick={() => setFilterStatus('missing')}
                    >
                        缺失
                    </Button>
                </div>

                {/* Vertical Divider */}
                <div className="hidden md:block w-px h-8 bg-border mx-2" />

                {/* Category Pills */}
                <div className="flex-1 overflow-x-auto w-full no-scrollbar flex items-center gap-2">
                    <Button
                        variant={activeCategory === 'all' ? "secondary" : "ghost"}
                        onClick={() => setActiveCategory("all")}
                        className="h-9 px-4 rounded-lg whitespace-nowrap"
                    >
                        全部
                    </Button>
                    {categories.map((cat) => (
                        <Button
                            key={cat}
                            variant={activeCategory === cat ? "secondary" : "ghost"}
                            onClick={() => setActiveCategory(cat)}
                            className={cn(
                                "h-9 px-4 rounded-lg whitespace-nowrap capitalize",
                                activeCategory === cat && "bg-primary/10 text-primary hover:bg-primary/20"
                            )}
                        >
                            {/* Map English categories to Chinese labels if needed, or use labels from sfxCategories */}
                            {cat === 'impact' && '打击感'}
                            {cat === 'environment' && '环境音'}
                            {cat === 'foley' && '拟音'}
                            {cat === 'ui' && '界面'}
                            {cat === 'transition' && '转场'}
                            {cat === 'emotion' && '情绪'}
                        </Button>
                    ))}
                </div>
            </div>

            {/* Grid Content */}
            <ScrollArea className="flex-1 h-[calc(100vh-220px)] rounded-xl border bg-muted/10 p-4">
                {loading ? (
                    <div className="flex h-64 items-center justify-center">
                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                ) : filteredList.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
                        {filteredList.map((sfx) => (
                            <SFXCard
                                key={sfx.id}
                                sfx={sfx}
                                isPlaying={playingId === sfx.id}
                                onPlay={(id, isPlaying) => setPlayingId(isPlaying ? id : null)}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                        <Filter className="h-12 w-12 mb-4 opacity-20" />
                        <p>未找到匹配的音效</p>
                        <Button variant="link" onClick={() => { setSearchQuery(""); setActiveCategory("all"); }}>
                            清除筛选
                        </Button>
                    </div>
                )}
            </ScrollArea>
        </div>
    );
}
