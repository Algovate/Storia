
export function InfoTile({ title, content }: { title: string; content?: string | null }) {
    return (
        <div className="rounded-lg border border-border/60 bg-gradient-to-br from-muted/70 to-muted/40 p-3 min-h-[70px]">
            <div className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground mb-1.5">{title}</div>
            <div className="text-sm text-foreground/85 leading-relaxed">
                {content || <span className="text-muted-foreground">未填写</span>}
            </div>
        </div>
    );
}
