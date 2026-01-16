import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

// Setup environment and CWD
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Detect and configure system proxy settings
 */
function setupSystemProxy() {
    // Check if proxy is already set in environment
    if (process.env.HTTP_PROXY || process.env.HTTPS_PROXY ||
        process.env.http_proxy || process.env.https_proxy) {
        return; // Already configured
    }

    try {
        // Try to get system proxy settings (macOS)
        if (process.platform === 'darwin') {
            const proxyInfo = execSync('scutil --proxy', { encoding: 'utf-8' });
            const httpEnabled = proxyInfo.match(/HTTPEnable\s*:\s*1/);
            const httpsEnabled = proxyInfo.match(/HTTPSEnable\s*:\s*1/);

            if (httpEnabled || httpsEnabled) {
                const httpProxy = proxyInfo.match(/HTTPProxy\s*:\s*([^\n]+)/);
                const httpPort = proxyInfo.match(/HTTPPort\s*:\s*(\d+)/);
                const httpsProxy = proxyInfo.match(/HTTPSProxy\s*:\s*([^\n]+)/);
                const httpsPort = proxyInfo.match(/HTTPSPort\s*:\s*(\d+)/);

                if (httpProxy && httpPort) {
                    const proxyUrl = `http://${httpProxy[1].trim()}:${httpPort[1].trim()}`;
                    process.env.HTTP_PROXY = proxyUrl;
                    process.env.http_proxy = proxyUrl;
                    console.log(`Using system HTTP proxy: ${proxyUrl}`);
                }

                if (httpsProxy && httpsPort) {
                    const proxyUrl = `http://${httpsProxy[1].trim()}:${httpsPort[1].trim()}`;
                    process.env.HTTPS_PROXY = proxyUrl;
                    process.env.https_proxy = proxyUrl;
                    console.log(`Using system HTTPS proxy: ${proxyUrl}`);
                } else if (httpProxy && httpPort) {
                    // Use HTTP proxy for HTTPS if no HTTPS proxy is set
                    const proxyUrl = `http://${httpProxy[1].trim()}:${httpPort[1].trim()}`;
                    process.env.HTTPS_PROXY = proxyUrl;
                    process.env.https_proxy = proxyUrl;
                }
            }
        } else if (process.platform === 'win32') {
            // Windows: Check registry or environment variables
            // For now, rely on environment variables which are usually set by system
        }
        // Linux: Usually uses environment variables which are already checked above
    } catch (error) {
        // Silently fail if proxy detection fails
        // This is expected if proxy is not configured or command is not available
    }
}

// 1. Move to project root if running from scripts/
if (__dirname.endsWith('scripts')) {
    const rootDir = path.join(__dirname, '..');
    process.chdir(rootDir);
    console.log(`Changed CWD to project root: ${rootDir}`);
}

