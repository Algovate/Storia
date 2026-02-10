import { Badge } from "@/components/ui/Badge";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
interface WorldviewPreviewProps {
    storyBible: any;
}

export function WorldviewPreview({ storyBible }: WorldviewPreviewProps) {
    if (!storyBible) return null;

    return (
        <div className="bg-muted/30 p-4 rounded-lg mb-4 text-sm">
            <h5 className="font-semibold mb-2">世界观设定预览</h5>
            <p className="line-clamp-3 text-muted-foreground">{storyBible.seriesSummary}</p>
            <div className="mt-2 flex gap-2 flex-wrap">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {storyBible.characters?.slice(0, 5).map((c: any) => (
                    <Badge key={c.name} variant="secondary">{c.name}</Badge>
                ))}
            </div>
        </div>
    );
}
