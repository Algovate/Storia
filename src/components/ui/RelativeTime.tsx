"use client";

import { useState, useEffect } from "react";
import { formatRelativeTime } from "@/lib/infra/utils";
import { Clock } from "lucide-react";

interface RelativeTimeProps {
    date: Date | string;
    className?: string;
    showIcon?: boolean;
}

/**
 * Client-only time display component to avoid hydration mismatch.
 * Updates every minute to keep the relative time fresh.
 */
export function RelativeTime({ date, className, showIcon = false }: RelativeTimeProps) {
    const [timeString, setTimeString] = useState<string>("");

    useEffect(() => {
        setTimeString(formatRelativeTime(date));
        // Update every minute
        const interval = setInterval(() => {
            setTimeString(formatRelativeTime(date));
        }, 60000);
        return () => clearInterval(interval);
    }, [date]);

    // Return empty during SSR, actual value only on client
    if (!timeString) return <span className="w-12" />;

    if (showIcon) {
        return (
            <div className={`flex items-center gap-1.5 ${className || ""}`}>
                <Clock className="h-3 w-3" />
                <span>{timeString}</span>
            </div>
        );
    }

    return <span className={className}>{timeString}</span>;
}
