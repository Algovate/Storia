#!/usr/bin/env node
/**
 * Test script to verify GPTProto video download with authentication
 * Usage: node scripts/test-gptproto-download.js <taskId>
 */

const fs = require('fs');
const path = require('path');

// Get task ID from command line
const taskId = process.argv[2] || 'video_697af33aa08481908a705b5d83aa23a6021a993315532737';
const apiKey = process.env.GPTPROTO_API_KEY;

if (!apiKey) {
    console.error('Error: GPTPROTO_API_KEY environment variable is required');
    process.exit(1);
}

const contentUrl = `https://gptproto.com/v1/videos/${taskId}/content`;

console.log(`Testing GPTProto video download:`);
console.log(`  Task ID: ${taskId}`);
console.log(`  URL: ${contentUrl}`);
console.log(`  API Key: ${apiKey.substring(0, 10)}...`);

async function testDownload() {
    try {
        console.log('\nFetching video...');
        const response = await fetch(contentUrl, {
            method: 'GET',
            headers: {
                'Authorization': apiKey
            }
        });

        console.log(`Response status: ${response.status} ${response.statusText}`);
        console.log(`Content-Type: ${response.headers.get('content-type')}`);
        console.log(`Content-Length: ${response.headers.get('content-length')}`);

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`Error response:`, errorText);
            process.exit(1);
        }

        const buffer = await response.arrayBuffer();
        const size = buffer.byteLength;
        console.log(`Downloaded ${size} bytes`);

        if (size === 0) {
            console.error('ERROR: Downloaded file is empty (0 bytes)!');
            process.exit(1);
        }

        // Save to test file
        const testFile = path.join(__dirname, '../public/test-download.mp4');
        fs.writeFileSync(testFile, Buffer.from(buffer));
        console.log(`Saved to: ${testFile}`);

        // Verify file
        const stats = fs.statSync(testFile);
        console.log(`File size on disk: ${stats.size} bytes`);
        console.log('\n✅ Download successful!');

    } catch (error) {
        console.error('Download failed:', error.message);
        if (error.cause) {
            console.error('Cause:', error.cause);
        }
        process.exit(1);
    }
}

testDownload();
