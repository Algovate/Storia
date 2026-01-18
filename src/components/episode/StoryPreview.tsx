import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface StoryPreviewProps {
    storyText: string;
}

// Full-width colon character for dialogue detection (built dynamically to avoid Tailwind CSS scanning issues)
const FULLWIDTH_COLON = String.fromCharCode(0xFF1A);

export function StoryPreview({ storyText }: StoryPreviewProps) {
    return (
        <div className="story-editor-text w-full max-w-none animate-in fade-in duration-200 pb-20">
            <div className="prose prose-lg dark:prose-invert max-w-none
                    prose-headings:font-serif prose-headings:font-bold 
                    prose-p:font-serif prose-p:leading-loose prose-p:tracking-wide
                    prose-blockquote:border-l-4 prose-blockquote:border-primary/30 prose-blockquote:bg-primary/5 prose-blockquote:py-1 prose-blockquote:px-4 prose-blockquote:rounded-r-lg prose-blockquote:not-italic
                    prose-strong:text-primary/90 prose-strong:font-bold
                    prose-code:text-primary prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-md prose-code:font-mono prose-code:text-sm prose-code:before:content-[''] prose-code:after:content-['']
                    prose-hr:border-primary/20 prose-hr:my-8
                ">
                <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                        // Headers - Script Style
                        h1: ({ node, ...props }) => (
                            <div className="flex flex-col items-center mt-12 mb-8 pb-4 border-b border-border/50">
                                <h1 className="text-3xl font-bold text-center !mb-2 text-foreground" {...props} />
                            </div>
                        ),
                        h2: ({ node, ...props }) => (
                            <h2 className="text-2xl font-bold mt-10 mb-4 flex items-center gap-3 text-primary/90" {...props} />
                        ),
                        h3: ({ node, ...props }) => (
                            <h3 className="text-xl font-semibold mt-8 mb-3 text-foreground/80 border-l-4 border-primary/40 pl-3" {...props} />
                        ),

                        // Paragraphs - Detect Dialogue
                        p: ({ node, children, ...props }) => {
                            // Check if children is string and looks like dialogue (simple heuristic)
                            const text = String(children);
                            // Dialogue pattern with dynamically constructed regex to avoid Tailwind scanning issues
                            const dialoguePattern = new RegExp(`^(".*"|'.*'|「.*」|『.*』|.*[${FULLWIDTH_COLON}:].*["「『]).*`);
                            const isDialogue = dialoguePattern.test(text);

                            if (isDialogue) {
                                return (
                                    <p className="text-lg leading-relaxed my-3 pl-6 border-l-2 border-primary/20 text-foreground/85 font-medium italic bg-muted/10 py-1 rounded-r-lg" {...props}>
                                        {children}
                                    </p>
                                );
                            }

                            return <p className="text-lg leading-loose my-4 text-foreground/90 indent-8 text-justify" {...props}>{children}</p>;
                        },

                        // Blockquotes - Scene Description or Emphasis
                        blockquote: ({ node, ...props }) => (
                            <blockquote className="my-6 text-muted-foreground italic border-l-4 border-primary/30 pl-4 py-2" {...props} />
                        )
                    }}
                >
                    {storyText}
                </ReactMarkdown>
            </div>
        </div>
    );
}
