import { Edit, Trash2 } from "lucide-react";
import { Button, Card, CardContent, Badge } from "@/components/ui";
import Link from "next/link";
import Image from "next/image";
import { ReactNode, ElementType } from "react";

interface SeriesResourceCardProps {
    title: string;
    subtitle?: ReactNode;
    imageSrc?: string | null;
    href: string;
    badge?: string;
    fallbackIcon: ElementType;
    fallbackText?: string;
    onDelete: () => void;
}

export function SeriesResourceCard({
    title,
    subtitle,
    imageSrc,
    href,
    badge,
    fallbackIcon: FallbackIcon,
    fallbackText = "暂无预览",
    onDelete
}: SeriesResourceCardProps) {
    const shouldUnoptimize = !!imageSrc && (imageSrc.startsWith("http://") || imageSrc.startsWith("data:"));

    return (
        <Link href={href}>
            <Card
                className="group cursor-pointer hover:shadow-lg hover:border-primary/50 transition-all duration-300 overflow-hidden relative"
            >
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity z-10 duration-300 flex flex-col justify-end p-4">
                    <div className="translate-y-4 group-hover:translate-y-0 transition-transform duration-300">
                        <Button size="sm" className="w-full bg-white/10 hover:bg-white/20 backdrop-blur-md border-white/20 text-white">
                            <Edit className="h-3.5 w-3.5 mr-2" />
                            查看详情
                        </Button>
                        <Button
                            size="sm"
                            variant="destructive"
                            className="w-full bg-red-500/80 hover:bg-red-500/90 backdrop-blur-md border-red-500/20 text-white mt-2"
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                onDelete();
                            }}
                        >
                            <Trash2 className="h-3.5 w-3.5 mr-2" />
                            删除
                        </Button>
                    </div>
                </div>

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
                    </div>

                    {/* Info Area */}
                    <div className="p-3 bg-card border-t group-hover:bg-muted/30 transition-colors relative z-20">
                        <div className="flex items-start justify-between gap-2">
                            <div className="w-full">
                                <h4 className="font-semibold text-sm truncate leading-tight group-hover:text-primary transition-colors">
                                    {title}
                                </h4>
                                {subtitle && (
                                    <div className="text-[10px] text-muted-foreground/80 mt-1">
                                        {subtitle}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </Link>
    );
}
