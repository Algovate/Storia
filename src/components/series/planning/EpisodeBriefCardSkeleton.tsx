import { Skeleton } from "@/components/ui";

export function EpisodeBriefCardSkeleton() {
    return (
        <div className="p-4 rounded-xl border bg-card">
            {/* Header */}
            <div className="flex items-start gap-3 mb-3">
                <Skeleton className="w-10 h-10 rounded-lg" />
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-5 w-32" />
                    <div className="flex gap-1.5">
                        <Skeleton className="h-4 w-12 rounded-full" />
                        <Skeleton className="h-4 w-16 rounded-full" />
                    </div>
                </div>
            </div>

            {/* Synopsis */}
            <div className="space-y-2 mb-4">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-4/5" />
                <Skeleton className="h-3 w-3/5" />
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between pt-3 border-t">
                <Skeleton className="h-7 w-24" />
                <div className="flex gap-1.5">
                    <Skeleton className="h-7 w-7 rounded" />
                    <Skeleton className="h-7 w-7 rounded" />
                </div>
            </div>
        </div>
    );
}
