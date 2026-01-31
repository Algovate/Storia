import { useState, useEffect, useRef } from 'react';

export interface VideoFrame {
    time: number;
    dataUrl: string;
}

interface UseVideoFramesProps {
    videoUrl: string | null;
    frameCount?: number;
    width?: number; // Desired width for the extracted frames
}

export function useVideoFrames({ videoUrl, frameCount = 10, width = 160 }: UseVideoFramesProps) {
    const [frames, setFrames] = useState<VideoFrame[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [duration, setDuration] = useState<number>(0);

    useEffect(() => {
        if (!videoUrl) {
            setFrames([]);
            setDuration(0);
            return;
        }

        let isMounted = true;
        const video = document.createElement('video');
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');

        // Enable cross-origin for external videos if needed
        video.crossOrigin = 'anonymous';
        video.src = videoUrl;
        video.muted = true;
        video.playsInline = true;

        const extractFrames = async () => {
            setLoading(true);
            setError(null);
            setFrames([]);

            try {
                // Wait for metadata to load to get duration and dimensions
                await new Promise<void>((resolve, reject) => {
                    video.onloadedmetadata = () => resolve();
                    video.onerror = () => reject(new Error('Failed to load video metadata'));
                    // Set a timeout in case the video fails to load
                    setTimeout(() => reject(new Error('Timeout loading video metadata')), 10000);
                });

                if (!isMounted) return;

                const videoDuration = video.duration;
                setDuration(videoDuration);

                // Calculate height based on aspect ratio
                const aspectRatio = video.videoHeight / video.videoWidth;
                const height = Math.round(width * aspectRatio);

                canvas.width = width;
                canvas.height = height;

                const extractedFrames: VideoFrame[] = [];

                // Generate time points
                // We want frames distributed evenly. 
                // If frameCount is 1, take the middle.
                // If frameCount > 1, take from start to end.
                const timePoints: number[] = [];
                if (frameCount === 1) {
                    timePoints.push(videoDuration / 2);
                } else {
                    const step = videoDuration / Math.max(1, frameCount);
                    // Instead of starting at 0, maybe start a bit in to avoid black frames? 
                    // Let's stick to evenly distributed for now.
                    for (let i = 0; i < frameCount; i++) {
                        // To avoid the very last frame which might be problematic, 
                        // and to center the capture points a bit:
                        // Let's just do simple interpolation
                        timePoints.push(Math.min(videoDuration - 0.1, i * step));
                    }
                }

                for (const time of timePoints) {
                    if (!isMounted) break;

                    // Seek to time
                    video.currentTime = time;

                    // Wait for seek to complete
                    await new Promise<void>((resolve, reject) => {
                        const onSeeked = () => {
                            video.removeEventListener('seeked', onSeeked);
                            resolve();
                        }
                        video.addEventListener('seeked', onSeeked);
                        // Safety timeout for seeking
                        setTimeout(() => {
                            video.removeEventListener('seeked', onSeeked);
                            // If seek times out, we might just resolve to try drawing anyway or skip
                            resolve();
                        }, 2000);
                    });

                    // Draw to canvas
                    if (context) {
                        context.drawImage(video, 0, 0, width, height);
                        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
                        extractedFrames.push({ time, dataUrl });
                    }
                }

                if (isMounted) {
                    setFrames(extractedFrames);
                }

            } catch (err) {
                if (isMounted) {
                    console.error("Error extracting frames:", err);
                    setError(err instanceof Error ? err.message : 'Unknown error extracting frames');
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                    // Cleanup
                    video.removeAttribute('src');
                    video.load();
                }
            }
        };

        extractFrames();

        return () => {
            isMounted = false;
            video.removeAttribute('src');
            video.load();
        };
    }, [videoUrl, frameCount, width]);

    return { frames, loading, error, duration };
}
