/**
 * Quick test script - creates a minimal test brief and tests expand-story
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function quickTest() {
    console.log("🔍 Quick test of expand-story...\n");

    try {
        // 1. Find any series with an outline
        console.log("1️⃣ Finding a test series with outline and briefs...");
        const series = await prisma.series.findFirst({
            include: {
                outline: {
                    include: {
                        episodeBriefs: true
                    }
                }
            }
        });

        if (!series) {
            console.error("❌ No series found. Creating test data first...");

            // Create series
            const newSeries = await prisma.series.create({
                data: {
                    name: "测试系列",
                    description: "用于测试AI展开剧本功能"
                }
            });

            // Create outline
            const outline = await prisma.seriesOutline.create({
                data: {
                    seriesId: newSeries.id,
                    logline: "测试故事",
                    rawOutline: "这是一个测试故事的大纲"
                }
            });

            // Create brief
            const brief = await prisma.episodeBrief.create({
                data: {
                    seriesId: newSeries.id,
                    outlineId: outline.id,
                    episodeNumber: 1,
                    title: "测试集数",
                    synopsis: "车生半夜醒来，发现一只醉狐与自己同床而眠。他没有惊扰狐狸，反而为它盖上衣服，搂着它继续睡觉。狐狸醒后化为书生，跪谢救命之恩，并承诺以身相报。车生婉拒，只要求书生教他识字。两人结为兄弟，开始了温馨的日常生活。"
                }
            });

            console.log(`✅ Created test series: ${newSeries.name} (ID: ${newSeries.id})`);
            console.log(`✅ Created test brief: ${brief.title} (#${brief.episodeNumber})\n`);

            // Test with newly created brief
            await testExpandAPI(newSeries.id, brief.id, brief);
            return;
        }

        const briefs = series.outline?.episodeBriefs || [];

        if (briefs.length === 0) {
            console.error("❌ No briefs found");
            return;
        }

        console.log(`✅ Found series: ${series.name}`);
        console.log(`✅ Found ${briefs.length} brief(s)\n`);

        const testBrief = briefs[0];
        await testExpandAPI(series.id, testBrief.id, testBrief);

    } catch (error) {
        console.error("\n❌ Error:");
        console.error(error);
    } finally {
        await prisma.$disconnect();
    }
}

async function testExpandAPI(seriesId: string, briefId: string, brief: any) {
    console.log(`2️⃣ Testing API with: ${brief.title || '未命名'} (#${brief.episodeNumber})`);
    console.log(`   Synopsis: ${brief.synopsis.substring(0, 80)}...\n`);

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
    const apiUrl = `${baseUrl}/api/series/${seriesId}/briefs/${briefId}/expand-story`;

    console.log(`3️⃣ Calling API: POST ${apiUrl}`);
    console.log("   Payload: { targetWordCount: 500, includeContext: true }\n");

    const startTime = Date.now();

    try {
        const response = await fetch(apiUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                targetWordCount: 500,
                includeContext: true
            })
        });

        const duration = Date.now() - startTime;
        console.log(`   ✅ Response received (${duration}ms)`);
        console.log(`   Status: ${response.status} ${response.statusText}\n`);

        const textResponse = await response.text();

        // Try to parse as JSON
        let data;
        try {
            data = JSON.parse(textResponse);
        } catch (e) {
            console.error("❌ Response is not JSON! First 1000 chars:");
            console.log(textResponse.substring(0, 1000));
            console.log("\nℹ️  This is likely an HTML error page - the API route crashed!");
            return;
        }

        console.log("4️⃣ Response body:");
        console.log(JSON.stringify(data, null, 2));

        if (data.success && data.data?.rawText) {
            console.log("\n5️⃣ Story preview (first 200 chars):");
            console.log(`   ${data.data.rawText.substring(0, 200)}...`);
            console.log(`\n✅ Test successful! The API is working correctly.`);
            console.log(`\nℹ️  If you clicked the button but didn't see a dialog:`);
            console.log(`   1. Check browser console for JavaScript errors`);
            console.log(`   2. Check browser network tab for failed requests`);
            console.log(`   3. Verify the StoryPreviewDialog component is rendering`);
        } else {
            console.log("\n❌ API returned success:false or no rawText");
            console.log("   This explains why the dialog didn't appear!");
        }

    } catch (error) {
        console.error("\n❌ Fetch error:");
        console.error(error);
        console.log("\nℹ️  Make sure the dev server is running on port 3000");
    }
}

quickTest();
