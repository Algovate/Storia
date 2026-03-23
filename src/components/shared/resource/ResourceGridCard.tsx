import { Trash2 } from "lucide-react";
import { Button, Card, CardContent, Badge } from "@/components/ui";
import Link from "next/link";
import Image from "next/image";
import { ReactNode, ElementType } from "react";
import { cn } from "@/lib/infra/utils";

interface ResourceGridCardProps {
    title: string;
    subtitle?: ReactNode;
    imageSrc?: string | null;
    href?: string;
    onClick?: () => void;
    badge?: string;
    fallbackIcon: ElementType;
    fallbackText?: string;
    actions?: ReactNode;
    overlay?: ReactNode;
    className?: string; // Additional classes for the card
    priority?: boolean;
}

export function ResourceGridCard({
    title,
    subtitle,
    imageSrc,
    href,
    onClick,
    badge,
    fallbackIcon: FallbackIcon,
    fallbackText = "暂无预览",
    actions,
    overlay,
    className,
    priority
}: ResourceGridCardProps) {
    const shouldUnoptimize = !!imageSrc && (imageSrc.startsWith("http://") || imageSrc.startsWith("data:"));

    const CardBody = (
        <Card
            className={cn(
                "group cursor-pointer hover:shadow-lg hover:border-primary/50 transition-all duration-300 overflow-hidden relative",
                className
            )}
            onClick={onClick}
        >
            <CardContent className="p-0">
                {/* Image Area */}
                <div className="aspect-video w-full bg-muted relative overflow-hidden">
                    {imageSrc ? (
                        <Image
                            src={imageSrc}
                            alt={title}
                            fill
                            className="object-cover transition-transform duration-700 group-hover:scale-105"
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1536px) 25vw, 16vw"
                            unoptimized={shouldUnoptimize}
                            priority={priority}
                        />
                    ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-primary/5 text-primary/40 group-hover:text-primary/60 transition-colors">
                            <FallbackIcon className="h-10 w-10 mb-2" />
                            <span className="text-[10px] font-medium">{fallbackText}</span>
                        </div>
                    )}

                    {/* Badge (Top Left) */}
                    {badge && (
                        <div className="absolute top-2 left-2 z-20">
                            <Badge variant="secondary" className="bg-background/80 backdrop-blur-sm shadow-sm border text-[10px] h-5 px-1.5 pointer-events-none">
                                {badge}
                            </Badge>
                        </div>
                    )}

                    {/* Actions (Top Right) */}
                    {actions && (
                        <div className="absolute top-2 right-2 z-20 opacity-0 group-hover:opacity-100 transition-opacity">
                            {actions}
                        </div>
                    )}

                    {/* Overlay (e.g. checkmark) */}
                    {overlay}
                </div>

                {/* Info Area */}
                <div className="p-3 bg-card border-t group-hover:bg-muted/30 transition-colors relative z-20">
                    <div className="flex items-start justify-between gap-2">
                        <div className="w-full min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                                <h4 className="font-semibold text-sm truncate leading-tight group-hover:text-primary transition-colors">
                                    {title}
                                </h4>
                                {(href || onClick) && (
                                    <span className="text-xs text-primary opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                                        查看详情
                                    </span>
                                )}
                            </div>
                            {subtitle && (
                                <div className="text-[10px] text-muted-foreground/80">
                                    {subtitle}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );

    if (href) {
        return <Link href={href}>{CardBody}</Link>;
    }

    return CardBody;
}
