import fs from "fs";
import path from "path";
import prisma from "../src/lib/infra/db";

/**
 * Setup script for 酒友 (Wine Friend) series
 * 
 * This script creates a complete series setup based on the Liaozhai Zhiyi story,
 * including characters, locations, items, and episode structure.
 */

async function main() {
    console.log("🦊 Setting up 酒友 (Wine Friend) series...\n");

    // Step 0: Cleanup existing series
    console.log("Step 0: Cleaning up existing series...");
    const existingSeries = await prisma.series.findFirst({
        where: { name: "酒友" }
    });

    if (existingSeries) {
        await prisma.series.delete({
            where: { id: existingSeries.id }
        });
        console.log(`  🗑️ Deleted existing series: ${existingSeries.name} (ID: ${existingSeries.id})\n`);
    }

    // Step 1: Create Series
    console.log("Step 1: Creating series...");
    const series = await prisma.series.create({
        data: {
            name: "酒友",
            description: "改编自《聊斋志异》的经典故事。酒鬼车生夜遇醉狐，不仅不伤它，还和它同床共枕。狐狸醒后化为书生，感念不杀之恩，从此与车生成为酒友，帮助车生发财致富，结下深厚友谊。",
            representationType: "live_action",
            aspectRatio: "16:9",
            stylePreset: "Chinese period drama",
            styleDetail: "中国古装剧风格，温暖的色调，喜剧元素，注重人物情感表达",
            globalNegativePrompt: "modern elements, contemporary clothing, digital devices",
            colorPalette: JSON.stringify({
                name: "酒友色盘",
                colors: [
                    { name: "酒红", hex: "#8B2635", usage: "wine, accents" },
                    { name: "金黄", hex: "#D4AF37", usage: "wealth, buckwheat fields" },
                    { name: "自然棕", hex: "#8B7355", usage: "earth, wood, furniture" },
                    { name: "雅灰蓝", hex: "#5B6E7D", usage: "scholar robes, sky" },
                    { name: "紫罗兰", hex: "#6A4C93", usage: "fox scholar robes" }
                ]
            }),
            lightingStyle: "Warm natural lighting, golden hour for outdoor scenes, soft candlelight for interior scenes",
            textureStyle: "Traditional Chinese textures: silk, rough linen, aged wood, ceramic pottery",
            cinematicStyle: "cinematic",
            toneGuideline: "轻松幽默，温馨感人，展现人与灵之间超越种族的纯粹友谊",
            terminology: JSON.stringify({
                glossary: [
                    { term: "车生", meaning: "主角姓车，人称车生" },
                    { term: "狐狸书生", meaning: "狐狸的人形" },
                    { term: "酒友", meaning: "因酒结缘的朋友" }
                ],
                bannedWords: ["妖怪", "怪物"],
                preferredTerms: ["狐仙", "灵物", "书生"]
            }),
            targetDuration: 90,
            sandiaoMode: false,
            imageGenModel: "gemini",
            videoModel: "seedance-1-5-pro",
            ttsModel: "volcengine"
        }
    });
    console.log(`  ✅ Series created: ${series.name} (ID: ${series.id})\n`);

    // Step 2: Create Characters
    console.log("Step 2: Creating characters...");

    const chesheng = await prisma.seriesCharacter.create({
        data: {
            seriesId: series.id,
            name: "车生",
            description: "主角，嗜酒如命但心地善良的中年人",
            appearance: "中年男子，略显疲惫的面容，温和的眼神，友善的表情",
            clothing: "简朴的蓝灰色书生袍，略显陈旧但整洁",
            colors: JSON.stringify({
                primary: "#5B6E7D",
                secondary: "#8B7355",
                accent: "#D4AF37"
            }),
            personality: "善良、慷慨、嗜酒、不贪财、重情义",
            gender: "male",
            ageRange: "adult",
            profession: "车匠/平民",
            storyRole: "protagonist",
            background: "家境平平，以车匠为生，唯一的爱好就是饮酒，每晚必饮三大杯方能入睡"
        }
    });
    console.log(`  ✅ Created character: ${chesheng.name}`);

    const foxScholar = await prisma.seriesCharacter.create({
        data: {
            seriesId: series.id,
            name: "狐狸书生",
            description: "狐仙，可在狐形和书生形态间转换，聪慧幽默，知恩图报",
            appearance: "英俊的年轻书生，精致的五官，聪慧的眼神，优雅的气质",
            clothing: "华丽的紫色书生袍，银色点缀，飘逸的长袖",
            colors: JSON.stringify({
                primary: "#6A4C93",
                secondary: "#C0C0C0",
                accent: "#D4AF37"
            }),
            personality: "机智、幽默、忠诚、感恩、有预知能力",
            gender: "male",
            ageRange: "adult",
            profession: "狐仙",
            storyRole: "deuteragonist",
            background: "修炼多年的狐仙，同样嗜酒，因偷饮车生的酒醉倒被发现，感念车生不杀之恩和真诚相待，决心报答",
            forms: {
                create: [
                    {
                        name: "狐形",
                        description: "真实的狐狸形态",
                        appearance: "赤红色的狐狸，体型略大于猫，毛茸茸，睡觉时像狗一样蜷缩",
                        clothing: "",
                        colors: JSON.stringify({ primary: "#8B2635", secondary: "#D4AF37" }),
                        order: 0,
                        isDefault: false
                    },
                    {
                        name: "书生形态",
                        description: "人类书生的外貌",
                        appearance: "英俊的年轻书生，约二十余岁，精致的五官，聪慧的眼神，优雅的气质",
                        clothing: "华丽的紫色书生袍，银色点缀，飘逸的长袖",
                        colors: JSON.stringify({ primary: "#6A4C93", secondary: "#C0C0C0", accent: "#D4AF37" }),
                        order: 1,
                        isDefault: true
                    }
                ]
            }
        }
    });
    console.log(`  ✅ Created character: ${foxScholar.name}\n`);

    // Step 3: Create Locations
    console.log("Step 3: Creating locations...");

    const bedroom = await prisma.seriesLocation.create({
        data: {
            seriesId: series.id,
            name: "车生的卧室",
            description: "简陋但温馨的卧室，床头常备酒瓮",
            setting: "古代平民卧室，木床，床头有大酒瓮，简单的家具，昏暗的烛光",
            mood: "温馨、私密、夜晚氛围"
        }
    });
    console.log(`  ✅ Created location: ${bedroom.name}`);

    const market = await prisma.seriesLocation.create({
        data: {
            seriesId: series.id,
            name: "集市",
            description: "热闹的古代集市，车生做买卖的地方",
            setting: "熙熙攘攘的古代市集，各种摊位，人来人往，挂着灯笼",
            mood: "热闹、商业、生机勃勃"
        }
    });
    console.log(`  ✅ Created location: ${market.name}`);

    const farmland = await prisma.seriesLocation.create({
        data: {
            seriesId: series.id,
            name: "农田",
            description: "车生种植荞麦的广袤农田",
            setting: "广阔的农田，种满荞麦，金黄色的作物随风摇曳",
            mood: "开阔、希望、丰收的喜悦，适合金色时刻拍摄"
        }
    });
    console.log(`  ✅ Created location: ${farmland.name}\n`);

    // Step 4: Create Items
    console.log("Step 4: Creating items...");

    const wineJar = await prisma.seriesItem.create({
        data: {
            seriesId: series.id,
            name: "酒瓮",
            description: "车生床头的大酒瓮，故事的核心道具",
            category: "道具"
        }
    });
    console.log(`  ✅ Created item: ${wineJar.name}`);

    const silver = await prisma.seriesItem.create({
        data: {
            seriesId: series.id,
            name: "银子",
            description: "古代银钱，代表财富",
            category: "道具"
        }
    });
    console.log(`  ✅ Created item: ${silver.name}\n`);

    // Step 5: Create Series Outline with Episode Briefs
    console.log("Step 5: Creating series outline and episode briefs...");

    // Read the original story content
    const storyPath = path.join(process.cwd(), "scripts/fixtures/酒友/酒友.txt");
    const storyContent = fs.readFileSync(storyPath, "utf-8");

    const outline = await prisma.seriesOutline.create({
        data: {
            seriesId: series.id,
            logline: "酒鬼与狐仙因酒结缘，成为挚友，狐仙助其致富，人狐情深，生死相依。",
            genre: "喜剧 / 友情 / 发家致富",
            targetLength: 3,
            rawOutline: storyContent,
            parsedArcs: JSON.stringify([
                {
                    name: "相识篇",
                    episodes: [1],
                    description: "车生与狐狸的奇特相遇和友谊建立"
                },
                {
                    name: "致富篇",
                    episodes: [2],
                    description: "狐狸帮助车生致富的过程"
                },
                {
                    name: "情深篇",
                    episodes: [3],
                    description: "深厚友谊和最终离别"
                }
            ])
        }
    });
    console.log(`  ✅ Created series outline`);

    // Create Episode Briefs
    const episodeBrief1 = await prisma.episodeBrief.create({
        data: {
            seriesId: series.id,
            outlineId: outline.id,
            episodeNumber: 1,
            title: "醉狐相遇",
            synopsis: "车生半夜醒来，发现一只醉狐与自己同床而眠。他没有惊扰狐狸，反而为它盖上衣服，搂着它继续睡觉。狐狸醒后化为书生，跪拜感谢不杀之恩。两人因共同的酒癖一见如故，约定结为酒友，不再互相猜疑。",
            goal: "建立车生与狐狸书生的独特友谊，展现车生的善良与狐狸的知恩图报",
            hook: "酒鬼半夜发现床上睡着一只醉狐",
            cliffhanger: "狐狸承诺要为车生筹划酒资",
            focusCharacters: JSON.stringify(["车生", "狐狸书生"]),
            status: "approved"
        }
    });
    console.log(`  ✅ Created episode brief: ${episodeBrief1.title}`);

    const episodeBrief2 = await prisma.episodeBrief.create({
        data: {
            seriesId: series.id,
            outlineId: outline.id,
            episodeNumber: 2,
            title: "致富之路",
            synopsis: "狐狸开始报恩，先指引车生拾到银两，又告知院后地窖藏银。最重要的是，它预测到荞麦将成为奇货，建议车生大量收购。天大旱时，其他作物枯死，只有荞麦可以播种。车生卖荞麦种子获利十倍，从此富裕，买下二百亩良田。",
            goal: "展现狐狸的神通和对车生的真心相助，让车生从贫穷走向富裕",
            hook: "狐狸说要为车生筹划酒资",
            cliffhanger: "车生成为富人，与狐狸的关系越来越好",
            focusCharacters: JSON.stringify(["车生", "狐狸书生"]),
            status: "approved"
        }
    });
    console.log(`  ✅ Created episode brief: ${episodeBrief2.title}`);

    const episodeBrief3 = await prisma.episodeBrief.create({
        data: {
            seriesId: series.id,
            outlineId: outline.id,
            episodeNumber: 3,
            title: "挚友送别",
            synopsis: "车生与狐狸的关系从酒友升华为家人。狐狸称呼车生的妻子为嫂，把车生的孩子看作自己的儿子，成为通家之好。车生种田也都听从狐狸的建议，种什么就丰收什么。最后车生去世，狐狸完成送别后从此不再来访，人狐情深，感人至深。",
            goal: "展现人与狐之间超越种族的深厚友谊，温馨而感人的结局",
            hook: "狐狸与车生一家的亲密关系",
            cliffhanger: "车生离世，狐狸离去，留下永恒的友谊传说",
            focusCharacters: JSON.stringify(["车生", "狐狸书生"]),
            status: "approved"
        }
    });
    console.log(`  ✅ Created episode brief: ${episodeBrief3.title}\n`);

    // Summary
    console.log("=".repeat(60));
    console.log("✅ 酒友 series setup completed successfully!\n");
    console.log("Summary:");
    console.log(`  📺 Series: ${series.name} (ID: ${series.id})`);
    console.log(`  👥 Characters: 2 (车生, 狐狸书生)`);
    console.log(`  📍 Locations: 3 (卧室, 集市, 农田)`);
    console.log(`  🎯 Items: 2 (酒瓮, 银子)`);
    console.log(`  📖 Episodes: 3 (醉狐相遇, 致富之路, 挚友送别)`);
    console.log("=".repeat(60));
    console.log("\nYou can now:");
    console.log("  - View the series in the web application");
    console.log("  - Create episodes based on the episode briefs");
    console.log("  - Run 'npm run db:studio' to inspect the database");
}

main()
    .catch((error) => {
        console.error("❌ Error setting up series:", error);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