// 2. Load .env manually
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
    const envConfig = fs.readFileSync(envPath, 'utf-8');
    envConfig.split('\n').forEach(line => {
        const match = line.match(/^([^=]+)=(.*)$/);
        if (match) {
            const key = match[1].trim();
            const value = match[2].trim().replace(/^['"](.*)['"]$/, '$1'); // Remove quotes if present
            if (key && !key.startsWith('#') && !process.env[key]) {
                process.env[key] = value;
            }
        }
    });
    console.log('.env loaded');
}

// 3. Setup system proxy
setupSystemProxy();

// 4. Bootstrap global-agent for proxy support (must be done before any imports that make HTTP requests)
// global-agent uses GLOBAL_AGENT_HTTP_PROXY and GLOBAL_AGENT_HTTPS_PROXY environment variables
const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy ||
                 process.env.HTTP_PROXY || process.env.http_proxy;
if (proxyUrl) {
    try {
        // Set global-agent environment variables
        process.env.GLOBAL_AGENT_HTTP_PROXY = proxyUrl;
        process.env.GLOBAL_AGENT_HTTPS_PROXY = proxyUrl;

        // Bootstrap global-agent (must be done before any HTTP requests)
        const { bootstrap } = require('global-agent');
        bootstrap();
        console.log('Global proxy agent initialized');
    } catch (e) {
        // global-agent not available, continue without it
        console.warn('Failed to initialize global-agent:', e);
    }
}

// Use dynamic import to ensure CWD is set before loading config-dependent modules
async function main() {
    // Dynamic imports after CWD is set
    const { default: prisma } = await import('../src/lib/db');
    const { generateShotTimelinePlan } = await import('../src/lib/ai/shotTimelinePlanner');
    const { formatShotTimeline } = await import('../src/lib/video/shotTimelineFormatter');
    const { generateTimelineGridDirectly } = await import('../src/lib/image/keyframeGrid');
    const { prepareVideoGenerationContext } = await import('../src/lib/video/contextBuilder');
    const { getVideoAdapter } = await import('../src/lib/videoAdapters');
    type TaskStatus = import('../src/lib/videoAdapters').TaskStatus;
    const { unifiedAI } = await import('../src/lib/ai/unifiedClient');
    const { parseAIResponse } = await import('../src/lib/ai/aiResponseParser');
    const { getEffectiveModel } = await import('../src/lib/config/server');
    const { saveImageToFile, loadPublicImageAsBase64 } = await import('../src/lib/image/operations');
    const { generatePanelImage } = await import('../src/lib/ai/imageGenerator');
    const { getStyleContext } = await import('../src/lib/style/composer');
    console.log("Panel Content Generation Pipeline\n");

    /**
     * Generate Shot Timeline with custom model support
     */
    async function generateShotTimelineWithModel(
        input: any,
        customModel?: string
    ): Promise<any> {
        const modelName = customModel || getEffectiveModel("shot_timeline_analysis", "text");

        // Build prompt (reuse the logic from shotTimelinePlanner)
        const prompt = buildShotTimelinePrompt(input);

        if (input.dryRun) {
            return {
                prompt,
                model: modelName,
                config: {
                    temperature: 0.85,
                    responseMimeType: "application/json",
                },
                inputs: input,
            };
        }

        const response = await unifiedAI.models.generateContent({
            model: modelName,
            contents: [{ parts: [{ text: prompt }] }],
            config: {
                temperature: 0.85,
                responseMimeType: "application/json",
            }
        });

        const text = response.text || "";
        const parsed = parseAIResponse<any>(
            text,
            { phaseCount: 0, phases: [] },
            (val): val is any => {
                return (
                    typeof val === "object" &&
                    val !== null &&
                    typeof (val as any).phaseCount === "number" &&
                    Array.isArray((val as any).phases)
                );
            }
        );

        // Validate and normalize phases
        if (parsed.phases.length > 9) {
            console.warn(`[ShotTimeline] Phase count ${parsed.phases.length} exceeds maximum 9, truncating`);
            parsed.phases = parsed.phases.slice(0, 9);
            parsed.phaseCount = parsed.phases.length;
        }

        // Ensure phases are sorted by startTime
        parsed.phases.sort((a: any, b: any) => a.startTime - b.startTime);

        // Normalize phases
        const totalPhases = parsed.phases.length;
        parsed.phases = parsed.phases.map((phase: any, index: number) => {
            const phaseNumber = index + 1;
            const startTime = typeof phase.startTime === "number" ? phase.startTime : (index * input.duration) / totalPhases;
            const endTime = typeof phase.endTime === "number"
                ? phase.endTime
                : (index + 1) * input.duration / totalPhases;

            return {
                startTime: Number(startTime.toFixed(2)),
                endTime: Number(Math.min(endTime, input.duration).toFixed(2)),
                label: phase.label || `C${String(phaseNumber).padStart(2, '0')}`,
                sceneDescription: phase.sceneDescription || phase.description || "",
                action: phase.action || "",
                dialogue: phase.dialogue || null,
                narration: phase.narration || null,
                description: phase.description || `${phase.sceneDescription || ""} ${phase.action || ""}`.trim(),
                cameraInfo: phase.cameraInfo || "35mm, 固定镜头",
                purpose: phase.purpose || (index === 0 ? "确立场景和基调" : index === totalPhases - 1 ? "完成动作序列" : "展示关键过渡时刻"),
            };
        });

        return parsed;
    }

    /**
     * Build shot timeline prompt (simplified version)
     */
    function buildShotTimelinePrompt(input: any): string {
        const {
            action,
            sceneDescription,
            emotion,
            mood,
            cameraMotion,
            cameraType,
            focalLength,
            dialogue,
            narration,
            duration,
            visualEnrichment,
            previousPanelContext,
        } = input;

        let prompt = `你是一位专业的AI视频镜头时间轴规划专家，拥有10年的动态漫画制作经验。现在你需要为一个分镜生成Shot Timeline（镜头时间轴），总时长是${duration}秒，用于控制单个Sora视频clip内部的完整视觉演变（包括动作、镜头运动、光线、特效等）。为了获得更细致、专业的视觉叙事，请优先使用较多的 Phase，将关键动作、情绪变化和镜头运动拆分得更精细。

## 分镜信息
- 动作描述：${action}
- 场景描述：${sceneDescription || '未指定'}
- 情绪/气氛：${emotion || '未指定'} / ${mood || '未指定'}
- 镜头运动：${cameraMotion || '未指定'}
- 景别：${cameraType || '未指定'}
- 焦距：${focalLength || '未指定'}
- 对白：${dialogue || '无'}
- 旁白：${narration || '无'}
- 视觉增强信息：${visualEnrichment ? JSON.stringify(visualEnrichment) : '无'}`;

        if (previousPanelContext) {
            prompt += `\n## 上一个分镜信息（用于连贯性分析）
- 结束动作：${previousPanelContext.action || '未指定'}
- 结束情绪：${previousPanelContext.emotion || '未指定'}
- 镜头运动：${previousPanelContext.cameraMotion || '未指定'}
- 转场类型：${previousPanelContext.transitionType || 'cut'}`;
        }

        const hasDialogue = !!dialogue && dialogue !== "无";
        const hasNarration = !!narration && narration !== "无";
        const hasEmotion = !!emotion && emotion !== "未指定";

        let suggestedMin = 1;
        let suggestedMax = Math.min(9, Math.max(3, Math.round(duration / 2)));

        if (duration >= 6) {
            suggestedMin = Math.max(suggestedMin, 5);
            suggestedMax = Math.max(suggestedMax, 7);
        }
        if (hasDialogue || hasNarration) {
            suggestedMin = Math.max(suggestedMin, 5);
        }
        if (hasEmotion) {
            suggestedMin = Math.max(suggestedMin, 6);
        }

        suggestedMin = Math.min(Math.max(suggestedMin, 1), 9);
        suggestedMax = Math.min(Math.max(suggestedMax, suggestedMin), 9);

        const phaseSuggestion = `额外要求：基于当前分镜特征，推荐使用大约 ${suggestedMin}-${suggestedMax} 个 Phase，以捕捉动作细节、情绪微妙变化和镜头运动节奏。请在该范围内选择尽量丰富但不过度冗余的 Phase 数量，避免只用 1-2 个粗糙的大段。`;

        prompt += `
## 任务要求
分析上述分镜信息，生成Shot Timeline规划。这个Timeline将用于Sora视频生成prompt中，帮助AI理解镜头在时间轴上的完整视觉演变（包括动作、镜头运动、光线、特效等）。${phaseSuggestion}

要求：
1. 识别动作的关键转折点（如"开始推门"、"门半开"、"门完全打开"），将这些转折点作为Phase的边界
2. 根据动作复杂度决定Phase数量（最多9个Phase，优先使用较多的Phase以获得更细致的表现）：
   - 简单动作：1-2个Phase
   - 中等动作：3-6个Phase
   - 复杂动作：5-7个Phase
   - 极复杂动作：7-9个Phase（不超过9个）
3. 每个Phase的时间长度可以是0.5秒、1秒、2秒等任意值，取决于动作节奏：
   - 快速动作：0.5-1秒每个Phase
   - 正常动作：1-3秒每个Phase
   - 缓慢动作：3-5秒每个Phase
4. **时间格式**（参考文档示例）：
   - 可以使用整数秒格式：\`0-7秒\`、\`7-15秒\`
   - 或精确小数格式：\`0.00–2.40\`、\`2.40–4.00\`
   - 每个Phase包含：起始时间、结束时间、景别、动作、镜头运动等信息
5. **每个Phase需要包含**（完整视觉和叙事元素）：
   - 起始时间点和结束时间点
   - **画面描述**（Scene Description）：该Phase的详细视觉画面描述（包含动作、角色状态、环境等）
   - **详细动作描述**（Action）：该时间段内的具体动作和表演
   - **对白**（Dialogue）：该时间段内的角色对白（如果有，格式：'角色名：台词'）
   - **旁白**（Narration）：该时间段内的旁白文本（如果有）
   - 镜头技术参数（Camera：焦距、运动方式，可从cameraMotion/cameraType推断）
   - 光线和氛围（Lighting：时间、色调、关键光源等）
   - 特效描述（VFX：如有需要，描述视觉特效）
   - Phase的目的说明（Purpose）
6. **每个Phase代表一个完整的时间段**，从起始时间点到结束时间点`;

        if (previousPanelContext) {
            prompt += `
7. 考虑与上一个分镜的连贯性：
   - 动作是否连续
   - 情绪/氛围的过渡需求
   - 镜头运动的连贯性
   - 转场类型的影响`;
        }

        prompt += `
## 输出格式
返回JSON格式，不包含任何额外解释文本，只返回JSON内容：
{
  "phaseCount": 数字,
  "phases": [
    {
      "startTime": 绝对秒数（支持小数，如0.00）,
      "endTime": 绝对秒数（支持小数，如2.40）,
      "label": "Phase标题（必须中文，格式：C0N - 描述性名称，例如 'C01 - 角色登场'、'C02 - 推门'，N从1开始编号，保持两位数字）",
      "sceneDescription": "该Phase的画面描述（包含场景、角色状态、环境等视觉元素，必须中文）",
      "action": "该Phase的详细动作描述（该时间段内的具体动作和表演，必须中文）",
      "dialogue": "该Phase的对白（如果有，格式：'角色名：台词'，如'小舞：荣荣，我们可以一起玩吗？'）",
      "narration": "该Phase的旁白（如果有，如'阳光明媚的午后，两个女孩在草地上相遇'）",
      "description": "该Phase的综合视觉描述（包含动作、镜头运动、焦点、光线、氛围等，参考专业分镜脚本格式，可由sceneDescription和action组合生成，必须中文）",
      "cameraInfo": "镜头技术参数（尽量中文描述，保留必要技术术语，如'35mm, 缓慢推镜头'或'50mm, 固定镜头'，可从cameraMotion/cameraType推断）",
      "purpose": "该Phase的目的说明（必须中文，如'确立场景氛围'或'展示角色情绪'）"
    }
  ],
  "reasoning": "简要说明为什么这样规划timeline（1-2句话，必须中文）"
}`;

        return prompt;
    }

    // Parse command line arguments
    const episodeId = process.argv[2];
    const panelIndexArg = process.argv[3];
    const stepArg = process.argv.find(arg => arg.startsWith('--step='))?.split('=')[1];
    const model0Arg = process.argv.find(arg => arg.startsWith('--model0='))?.split('=')[1];
    const model1Arg = process.argv.find(arg => arg.startsWith('--model1='))?.split('=')[1];
    const model2Arg = process.argv.find(arg => arg.startsWith('--model2='))?.split('=')[1];
    const model3Arg = process.argv.find(arg => arg.startsWith('--model3='))?.split('=')[1];
    const dryRun = process.argv.includes('--dry-run') || process.argv.includes('true');
    const forceRegenerate = process.argv.includes('--force') || process.argv.includes('--regenerate');

    if (!episodeId || !panelIndexArg) {
        console.error("ERROR: Please provide episode ID and panel index (order)");
        console.error("Usage: tsx scripts/generate-panel-pipeline.ts <episodeId> <panelIndex> [--step=0|1|2|3|all] [--model0=<model>] [--model1=<model>] [--model2=<model>] [--model3=<model>] [--dry-run] [--force]");
        console.error("  --step=0: Generate panel image only");
        console.error("  --step=1: Generate shot timeline only");
        console.error("  --step=2: Generate grid image (requires step 1)");
        console.error("  --step=3: Generate video clip (requires step 1 and 2)");
        console.error("  --step=all: Execute all steps (default, excludes step 0)");
        console.error("  --model0=<model>: Specify model for step 0 (panel image)");
        console.error("  --model1=<model>: Specify model for step 1 (shot timeline)");
        console.error("  --model2=<model>: Specify model for step 2 (grid image)");
        console.error("  --model3=<model>: Specify model for step 3 (video clip)");
        console.error("  --force: Force regenerate prerequisite steps even if they exist in database");
        console.error("  --dry-run: Preview requests without actually generating (no API calls)");
        console.error("Example: tsx scripts/generate-panel-pipeline.ts clxxx123 1 --step=0 --model0=doubao");
        console.error("Example: tsx scripts/generate-panel-pipeline.ts clxxx123 1 --step=1 --model1=gemini-3-pro");
        console.error("Example: tsx scripts/generate-panel-pipeline.ts clxxx123 1 --step=2 --force  # Regenerate step 1 before step 2");
        process.exit(1);
    }

    // Determine which steps to execute
    const step = stepArg === 'all' || !stepArg ? 'all' : stepArg;
    let executeStep0 = step === '0' || step === 'image';
    let executeStep1 = step === 'all' || step === '1';
    let executeStep2 = step === 'all' || step === '2';
    let executeStep3 = step === 'all' || step === '3';
    
    // If --force is set, automatically include prerequisite steps
    if (forceRegenerate) {
        if (executeStep2 && !executeStep1) {
            console.log("⚠️  --force is set: Will regenerate step 1 before step 2");
            executeStep1 = true;
        }
        if (executeStep3 && !executeStep1) {
            console.log("⚠️  --force is set: Will regenerate step 1 before step 3");
            executeStep1 = true;
        }
        if (executeStep3 && !executeStep2) {
            console.log("⚠️  --force is set: Will regenerate step 2 before step 3");
            executeStep2 = true;
        }
    }

    const panelIndex = parseInt(panelIndexArg, 10);
    if (Number.isNaN(panelIndex) || panelIndex < 0) {
        console.error(`ERROR: Invalid panel index: ${panelIndexArg}`);
        console.error("Panel index must be a non-negative integer (0, 1, 2, ...)");
        process.exit(1);
    }

    console.log(`Episode: ${episodeId}, Panel Index: ${panelIndex}`);
    
    // Show which steps will actually be executed (after --force auto-inclusion)
    const actualSteps: string[] = [];
    if (executeStep0) actualSteps.push('0');
    if (executeStep1) actualSteps.push('1');
    if (executeStep2) actualSteps.push('2');
    if (executeStep3) actualSteps.push('3');
    console.log(`Steps to execute: ${actualSteps.join(', ')}`);
    if (forceRegenerate && actualSteps.length > 1) {
        console.log(`  (--force: prerequisite steps will be regenerated)`);
    }
    
    if (model0Arg) console.log(`Step 0 model: ${model0Arg}`);
    if (model1Arg) console.log(`Step 1 model: ${model1Arg}`);
    if (model2Arg) console.log(`Step 2 model: ${model2Arg}`);
    if (model3Arg) console.log(`Step 3 model: ${model3Arg}`);
    console.log(`Dry Run: ${dryRun}`);
    if (forceRegenerate) console.log(`Force Regenerate: enabled`);
    console.log();

    // Prepare output directory (in project root, outside scripts/ to avoid version control issues)
    const outputDir = path.resolve(process.cwd(), 'output', 'pipeline');
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    // Generate a better filename with key information
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, ''); // YYYYMMDD
    const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, ''); // HHMMSS

    // Shorten episode ID (use first 8 chars)
    const episodeShort = episodeId.length > 8 ? episodeId.slice(0, 8) : episodeId;

    // Build filename components
    const filenameParts: string[] = [];
    filenameParts.push('pipeline');
    filenameParts.push(episodeShort);
    filenameParts.push(`p${panelIndex}`);

        // Add step info if not all steps
        if (step !== 'all') {
            const stepNum = step === 'image' ? '0' : step;
            filenameParts.push(`s${stepNum}`);
        }

    // Add model info if specified (shortened, only first model for brevity)
    // Format: m1-gemini3, m2-doubao, etc.
    if (model1Arg) {
        const model1Short = model1Arg
            .replace(/^models\//, '')
            .replace(/-preview$/, '')
            .replace(/-flash$/, '')
            .replace(/-pro$/, '')
            .slice(0, 10);
        filenameParts.push(`m1-${model1Short}`);
    }
    if (model2Arg && executeStep2) {
        const model2Short = model2Arg
            .replace(/^models\//, '')
            .replace(/-preview$/, '')
            .replace(/-flash$/, '')
            .replace(/-pro$/, '')
            .slice(0, 10);
        filenameParts.push(`m2-${model2Short}`);
    }
    if (model3Arg && executeStep3) {
        const model3Short = model3Arg
            .replace(/^models\//, '')
            .replace(/-preview$/, '')
            .replace(/-flash$/, '')
            .replace(/-pro$/, '')
            .slice(0, 10);
        filenameParts.push(`m3-${model3Short}`);
    }

    // Add timestamp (date and time)
    filenameParts.push(`${dateStr}-${timeStr}`);

    const filename = filenameParts.join('_') + '.json';
    const outputFile = path.join(outputDir, filename);

    // Initialize output structure
    const output: any = {
        episodeId,
        panelIndex,
        timestamp: new Date().toISOString(),
        steps: {
            step0: null,
            step1: null,
            step2: null,
            step3: null,
        },
    };

    try {
        console.log("Loading panel and episode data...");

        // Get panel with relations by episodeId and order
        const panel = await prisma.panel.findFirst({
            where: {
                episodeId,
                order: panelIndex
            },
            include: {
                scene: {
                    include: {
                        episodeLocation: true,
                        items: true,
                    }
                },
                items: true,
            }
        });

        if (!panel) {
            console.error(`ERROR: Panel not found (Index: ${panelIndex}, Episode: ${episodeId})`);
            process.exit(1);
        }

        // Get episode with characters
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                characters: {
                    include: {
                        referenceImages: true,
                        seriesCharacter: true,
                    }
                },
                series: true,
            }
        });

        if (!episode) {
            console.error(`ERROR: Episode not found (ID: ${episodeId})`);
            process.exit(1);
        }

        // Get previous panel for continuity
        const previousPanel = await prisma.panel.findFirst({
            where: {
                episodeId,
                order: { lt: panel.order }
            },
            orderBy: { order: 'desc' }
        });

        // Save basic info
        output.panelId = panel.id;
        output.episode = {
            id: episode.id,
            name: episode.name,
            seriesName: episode.series?.name || null,
        };
        output.panel = {
            id: panel.id,
            order: panel.order,
            action: panel.action,
            emotion: panel.emotion,
            cameraMotion: panel.cameraMotion,
            cameraType: panel.cameraType,
            focalLength: panel.focalLength,
            dialogue: panel.dialogue,
            sceneDescription: panel.scene?.episodeLocation?.setting || null,
            imageUrl: panel.imageUrl,
        };
        output.previousPanel = previousPanel ? {
            id: previousPanel.id,
            order: previousPanel.order,
            action: previousPanel.action,
            emotion: previousPanel.emotion,
            cameraMotion: previousPanel.cameraMotion,
            transitionType: previousPanel.transitionType,
        } : null;

        console.log("✓ Data loaded\n");

        // ========================================================================
        // STEP 0: Generate Panel Image
        // ========================================================================
        if (executeStep0) {
            console.log("=== STEP 0: Generating Panel Image ===");
            const step0StartTime = Date.now();
            const step0Output: any = {
                step: 0,
                name: "panel_image",
                startTime: new Date().toISOString(),
            };

            try {
                // Prepare style context
                const styleContext = getStyleContext({
                    ...episode,
                    series: episode.series,
                });

                // Prepare character reference image
                const mainCharacter = episode.characters.find(c => c.isMain) || episode.characters[0];
                let characterReferenceImage: string | undefined;
                if (mainCharacter?.referenceImages && mainCharacter.referenceImages.length > 0) {
                    const refImg = mainCharacter.referenceImages.find(img => img.isConfirmed && img.imageType === 'portrait')
                        || mainCharacter.referenceImages.find(img => img.isConfirmed)
                        || mainCharacter.referenceImages[0];
                    if (refImg?.imageUrl) {
                        characterReferenceImage = await loadPublicImageAsBase64(refImg.imageUrl);
                    }
                }

                // Prepare scene reference image
                let sceneReferenceImage: string | undefined;
                if (panel.scene?.episodeLocation?.imageUrl) {
                    sceneReferenceImage = await loadPublicImageAsBase64(panel.scene.episodeLocation.imageUrl);
                }

                // Prepare previous panel image for continuity
                let previousPanelImage: string | undefined;
                if (previousPanel?.imageUrl) {
                    previousPanelImage = await loadPublicImageAsBase64(previousPanel.imageUrl);
                }

                // Prepare character description
                const characterDescription = mainCharacter?.appearance || "";

                // Prepare item contexts
                const itemContexts: Array<{ name: string; description: string; referenceImage?: string }> = [];
                if (panel.items && panel.items.length > 0) {
                    for (const item of panel.items) {
                        let itemRefImage: string | undefined;
                        if (item.imageUrl) {
                            itemRefImage = await loadPublicImageAsBase64(item.imageUrl);
                        }
                        itemContexts.push({
                            name: item.name,
                            description: item.description || "",
                            referenceImage: itemRefImage
                        });
                    }
                }

                // Prepare scene context
                const sceneContext = panel.scene ? {
                    description: panel.scene.description,
                    mood: panel.scene.mood,
                    location: (panel.scene.episodeLocation?.setting || panel.scene.episodeLocation?.name) || panel.scene.setting
                } : null;

                step0Output.input = {
                    panelId: panel.id,
                    action: panel.action,
                    emotion: panel.emotion,
                    cameraType: panel.cameraType,
                    cameraAngle: panel.cameraAngle,
                    dialogue: panel.dialogue,
                    narration: panel.narration,
                    hasCharacterReference: !!characterReferenceImage,
                    hasSceneReference: !!sceneReferenceImage,
                    hasPreviousPanel: !!previousPanelImage,
                    itemCount: itemContexts.length,
                    aspectRatio: episode.aspectRatio || "16:9",
                    model: model0Arg || 'default',
                };

                if (!dryRun) {
                    console.log("Generating panel image...");
                    const generationStartTime = Date.now();

                    const imageResult = await generatePanelImage(
                        panel.action || "",
                        panel.emotion || null,
                        panel.cameraType || null,
                        panel.cameraAngle || null,
                        panel.dialogue || null,
                        characterDescription,
                        characterReferenceImage,
                        sceneReferenceImage,
                        previousPanelImage,
                        null, // actionSemantic
                        styleContext,
                        undefined, // retryAttempt
                        !!previousPanelImage, // usePreviousPanel
                        episode.aspectRatio || "16:9",
                        panel.narration || null,
                        episode.globalNegativePrompt || episode.series?.globalNegativePrompt || null,
                        null, // promptConstraints
                        null, // characterConstraints
                        null, // charactersOnScreen
                        null, // allCharacterRefs
                        null, // highFidelityOptions
                        model0Arg, // imageGenModel
                        undefined, // sanitizationConfig (use defaults)
                        episodeId,
                        sceneContext,
                        itemContexts.length > 0 ? itemContexts : null,
                        {
                            timeOfDay: panel.timeOfDay || null,
                            focalLength: panel.focalLength || null,
                            depthOfField: panel.depthOfField || null,
                        }
                    );

                    step0Output.generation = {
                        elapsedTimeMs: Date.now() - generationStartTime,
                        success: !!imageResult.imageData,
                        hasImageData: !!imageResult.imageData,
                    };

                    if (imageResult.imageData) {
                        // Save image to file and database
                        try {
                            const filename = `panel_${panel.id}_${Date.now()}.png`;
                            const imageUrl = await saveImageToFile(imageResult.imageData, filename);

                            await prisma.panel.update({
                                where: { id: panel.id },
                                data: {
                                    imageUrl: imageUrl,
                                }
                            });

                            step0Output.output = {
                                success: true,
                                imageUrl: imageUrl,
                                prompt: imageResult.prompt,
                                model: model0Arg || 'default',
                            };

                            console.log(`✓ Panel image saved to database: ${imageUrl}`);
                        } catch (error) {
                            step0Output.output = {
                                success: false,
                                error: error instanceof Error ? error.message : String(error),
                            };
                            console.warn(`⚠️  Failed to save panel image to database:`, error instanceof Error ? error.message : String(error));
                        }
                    } else {
                        step0Output.output = {
                            success: false,
                            error: "Image generation returned no image data",
                        };
                    }
                } else {
                    step0Output.output = { dryRun: true };
                }

                step0Output.endTime = new Date().toISOString();
                step0Output.elapsedTimeMs = Date.now() - step0StartTime;
                step0Output.success = !!step0Output.output?.success;
                output.steps.step0 = step0Output;

                console.log(`✓ Step 0 completed in ${step0Output.elapsedTimeMs}ms`);
                if (step0Output.output?.imageUrl) {
                    console.log(`  Image URL: ${step0Output.output.imageUrl}`);
                }
                console.log();
            } catch (error) {
                step0Output.endTime = new Date().toISOString();
                step0Output.elapsedTimeMs = Date.now() - step0StartTime;
                step0Output.success = false;
                step0Output.error = {
                    message: error instanceof Error ? error.message : String(error),
                    stack: error instanceof Error ? error.stack : undefined,
                    status: (error as any)?.status,
                };
                output.steps.step0 = step0Output;

                console.error(`❌ Step 0 failed after ${step0Output.elapsedTimeMs}ms`);
                throw error;
            }
        }

        // ========================================================================
        // STEP 1: Generate Shot Timeline
        // ========================================================================
        let plan: any = null;
        let formattedTimeline: string | null = null;

        if (executeStep1) {
            console.log("=== STEP 1: Generating Shot Timeline ===");
            const step1StartTime = Date.now();
            const step1Output: any = {
                step: 1,
                name: "shot_timeline",
                startTime: new Date().toISOString(),
            };

            try {
                // Prepare input for Shot Timeline generation
                const duration = panel.targetVideoDuration ?? panel.videoDuration ?? 4;
                const input = {
                    action: panel.action || "",
                    sceneDescription: panel.scene?.episodeLocation?.setting || null,
                    emotion: panel.emotion || null,
                    mood: null,
                    cameraMotion: panel.cameraMotion || null,
                    cameraType: panel.cameraType || null,
                    focalLength: panel.focalLength || null,
                    dialogue: panel.dialogue || null,
                    narration: null,
                    duration,
                    visualEnrichment: null,
                    previousPanelContext: previousPanel ? {
                        action: previousPanel.action || undefined,
                        emotion: previousPanel.emotion || undefined,
                        cameraMotion: previousPanel.cameraMotion || undefined,
                        transitionType: previousPanel.transitionType || undefined,
                    } : null,
                    dryRun,
                };

                step1Output.input = {
                    ...input,
                    model: model1Arg || 'default',
                };

                // Get request info (via dryRun)
                if (!dryRun) {
                    console.log("Preparing request...");
                    const dryRunInput = { ...input, dryRun: true };
                    const dryRunResult = await generateShotTimelineWithModel(dryRunInput, model1Arg);

                    step1Output.request = {
                        model: dryRunResult.model,
                        config: dryRunResult.config,
                        prompt: dryRunResult.prompt,
                        fullRequest: {
                            model: dryRunResult.model,
                            contents: [{ parts: [{ text: dryRunResult.prompt }] }],
                            config: dryRunResult.config,
                        }
                    };

                    console.log(`Generating with model: ${step1Output.request.model}...`);
                    const generationStartTime = Date.now();

                    plan = await generateShotTimelineWithModel(input, model1Arg);
                    formattedTimeline = formatShotTimeline(plan.phases);

                    step1Output.generation = {
                        elapsedTimeMs: Date.now() - generationStartTime,
                        success: true,
                    };
                    step1Output.output = {
                        plan,
                        formattedTimeline,
                        phaseCount: plan.phaseCount,
                    };
                } else {
                    const dryRunInput = { ...input, dryRun: true };
                    const dryRunResult = await generateShotTimelineWithModel(dryRunInput, model1Arg);
                    step1Output.request = {
                        model: dryRunResult.model,
                        config: dryRunResult.config,
                        prompt: dryRunResult.prompt,
                    };
                    step1Output.output = { dryRun: true };
                }

                step1Output.endTime = new Date().toISOString();
                step1Output.elapsedTimeMs = Date.now() - step1StartTime;
                step1Output.success = true;
                output.steps.step1 = step1Output;

                // Save plan to database if step 1 completed successfully
                if (plan && !dryRun) {
                    try {
                        await prisma.panel.update({
                            where: { id: panel.id },
                            data: {
                                shotTimeline: formattedTimeline,
                                shotTimelinePlanJson: JSON.stringify(plan),
                                shotTimelineUpdatedAt: new Date(),
                            }
                        });
                        console.log(`✓ Plan saved to database (can be used by step 2/3)`);
                    } catch (error) {
                        console.warn(`⚠️  Failed to save plan to database:`, error instanceof Error ? error.message : String(error));
                        // Continue execution even if save fails
                    }
                }

                console.log(`✓ Step 1 completed in ${step1Output.elapsedTimeMs}ms`);
                if (plan) {
                    console.log(`  Phase Count: ${plan.phaseCount}`);
                }
                console.log();
            } catch (error) {
                step1Output.endTime = new Date().toISOString();
                step1Output.elapsedTimeMs = Date.now() - step1StartTime;
                step1Output.success = false;
                step1Output.error = {
                    message: error instanceof Error ? error.message : String(error),
                    stack: error instanceof Error ? error.stack : undefined,
                    status: (error as any)?.status,
                };
                output.steps.step1 = step1Output;

                console.error(`❌ Step 1 failed after ${step1Output.elapsedTimeMs}ms`);
                if (executeStep2 || executeStep3) {
                    console.error("Cannot proceed to next steps without step 1");
                    throw error;
                }
            }
        }

        // ========================================================================
        // STEP 2: Generate Grid Image
        // ========================================================================
        let gridImage: any = null;

        if (executeStep2) {
            // If plan is not available from step 1, try to load from database
            // Unless --force is specified, which means we want to regenerate step 1
            if (!plan || !plan.phases) {
                if (forceRegenerate) {
                    // --force is set, but step 1 wasn't executed (shouldn't happen due to auto-include logic above)
                    console.error("ERROR: Step 2 requires step 1, but step 1 was not executed.");
                    console.error("This should not happen with --force flag. Please report this issue.");
                    process.exit(1);
                }
                
                console.log("Step 1 not executed, attempting to load plan from database...");
                if (panel.shotTimelinePlanJson) {
                    try {
                        plan = JSON.parse(panel.shotTimelinePlanJson);
                        formattedTimeline = panel.shotTimeline || formatShotTimeline(plan.phases);
                        console.log(`✓ Loaded plan from database (${plan.phaseCount} phases)`);
                        console.log(`  (Use --force to regenerate step 1 instead of using existing plan)`);
                    } catch (error) {
                        console.error("ERROR: Failed to parse shotTimelinePlanJson from database");
                        console.error("Please run step 1 first or ensure the panel has a valid shot timeline plan");
                        process.exit(1);
                    }
                } else {
                    console.error("ERROR: Step 2 requires step 1 to be completed successfully");
                    console.error("The panel does not have a saved shot timeline plan.");
                    console.error("Please run step 1 first: tsx scripts/generate-panel-pipeline.ts <episodeId> <panelIndex> --step=1");
                    process.exit(1);
                }
            } else if (forceRegenerate && executeStep1) {
                // Plan exists from step 1 execution, but --force was set
                // This means we already regenerated it, which is correct
                console.log("✓ Using newly generated plan (--force: step 1 was regenerated)");
            }

            console.log("=== STEP 2: Generating Grid Image ===");
            const step2StartTime = Date.now();
            const step2Output: any = {
                step: 2,
                name: "grid_image",
                startTime: new Date().toISOString(),
            };

            try {
                // Prepare reference images
                const referenceImages: Array<{ data: string; mimeType: string; label: string }> = [];

                // Add character reference images
                for (const character of episode.characters) {
                    if (character.referenceImages && character.referenceImages.length > 0) {
                        const refImg = character.referenceImages.find(img => img.isConfirmed && img.imageType === 'portrait')
                            || character.referenceImages.find(img => img.isConfirmed)
                            || character.referenceImages[0];
                        if (refImg.imageUrl) {
                            referenceImages.push({
                                data: refImg.imageUrl,
                                mimeType: 'image/png',
                                label: `character:${character.name || 'unknown'}`
                            });
                        }
                    }
                }

                // Get character description
                const mainCharacter = episode.characters.find(c => c.isMain) || episode.characters[0];
                const characterDescription = mainCharacter?.appearance || "";

                // Get style context from episode
                const styleContext = getStyleContext({
                    ...episode,
                    series: episode.series,
                });

                const gridInput = {
                    phases: plan.phases,
                    startFrameImageUrl: panel.imageUrl || undefined,
                    referenceImages: referenceImages.length > 0 ? referenceImages : undefined,
                    styleContext,
                    characterDescription,
                    aspectRatio: episode.aspectRatio || "16:9",
                    imageGenModel: model2Arg, // Use custom model if specified
                };

                step2Output.input = {
                    phaseCount: plan.phases.length,
                    startFrameImageUrl: panel.imageUrl,
                    referenceImageCount: referenceImages.length,
                    aspectRatio: gridInput.aspectRatio,
                    model: model2Arg || 'default',
                };

                if (!dryRun) {
                    console.log("Generating grid image...");
                    const gridResult = await generateTimelineGridDirectly(
                        plan.phases,
                        gridInput
                    );

                    gridImage = {
                        imageData: gridResult.imageData,
                        mimeType: gridResult.mimeType,
                        prompt: gridResult.prompt,
                    };

                    step2Output.output = {
                        prompt: gridResult.prompt,
                        mimeType: gridResult.mimeType,
                        imageDataSize: gridResult.imageData ? gridResult.imageData.length : 0,
                        hasImageData: !!gridResult.imageData,
                        model: model2Arg || 'default',
                    };

                    // Save grid image to file and database
                    if (gridResult.imageData) {
                        try {
                            const filename = `shot_timeline_grid_${panel.id}_${Date.now()}.png`;
                            const gridImageUrl = await saveImageToFile(gridResult.imageData, filename);

                            await prisma.panel.update({
                                where: { id: panel.id },
                                data: {
                                    shotTimelineGridImageUrl: gridImageUrl,
                                    shotTimelineGridUpdatedAt: new Date(),
                                }
                            });

                            step2Output.output.gridImageUrl = gridImageUrl;
                            console.log(`✓ Grid image saved to database: ${gridImageUrl}`);
                        } catch (error) {
                            console.warn(`⚠️  Failed to save grid image to database:`, error instanceof Error ? error.message : String(error));
                            // Continue execution even if save fails
                        }
                    }
                } else {
                    step2Output.output = { dryRun: true };
                }

                step2Output.endTime = new Date().toISOString();
                step2Output.elapsedTimeMs = Date.now() - step2StartTime;
                step2Output.success = true;
                output.steps.step2 = step2Output;

                console.log(`✓ Step 2 completed in ${step2Output.elapsedTimeMs}ms`);
                console.log();
            } catch (error) {
                step2Output.endTime = new Date().toISOString();
                step2Output.elapsedTimeMs = Date.now() - step2StartTime;
                step2Output.success = false;
                step2Output.error = {
                    message: error instanceof Error ? error.message : String(error),
                    stack: error instanceof Error ? error.stack : undefined,
                    status: (error as any)?.status,
                };
                output.steps.step2 = step2Output;

                console.error(`❌ Step 2 failed after ${step2Output.elapsedTimeMs}ms`);
                if (executeStep3) {
                    console.error("Cannot proceed to step 3 without step 2");
                    throw error;
                }
            }
        }

        // ========================================================================
        // STEP 3: Generate Video Clip
        // ========================================================================
        if (executeStep3) {
            // If plan is not available from step 1, try to load from database
            // Unless --force is specified, which means we want to regenerate step 1
            if (!plan || !plan.phases) {
                if (forceRegenerate) {
                    // --force is set, but step 1 wasn't executed (shouldn't happen due to auto-include logic above)
                    console.error("ERROR: Step 3 requires step 1, but step 1 was not executed.");
                    console.error("This should not happen with --force flag. Please report this issue.");
                    process.exit(1);
                }
                
                console.log("Step 1 not executed, attempting to load plan from database...");
                if (panel.shotTimelinePlanJson) {
                    try {
                        plan = JSON.parse(panel.shotTimelinePlanJson);
                        formattedTimeline = panel.shotTimeline || formatShotTimeline(plan.phases);
                        console.log(`✓ Loaded plan from database (${plan.phaseCount} phases)`);
                        console.log(`  (Use --force to regenerate step 1 instead of using existing plan)`);
                    } catch (error) {
                        console.error("ERROR: Failed to parse shotTimelinePlanJson from database");
                        console.error("Please run step 1 first or ensure the panel has a valid shot timeline plan");
                        process.exit(1);
                    }
                } else {
                    console.error("ERROR: Step 3 requires step 1 to be completed successfully");
                    console.error("The panel does not have a saved shot timeline plan.");
                    console.error("Please run step 1 first: tsx scripts/generate-panel-pipeline.ts <episodeId> <panelIndex> --step=1");
                    process.exit(1);
                }
            } else if (forceRegenerate && executeStep1) {
                // Plan exists from step 1 execution, but --force was set
                // This means we already regenerated it, which is correct
                console.log("✓ Using newly generated plan (--force: step 1 was regenerated)");
            }

            console.log("=== STEP 3: Generating Video Clip ===");
            const step3StartTime = Date.now();
            const step3Output: any = {
                step: 3,
                name: "video_clip",
                startTime: new Date().toISOString(),
            };

            try {
                // Prepare video generation context
                console.log("Preparing video generation context...");
                const videoContext = await prepareVideoGenerationContext(panel.id, model3Arg);

                step3Output.input = {
                    panelId: panel.id,
                    model: model3Arg || videoContext.model,
                    originalModel: videoContext.model,
                    duration: videoContext.shotSpec.parameters.duration,
                    hasShotTimeline: !!panel.shotTimeline,
                    hasGridImage: !!panel.shotTimelineGridImageUrl,
                };

                if (!dryRun) {
                    const actualModel = model3Arg || videoContext.model;
                    console.log(`Generating video with model: ${actualModel}...`);
                    const generationStartTime = Date.now();

                    // Get video adapter
                    const adapter = getVideoAdapter(actualModel);
                    if (!adapter) {
                        throw new Error(`No adapter found for model: ${actualModel}`);
                    }

                    // Generate video (submit task)
                    const videoResult = await adapter.generate(videoContext.shotSpec);

                    step3Output.generation = {
                        elapsedTimeMs: Date.now() - generationStartTime,
                        success: videoResult.success,
                        taskId: videoResult.taskId,
                    };

                    if (!videoResult.success) {
                        step3Output.output = {
                            success: false,
                            error: videoResult.error,
                            model: model3Arg || videoContext.model,
                        };
                    } else if (videoResult.assetUrl) {
                        // Synchronous completion - video is ready immediately
                        step3Output.output = {
                            success: true,
                            assetUrl: videoResult.assetUrl,
                            metadata: videoResult.metadata,
                            model: model3Arg || videoContext.model,
                        };
                    } else if (videoResult.taskId && adapter.checkStatus) {
                        // Asynchronous - need to poll for completion
                        console.log(`Task submitted with ID: ${videoResult.taskId}`);
                        console.log("Polling for completion...");
                        
                        let attempts = 0;
                        const maxAttempts = 600; // 600 * 5s = 50 mins max
                        let finalStatus: TaskStatus | null = null;

                        while (attempts < maxAttempts) {
                            attempts++;
                            await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5s between checks

                            try {
                                const status = await Promise.race([
                                    adapter.checkStatus(videoResult.taskId),
                                    new Promise<TaskStatus>((_, r) => setTimeout(() => r({ status: 'failed', error: 'Status check timed out' }), 10000))
                                ]);

                                const progress = status.progress !== undefined ? `${status.progress}%` : 'unknown';
                                console.log(`[${attempts}/${maxAttempts}] Status: ${status.status} (Progress: ${progress})`);

                                if (status.status === 'completed') {
                                    finalStatus = status;
                                    console.log("\n✓ Video generation completed!");
                                    if (status.assetUrl) {
                                        console.log(`  Video URL: ${status.assetUrl}`);
                                    }
                                    break;
                                } else if (status.status === 'failed') {
                                    finalStatus = status;
                                    console.error("\n✗ Video generation failed:", status.error);
                                    break;
                                }
                            } catch (error) {
                                console.error(`Status check error (attempt ${attempts}):`, error instanceof Error ? error.message : String(error));
                                // Continue polling on error
                            }
                        }

                        if (attempts >= maxAttempts) {
                            console.error("\n⚠ Polling timeout - task may still be running");
                        }

                        step3Output.output = {
                            success: finalStatus?.status === 'completed',
                            assetUrl: finalStatus?.assetUrl,
                            taskId: videoResult.taskId,
                            error: finalStatus?.error || (attempts >= maxAttempts ? "Polling timeout" : undefined),
                            status: finalStatus?.status,
                            progress: finalStatus?.progress,
                            model: model3Arg || videoContext.model,
                        };
                    } else {
                        // No assetUrl and no taskId - unclear state
                        step3Output.output = {
                            success: videoResult.success,
                            error: "Generation completed but no assetUrl or taskId returned",
                            metadata: videoResult.metadata,
                            model: model3Arg || videoContext.model,
                        };
                    }
                } else {
                    step3Output.output = {
                        dryRun: true,
                        spec: videoContext.shotSpec,
                    };
                }

                step3Output.endTime = new Date().toISOString();
                step3Output.elapsedTimeMs = Date.now() - step3StartTime;
                step3Output.success = true;
                output.steps.step3 = step3Output;

                console.log(`✓ Step 3 completed in ${step3Output.elapsedTimeMs}ms`);
                if (step3Output.output?.assetUrl) {
                    console.log(`  Video URL: ${step3Output.output.assetUrl}`);
                }
                console.log();
            } catch (error) {
                step3Output.endTime = new Date().toISOString();
                step3Output.elapsedTimeMs = Date.now() - step3StartTime;
                step3Output.success = false;
                step3Output.error = {
                    message: error instanceof Error ? error.message : String(error),
                    stack: error instanceof Error ? error.stack : undefined,
                    status: (error as any)?.status,
                };
                output.steps.step3 = step3Output;

                console.error(`❌ Step 3 failed after ${step3Output.elapsedTimeMs}ms`);
                throw error;
            }
        }

        // Save all results to JSON file
        fs.writeFileSync(outputFile, JSON.stringify(output, null, 2), 'utf-8');
        console.log(`✓ All results saved to: ${outputFile}`);

    } catch (error) {
        // Save partial results even on error
        output.error = {
            message: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : undefined,
        };
        fs.writeFileSync(outputFile, JSON.stringify(output, null, 2), 'utf-8');

        console.error("ERROR:", error);
        if (error instanceof Error) {
            console.error("Stack:", error.stack);
        }
        console.error(`\nPartial results saved to: ${outputFile}`);
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}

main().catch(console.error);
