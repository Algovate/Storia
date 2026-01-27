import sharp from 'sharp';
import { compressImage } from './compression';
import { logger } from '@/lib/infra/logger';

interface GridOptions {
    /** Target width of the final grid. Default: 1920 */
    width?: number;
    /** Target height of the final grid. Default: 1080 (16:9) or 1920 (1:1) depending on inputs? Let's default to square 1536x1536 for 3x3 of 512s */
    size?: number;
    /** Grid columns. Default: 3 */
    columns?: number;
    /** Grid rows. Default: 3 */
    rows?: number;
}

/**
 * Generates a grid image from a list of image URLs/paths.
 * Uses 3x3 layout by default.
 */
export async function generateReferenceGrid(
    imageUrls: string[],
    options: GridOptions & { prependBlackTile?: boolean } = {}
): Promise<Buffer> {
    const {
        size = 1536, // This will be treated as the MAX dimension
        prependBlackTile = false
    } = options;

    const actualImageCount = imageUrls.length;
    const totalCount = actualImageCount + (prependBlackTile ? 1 : 0);

    let columns = options.columns;
    let rows = options.rows;

    // Auto-detect layout if not explicitly provided
    if (!columns || !rows) {
        if (totalCount <= 4) {
            columns = 2;
            rows = 2;
        } else if (totalCount <= 6) {
            columns = 3;
            rows = 2;
        } else {
            columns = 3;
            rows = 3;
        }
    }

    // Calculate dimensions
    // We want to keep tiles roughly square and consistent.
    // Let's assume 'size' is the width of the final image.
    const canvasWidth = size;
    const tileWidth = Math.floor(canvasWidth / columns);
    // Maintain square tiles for now to prevent distortion, so tileHeight = tileWidth
    const tileHeight = tileWidth;
    const canvasHeight = tileHeight * rows;

    // 1. Fetch and resize all images
    // Limit to max cells
    const maxCells = columns * rows;
    const reservedCells = prependBlackTile ? 1 : 0;
    const availableImageSlots = Math.max(0, maxCells - reservedCells);

    const processUrls = imageUrls.slice(0, availableImageSlots);

    const composites: sharp.OverlayOptions[] = [];

    // Add black tile if requested (always at index 0)
    if (prependBlackTile) {
        try {
            const blackTile = await sharp({
                create: {
                    width: tileWidth,
                    height: tileHeight,
                    channels: 3,
                    background: { r: 0, g: 0, b: 0 }
                }
            })
                .png() // Convert to buffer format
                .toBuffer();

            composites.push({
                input: blackTile,
                top: 0,
                left: 0
            });
        } catch (error) {
            logger.error(
                `[GridGenerator] Failed to create black tile`,
                {
                    context: 'generateReferenceGrid',
                    error: error instanceof Error ? error.message : String(error)
                }
            );
        }
    }

    for (let i = 0; i < processUrls.length; i++) {
        try {
            // Load and resize individual tile
            // Use compressImage logic to fetch buffer first
            // Note: compressImage returns a buffer, we can pass that to sharp
            const imgBuffer = await compressImage(processUrls[i], {
                maxDimension: Math.max(tileWidth, tileHeight),
                quality: 100 // High quality for intermediate
            });

            const tile = await sharp(imgBuffer)
                .resize({
                    width: tileWidth,
                    height: tileHeight,
                    fit: 'cover', // Crop to fill tile
                    position: 'center'
                })
                .toBuffer();

            // Calculate position in grid
            // If prependBlackTile is true, valid images start at index 1
            const gridIndex = i + reservedCells;
            const col = gridIndex % columns;
            const row = Math.floor(gridIndex / columns);

            composites.push({
                input: tile,
                top: row * tileHeight,
                left: col * tileWidth
            });

        } catch (error) {
            logger.error(
                `[GridGenerator] Failed to process image ${processUrls[i]}`,
                {
                    context: 'generateReferenceGrid',
                    imageUrl: processUrls[i],
                    imageIndex: i,
                    error: error instanceof Error ? error.message : String(error)
                }
            );
            // Continue, leaving blank spot
        }
    }

    // Validate that at least one image was processed successfully (or we have a black tile)
    if (composites.length === 0) {
        throw new Error(
            `[GridGenerator] No images could be processed for grid generation. ` +
            `Attempted to process ${processUrls.length} image(s) but all failed. ` +
            `Please check that the image URLs are valid and accessible.`
        );
    }

    // Log warning if some images failed
    if (composites.length < (processUrls.length + reservedCells)) {
        const expectedCount = processUrls.length + reservedCells;
        const failedCount = expectedCount - composites.length;
        logger.warn(
            `[GridGenerator] ${failedCount} of ${expectedCount} tile(s) failed to process. ` +
            `Grid will be generated with ${composites.length} tile(s).`,
            {
                context: 'generateReferenceGrid',
                totalImages: processUrls.length,
                prependBlackTile,
                successfulTiles: composites.length,
                failedTiles: failedCount
            }
        );
    }

    // 2. Create base canvas and composite
    const grid = await sharp({
        create: {
            width: canvasWidth,
            height: canvasHeight,
            channels: 3,
            background: { r: 0, g: 0, b: 0 }
        }
    })
        .composite(composites)
        .jpeg({ quality: 90 })
        .toBuffer();

    return grid;
}
