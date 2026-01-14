import { NextRequest, NextResponse } from 'next/server';
import { generateReferenceGrid } from '@/lib/image/referenceGrid';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { imageUrls } = body;

        if (!Array.isArray(imageUrls) || imageUrls.length === 0) {
            return NextResponse.json(
                { error: 'Invalid imageUrls provided' },
                { status: 400 }
            );
        }

        const gridBuffer = await generateReferenceGrid(imageUrls);

        // Return as Blob/Image
        return new NextResponse(new Uint8Array(gridBuffer), {
            headers: {
                'Content-Type': 'image/jpeg',
                'Content-Length': gridBuffer.length.toString(),
                'Cache-Control': 'public, max-age=3600'
            }
        });

    } catch (error) {
        console.error('[API] Failed to generate grid:', error);
        return NextResponse.json(
            { error: 'Failed to generate grid' },
            { status: 500 }
        );
    }
}
