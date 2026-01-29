# Aliyun OSS Upload for Image-to-Video Test

## Overview

The I2V (Image-to-Video) test script now supports uploading local images to Aliyun OSS and using public URLs instead of base64 encoding. This is useful for:

- **Reducing request payload size** - OSS URLs are much smaller than base64-encoded images
- **Avoiding upload failures** - Large base64 images can cause timeouts or request failures
- **Testing with public URLs** - Verify that the API works correctly with OSS URLs

## Prerequisites

You need to set the `DASHSCOPE_API_KEY` environment variable in your `.env` file:

```bash
DASHSCOPE_API_KEY=your-dashscope-api-key
```

This is the same API key used for Aliyun's DashScope services (including Qwen models).

## Usage

### Image-to-Video (I2V) Script

```bash
# Without OSS upload (uses base64 encoding)
node scripts/test-manual/test-wan2.6-i2v.js ./test-image.jpg

# With OSS upload (uploads to Aliyun OSS first)
node scripts/test-manual/test-wan2.6-i2v.js ./test-image.jpg --use-oss

# Using an existing HTTP/HTTPS URL
node scripts/test-manual/test-wan2.6-i2v.js https://example.com/image.jpg

# Using an existing OSS URL
node scripts/test-manual/test-wan2.6-i2v.js oss://bucket/path/to/image.jpg
```

> **Note**: The T2V (Text-to-Video) script doesn't need OSS upload functionality since it generates videos from text prompts without requiring image input.

## How It Works

1. **Upload Policy Request** - The script requests an upload policy from DashScope API
2. **OSS Upload** - The image is uploaded to Aliyun's temporary OSS storage
3. **OSS URL** - The returned `oss://` URL is used in the video generation request
4. **Validity** - The uploaded file is valid for **48 hours**

## Error Handling

If OSS upload fails for any reason, the script will automatically fall back to base64 encoding:

```
❌ OSS upload failed: <error message>
   Falling back to base64 encoding...
```

## Rate Limiting

⚠️ **Important**: The upload policy API has rate limiting. If you exceed the limit, you'll get a request failure. In this case, the script will fall back to base64 encoding.

## Implementation

The OSS upload functionality is implemented in:

- `scripts/test-manual/uploadToOss.js` - Core upload utility
- `scripts/test-manual/test-wan2.6-i2v.js` - I2V script with OSS support

For TypeScript projects, there's also a TypeScript version at:
- `src/lib/aliyun/uploadToOss.ts`
