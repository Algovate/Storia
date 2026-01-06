"use client";

interface StoryPreviewProps {
    storyText: string;
}

export function StoryPreview({ storyText }: StoryPreviewProps) {
    return (
        <div className="prose prose-lg prose-slate dark:prose-invert max-w-none animate-in fade-in duration-200">
            {storyText.split(/\n/).map((line, idx) => {
                const trimmedLine = line.trim();

                // Empty line = paragraph break
                if (!trimmedLine) {
                    return <div key={idx} className="h-4" />;
                }

                // H1: # Title
                if (trimmedLine.startsWith('# ')) {
                    return (
                        <h1 key={idx} className="text-3xl font-bold text-foreground mt-8 mb-4 pb-2 border-b border-border/50">
                            {trimmedLine.slice(2)}
                        </h1>
                    );
                }

                // H2: ## or 《...》 Style title
                if (trimmedLine.startsWith('## ') || trimmedLine.startsWith('《')) {
                    const title = trimmedLine.startsWith('## ') ? trimmedLine.slice(3) : trimmedLine;
                    return (
                        <h2 key={idx} className="text-2xl font-bold text-foreground mt-8 mb-3 flex items-center gap-2">
                            <span className="w-1 h-6 bg-primary rounded-full" />
                            {title}
                        </h2>
                    );
                }

                // H3: ### Section
                if (trimmedLine.startsWith('### ')) {
                    return (
                        <h3 key={idx} className="text-xl font-semibold text-foreground/90 mt-6 mb-2 flex items-center gap-2">
                            <span className="w-2 h-2 bg-primary/60 rounded-full" />
                            {trimmedLine.slice(4)}
                        </h3>
                    );
                }

                // Divider: ---
                if (trimmedLine === '---' || trimmedLine === '***') {
                    return (
                        <div key={idx} className="my-8 flex items-center justify-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-muted-foreground/30" />
                            <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/20" />
                            <span className="w-2 h-2 rounded-full bg-muted-foreground/30" />
                        </div>
                    );
                }

                // Dialogue: Lines starting with "xxx:" or in quotes
                if (/^["「『]/.test(trimmedLine) || /^.{1,10}[：:]\s*["「『]/.test(trimmedLine)) {
                    return (
                        <p key={idx} className="text-lg leading-relaxed my-2 pl-4 border-l-2 border-primary/30 text-foreground/80 italic">
                            {trimmedLine}
                        </p>
                    );
                }

                // Regular paragraph
                return (
                    <p key={idx} className="text-lg leading-loose my-2 text-foreground/90 font-serif first-letter:text-xl first-letter:font-semibold">
                        {trimmedLine}
                    </p>
                );
            })}
        </div>
    );
}

