#!/usr/bin/env npx ts-node
/**
 * OpenAI Sora 2 API 测试脚本
 * 
 * 用法：
 *   npx ts-node scripts/test-sora2.ts
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

// 强制从 .env 文件读取，覆盖 shell 环境变量
const envPath = path.join(process.cwd(), '.env');
const envResult = dotenv.config({ path: envPath, override: true });

if (envResult.error) {
    console.error('❌ 无法读取 .env 文件:', envResult.error);
    process.exit(1);
}

const OPENAI_API_KEY = envResult.parsed?.OPENAI_API_KEY || process.env.OPENAI_API_KEY;
const BASE_URL = 'https://api.openai.com/v1/videos';

// 测试用的图片 URL (1280x720 分辨率)
const TEST_IMAGE_URL = 'https://images.unsplash.com/photo-1518791841217-8f162f1e1131?w=1280&h=720&fit=crop';

interface VideoStatusResponse {
    id: string;
    status: 'pending' | 'running' | 'completed' | 'failed';
    output?: {
        video_url?: string;
        duration?: number;
    };
    error?: {
        message: string;
        code?: string;
    };
}

async function testFormats(): Promise<void> {
    console.log('='.repeat(60));
    console.log('🧪 测试不同的 input_reference 格式');
    console.log('='.repeat(60));

    // 格式 1: 直接 URL 字符串
    console.log('\n📝 格式 1: input_reference 作为 URL 字符串');
    await testFormat({
        model: 'sora-2',
        prompt: 'A cute cat looking at camera, gentle movement',
        input_reference: TEST_IMAGE_URL,
        seconds: '4',
        size: '1280x720',
    });

    // 格式 2: 嵌套对象 with url
    console.log('\n📝 格式 2: input_reference 作为嵌套对象');
    await testFormat({
        model: 'sora-2',
        prompt: 'A cute cat looking at camera, gentle movement',
        input_reference: {
            type: 'image',
            image: { url: TEST_IMAGE_URL },
        },
        seconds: '4',
        size: '1280x720',
    });

    // 格式 3: 简单对象 with url
    console.log('\n📝 格式 3: input_reference 作为简单对象');
    await testFormat({
        model: 'sora-2',
        prompt: 'A cute cat looking at camera, gentle movement',
        input_reference: { url: TEST_IMAGE_URL },
        seconds: '4',
        size: '1280x720',
    });

    // 格式 4: 使用 image_url 参数
    console.log('\n📝 格式 4: 使用 image_url 参数');
    await testFormat({
        model: 'sora-2',
        prompt: 'A cute cat looking at camera, gentle movement',
        image_url: TEST_IMAGE_URL,
        seconds: '4',
        size: '1280x720',
    });

    // 格式 5: 使用 image 参数
    console.log('\n📝 格式 5: 使用 image 参数');
    await testFormat({
        model: 'sora-2',
        prompt: 'A cute cat looking at camera, gentle movement',
        image: TEST_IMAGE_URL,
        seconds: '4',
        size: '1280x720',
    });
}

async function testFormat(requestBody: Record<string, unknown>): Promise<void> {
    try {
        const response = await fetch(BASE_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${OPENAI_API_KEY}`,
            },
            body: JSON.stringify(requestBody),
        });

        const responseText = await response.text();

        if (response.ok) {
            const result = JSON.parse(responseText);
            console.log('   ✅ 成功! 任务 ID:', result.id);
        } else {
            try {
                const error = JSON.parse(responseText);
                console.log('   ❌ 失败:', response.status);
                console.log('      代码:', error.error?.code);
                console.log('      信息:', error.error?.message?.substring(0, 100));
            } catch {
                console.log('   ❌ 失败:', response.status, responseText.substring(0, 100));
            }
        }
    } catch (error) {
        console.error('   ❌ 网络错误:', error);
    }
}

async function testTextOnly(): Promise<string | null> {
    console.log('\n🎬 测试纯文本生成 (无图片输入)...');

    const requestBody = {
        model: 'sora-2',
        prompt: 'A cute orange cat sitting on a windowsill, looking outside at falling snow, cozy winter scene, soft natural lighting, cinematic',
        seconds: '4',
        size: '1280x720',
    };

    console.log('   请求参数:', {
        model: requestBody.model,
        seconds: requestBody.seconds,
        size: requestBody.size,
        promptLength: requestBody.prompt.length,
    });

    try {
        const response = await fetch(BASE_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${OPENAI_API_KEY}`,
            },
            body: JSON.stringify(requestBody),
        });

        const responseText = await response.text();

        if (!response.ok) {
            console.error('❌ 创建失败:', response.status);
            try {
                const error = JSON.parse(responseText);
                console.error('   错误代码:', error.error?.code);
                console.error('   错误信息:', error.error?.message);
            } catch {
                console.error('   原始响应:', responseText);
            }
            return null;
        }

        const result = JSON.parse(responseText);
        console.log('✅ 任务创建成功!');
        console.log(`   任务 ID: ${result.id}`);
        console.log(`   状态: ${result.status}`);

        return result.id;
    } catch (error) {
        console.error('❌ 请求错误:', error);
        return null;
    }
}

async function checkStatus(videoId: string): Promise<VideoStatusResponse | null> {
    try {
        const response = await fetch(`${BASE_URL}/${videoId}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${OPENAI_API_KEY}`,
            },
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ 状态查询失败:', response.status, errorText);
            return null;
        }

        return await response.json() as VideoStatusResponse;
    } catch (error) {
        console.error('❌ 请求错误:', error);
        return null;
    }
}

async function pollUntilComplete(videoId: string, maxAttempts = 60, intervalMs = 10000): Promise<VideoStatusResponse | null> {
    console.log(`\n⏳ 开始轮询任务状态 (最多 ${maxAttempts} 次，每 ${intervalMs / 1000} 秒一次)...`);

    for (let i = 0; i < maxAttempts; i++) {
        const status = await checkStatus(videoId);

        if (!status) {
            console.log('   轮询失败，等待重试...');
            await new Promise(resolve => setTimeout(resolve, intervalMs));
            continue;
        }

        const statusIcon = {
            pending: '⏳',
            running: '🔄',
            completed: '✅',
            failed: '❌',
        }[status.status] || '❓';

        console.log(`   [${i + 1}/${maxAttempts}] ${statusIcon} 状态: ${status.status}`);

        if (status.status === 'completed') {
            console.log('\n🎉 视频生成完成!');
            return status;
        }

        if (status.status === 'failed') {
            console.log('\n❌ 视频生成失败:', status.error?.message);
            return status;
        }

        await new Promise(resolve => setTimeout(resolve, intervalMs));
    }

    console.log('\n⚠️ 轮询超时');
    return null;
}

async function main() {
    console.log('='.repeat(60));
    console.log('🚀 Sora 2 API 测试');
    console.log('='.repeat(60));

    if (!OPENAI_API_KEY) {
        console.error('❌ 错误: 未设置 OPENAI_API_KEY 环境变量');
        process.exit(1);
    }

    console.log(`\n🔑 API Key: ${OPENAI_API_KEY.substring(0, 25)}...`);

    // 测试不同的 input_reference 格式
    await testFormats();

    // 测试纯文本生成
    console.log('\n' + '='.repeat(60));
    const videoId = await testTextOnly();

    if (videoId) {
        // 轮询等待完成
        const finalStatus = await pollUntilComplete(videoId);

        if (finalStatus?.status === 'completed' && finalStatus.output?.video_url) {
            console.log(`   视频 URL: ${finalStatus.output.video_url}`);
        }
    }

    console.log('\n' + '='.repeat(60));
    console.log('测试完成!');
    console.log('='.repeat(60));
}

main().catch(console.error);
