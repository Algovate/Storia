import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

export interface CompressionOptions {
    /** Max width or height in pixels. Default: 1280 */
    maxDimension?: number;
    /** Exact width in pixels (takes precedence over maxDimension) */
    width?: number;
    /** Exact height in pixels (takes precedence over maxDimension) */
    height?: number;
    /** JPEG quality (1-100). Default: 80 */
    quality?: number;
    /** Output format. Default: 'jpeg' */
    format?: 'jpeg' | 'png' | 'webp';
    /** Resize fit mode. Default: 'inside' for maxDimension, 'cover' for exact dimensions */
    fit?: 'cover' | 'contain' | 'fill' | 'inside' | 'outside';
}

/**
 * Compresses an image optimization for AI Video APIs.
 * Resizes to ensure max dimension is not exceeded and compresses to specified quality.
 * Returns a Buffer.
 */
export async function compressImage(
    input: string | Buffer,
    options: CompressionOptions = {}
): Promise<Buffer> {
    const {
        maxDimension = 1280,
        quality = 80,
        format = 'jpeg'
    } = options;

    let inputBuffer: Buffer;

    // Resolve input to Buffer
    if (typeof input === 'string') {
        if (input.startsWith('http://') || input.startsWith('https://')) {
            const response = await fetch(input);
            if (!response.ok) {
                throw new Error(`Failed to fetch image: ${input}`);
            }
            inputBuffer = Buffer.from(await response.arrayBuffer());
        } else if (input.startsWith('data:')) {
            // Handle Data URI
            const base64Data = input.split(';base64,').pop();
            if (!base64Data) {
                throw new Error('Invalid data URI');
            }
            inputBuffer = Buffer.from(base64Data, 'base64');
        } else {
            let absolutePath = input;
            if (input.startsWith('/') && !fs.existsSync(input)) {
                // Try relative to public dir if absolute path fails
                // Remove leading slashes before joining with public dir
                const publicPath = path.resolve(process.cwd(), 'public', input.replace(/^\/+/, ''));
                if (fs.existsSync(publicPath)) {
                    absolutePath = publicPath;
                } else {
                    // Also try with the original path structure (for backward compatibility)
                    // Use path.resolve to avoid path.join resetting when input starts with '/'
                    const publicPathAlt = path.resolve(process.cwd(), 'public', input.replace(/^\/+/, ''));
                    if (fs.existsSync(publicPathAlt)) {
                        absolutePath = publicPathAlt;
                    }
                }
            } else if (!input.startsWith('/') && !path.isAbsolute(input)) {
                // Relative path - try relative to cwd first, then public dir
                if (!fs.existsSync(input)) {
                    const publicPath = path.resolve(process.cwd(), 'public', input);
                    if (fs.existsSync(publicPath)) {
                        absolutePath = publicPath;
                    }
                }
            }

            if (!fs.existsSync(absolutePath)) {
                throw new Error(`Image file not found: ${input} (resolved to: ${absolutePath})`);
            }
            inputBuffer = fs.readFileSync(absolutePath);
        }
    } else {
        inputBuffer = input;
    }

    // Process with sharp
    try {
        let pipeline = sharp(inputBuffer);

        // Get metadata to check dimensions
        const metadata = await pipeline.metadata();
        const originalWidth = metadata.width || 0;
        const originalHeight = metadata.height || 0;

        // Resize if needed
        if (options.width && options.height) {
            // Exact dimensions specified - use cover to fill the target size
            pipeline = pipeline.resize(options.width, options.height, {
                fit: options.fit || 'cover', // Cover fills the target size, may crop
                withoutEnlargement: false // Allow upscaling for exact dimensions
            });
        } else if (originalWidth > maxDimension || originalHeight > maxDimension) {
            // Use maxDimension with aspect ratio preservation
            pipeline = pipeline.resize(maxDimension, maxDimension, {
                fit: options.fit || 'inside', // Maintains aspect ratio, fits within box
                withoutEnlargement: true // Don't upscale small images
            });
        }

        // Compress
        if (format === 'jpeg') {
            pipeline = pipeline.jpeg({ quality });
        } else if (format === 'png') {
            pipeline = pipeline.png({ quality });
        } else if (format === 'webp') {
            pipeline = pipeline.webp({ quality });
        }

        const outputBuffer = await pipeline.toBuffer();

        // Log savings (dev only or if significant)
        const originalSize = inputBuffer.length;
        const newSize = outputBuffer.length;
        const savings = ((originalSize - newSize) / originalSize * 100).toFixed(1);

        if (process.env.NODE_ENV === 'development') {
            console.log(`[ImageCompression] Compressed: ${Math.round(originalSize / 1024)}KB -> ${Math.round(newSize / 1024)}KB (${savings}% saved)`);
        }

        return outputBuffer;
    } catch (error) {
        console.error('[ImageCompression] Failed to compress image', error);
        // Fallback: return original buffer if compression fails
        return inputBuffer;
    }
}
