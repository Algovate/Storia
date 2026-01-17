"use client";

import { Button } from "@/components/ui/Button";
import { Copy, AlertCircle } from "lucide-react";
import { getMediaType, getFilenameFromUrl, type MediaType } from "@/lib/infra/utils/mediaDetection";

interface MediaPreviewProps {
    url: string;
}

export function MediaPreview({ url }: MediaPreviewProps) {
    const mediaType = getMediaType(url);
    const filename = getFilenameFromUrl(url);

    const copyUrl = () => {
        navigator.clipboard.writeText(url);
    };

    return (
        <div className="border rounded-lg overflow-hidden bg-muted/20">
            <MediaPreviewHeader filename={filename} onCopy={copyUrl} />
            <div className="p-4 bg-background">
                <MediaContent url={url} type={mediaType} />
            </div>
        </div>
    );
}

interface MediaPreviewHeaderProps {
    filename: string;
    onCopy: () => void;
}

function MediaPreviewHeader({ filename, onCopy }: MediaPreviewHeaderProps) {
    return (
        <div className="p-2 bg-muted/40 border-b flex items-center justify-between">
            <span className="text-xs font-mono text-muted-foreground truncate flex-1">
                {filename}
            </span>
            <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 shrink-0"
                onClick={onCopy}
            >
                <Copy className="h-3 w-3" />
            </Button>
        </div>
    );
}

interface MediaContentProps {
    url: string;
    type: MediaType;
}

function MediaContent({ url, type }: MediaContentProps) {
    switch (type) {
        case 'image':
            return <ImagePreview url={url} />;
        case 'video':
            return <VideoPreview url={url} />;
        case 'audio':
            return <AudioPreview url={url} />;
        default:
            return <UnknownMediaLink url={url} />;
    }
}

function ImagePreview({ url }: { url: string }) {
    const handleError = (e: React.SyntheticEvent<HTMLImageElement>) => {
        const target = e.currentTarget;
        target.style.display = 'none';
        const parent = target.parentElement;
        if (parent) {
            parent.innerHTML = '<div class="text-sm text-destructive p-4 text-center flex items-center justify-center gap-2"><svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>Failed to load image</div>';
        }
    };

    return (
        <div className="flex justify-center">
            <img
                src={url}
                alt="Generated content"
                className="max-w-full h-auto max-h-[400px] rounded border shadow-sm"
                onError={handleError}
            />
        </div>
    );
}

function VideoPreview({ url }: { url: string }) {
    const handleError = (e: React.SyntheticEvent<HTMLVideoElement>) => {
        const target = e.currentTarget;
        target.style.display = 'none';
        const parent = target.parentElement;
        if (parent) {
            parent.innerHTML = '<div class="text-sm text-destructive p-4 text-center flex items-center justify-center gap-2"><svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>Failed to load video</div>';
        }
    };

    return (
        <video
            src={url}
            controls
            className="w-full max-h-[400px] rounded border shadow-sm"
            onError={handleError}
        >
            Your browser does not support the video tag.
        </video>
    );
}

function AudioPreview({ url }: { url: string }) {
    const handleError = (e: React.SyntheticEvent<HTMLAudioElement>) => {
        const target = e.currentTarget;
        target.style.display = 'none';
        const parent = target.parentElement;
        if (parent) {
            parent.innerHTML = '<div class="text-sm text-destructive p-4 text-center flex items-center justify-center gap-2"><svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>Failed to load audio</div>';
        }
    };

    return (
        <audio
            src={url}
            controls
            className="w-full"
            onError={handleError}
        >
            Your browser does not support the audio tag.
        </audio>
    );
}

function UnknownMediaLink({ url }: { url: string }) {
    return (
        <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-primary hover:underline font-mono break-all block"
        >
            {url}
        </a>
    );
}
