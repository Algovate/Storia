interface DetailItemProps {
    label: string;
    content?: string | null;
}

export function DetailItem({ label, content }: DetailItemProps) {
    if (!content) return null;
    return (
        <div className="p-2 hover:bg-muted/20 rounded-md transition-colors group">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1 group-hover:text-primary transition-colors">{label}</span>
            <p className="text-xs text-foreground/90 dark:text-foreground leading-relaxed">
                {content}
            </p>
        </div>
    );
}
