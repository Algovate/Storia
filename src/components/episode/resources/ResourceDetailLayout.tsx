
import React from "react";
import { Button } from "@/components/ui/Button";
import { ScrollArea } from "@/components/ui";
import { Pencil, ArrowRight, ImageIcon } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import Image from "next/image";

interface ResourceDetailLayoutProps {
    title: string;
    description?: string | null;
    isLinked?: boolean;
    extraHeaderBadge?: React.ReactNode;
    mainImage?: string | null;
    imageAlt?: string;
    showImageSection?: boolean;
    onImageClick?: () => void;
    onEdit?: () => void;
    children?: React.ReactNode;
    imageIcon?: React.ElementType; // Icon to show when no image
    emptyImageText?: string;
}

export function ResourceDetailLayout({
    title,
    description,
    isLinked,
    extraHeaderBadge,
    mainImage,
    imageAlt = "Resource Image",
    showImageSection = true,
    onImageClick,
    onEdit,
    children,
    imageIcon: Icon = ImageIcon,
    emptyImageText = "暂无图片"
}: ResourceDetailLayoutProps) {
    return (
        <div className="flex flex-col h-full bg-background relative overflow-hidden">
            {/* 1. Compact Header */}
            <div className="px-4 py-3 border-b flex items-center justify-between shrink-0 bg-muted/10">
                <div className="flex items-center gap-3 overflow-hidden">
                    <div className="flex-shrink-0">
                        <h1 className="text-base font-bold tracking-tight text-foreground truncate max-w-[200px]">
                            {title}
                        </h1>
                    </div>
                    {isLinked && (
                        <Badge variant="outline" className="text-[10px] px-1.5 h-4.5 font-normal text-muted-foreground border-border/50 gap-1">
                            <ArrowRight className="w-2.5 h-2.5" />
                            已关联系列
                        </Badge>
                    )}
                    {extraHeaderBadge}
                </div>

                {onEdit && (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={onEdit}
                        className="h-7 px-2 text-[10px] gap-1 hover:bg-muted"
                    >
                        <Pencil className="w-3 h-3" />
                        编辑
                    </Button>
                )}
            </div>

            {/* 2. Scrollable Content */}
            <ScrollArea className="flex-1">
                <div className="p-4 space-y-5 pb-20">

                    {/* 2.1 Reference Image (Priority #1) */}
                    {showImageSection && (
                        mainImage ? (
                            <div className="space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5 text-muted-foreground">
                                        <ImageIcon className="w-3.5 h-3.5" />
                                        <h3 className="text-[10px] font-bold uppercase tracking-wider">参考图</h3>
                                    </div>
                                </div>

                                <button
                                    onClick={onImageClick}
                                    className="relative w-full aspect-video rounded-md overflow-hidden bg-muted/30 group hover:ring-2 hover:ring-primary/50 transition-all block"
                                >
                                    <Image
                                        src={mainImage!}
                                        alt={imageAlt}
                                        fill
                                        className="object-cover"
                                    />
                                </button>
                            </div>
                        ) : (
                            <div className="py-8 text-center bg-muted/20 rounded-lg border border-dashed border-border/50">
                                <Icon className="w-10 h-10 mx-auto text-muted-foreground/30 mb-2" />
                                <p className="text-[10px] text-muted-foreground">{emptyImageText}</p>
                            </div>
                        )
                    )}

                    {/* 2.2 Main Content (Slots) */}
                    {children}

                    {/* 2.3 Description */}
                    {description && (
                        <div className="space-y-1 pt-2 border-t border-dashed border-border/50">
                            <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block mb-1">描述</span>
                            <p className="text-xs text-foreground/80 leading-relaxed italic bg-muted/5 p-2 rounded-md">
                                “{description}”
                            </p>
                        </div>
                    )}
                </div>
            </ScrollArea>
        </div >
    );
}
