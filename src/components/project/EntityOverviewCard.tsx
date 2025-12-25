import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui";
import { ArrowRight, LucideIcon } from "lucide-react";
import { ReactNode } from "react";

interface StatItem {
    label: string;
    value: string | number | ReactNode;
    highlight?: boolean;
}

interface EntityOverviewCardProps {
    title: string;
    icon: LucideIcon;
    iconColor: string;
    href: string;
    stats: StatItem[];
    footerText: string;
    children?: ReactNode;
    emptyState?: ReactNode;
    isEmpty?: boolean;
}

export function EntityOverviewCard({
    title,
    icon: Icon,
    iconColor,
    href,
    stats,
    footerText,
    children,
    emptyState,
    isEmpty = false,
}: EntityOverviewCardProps) {
    return (
        <Link href={href}>
            <Card variant="interactive" className="h-full hover:shadow-lg transition-shadow">
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <CardTitle className="text-lg">{title}</CardTitle>
                        <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${iconColor}`}>
                            <Icon className="h-5 w-5" />
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    {isEmpty && emptyState ? (
                        emptyState
                    ) : (
                        <>
                            <div className="space-y-2">
                                {stats.map((stat, index) => (
                                    <div key={index} className="flex items-center justify-between">
                                        <span className="text-sm text-muted-foreground">{stat.label}</span>
                                        <span
                                            className={
                                                stat.highlight
                                                    ? "text-sm font-medium text-green-600 dark:text-green-400"
                                                    : "text-lg font-semibold"
                                            }
                                        >
                                            {stat.value}
                                        </span>
                                    </div>
                                ))}
                            </div>
                            {children}
                        </>
                    )}
                    <div className="mt-4 flex items-center text-sm text-primary">
                        {footerText}
                        <ArrowRight className="h-4 w-4 ml-1" />
                    </div>
                </CardContent>
            </Card>
        </Link>
    );
}

