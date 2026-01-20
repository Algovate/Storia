import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { GridLayoutOption } from "@/lib/image/keyframeGrid";

// Setup environment and CWD
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Move to project root (from src/bin/ to project root)
const rootDir = path.join(__dirname, "../..");
process.chdir(rootDir);
console.log(`Changed CWD to project root: ${rootDir}`);

// Load .env manually
const envPath = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
	const envConfig = fs.readFileSync(envPath, "utf-8");
	envConfig.split("\n").forEach((line) => {
		const match = line.match(/^([^=]+)=(.*)$/);
		if (match) {
			const key = match[1].trim();
			const value = match[2].trim().replace(/^['"](.*)['"]$/, "$1"); // Remove quotes if present
			if (key && !key.startsWith("#") && !process.env[key]) {
				process.env[key] = value;
			}
		}
	});
	console.log(".env loaded");
}

/**
 * Parse and validate layout option value
 * @param optionValues Map of option values
 * @returns Validated GridLayoutOption or undefined if not provided
 */
function parseLayoutOption(optionValues: Map<string, string>): GridLayoutOption | undefined {
	const layoutValue = getOptionValue(optionValues, "layout");
	if (!layoutValue) {
		return undefined;
	}

	const validLayouts: GridLayoutOption[] = ['auto', '4grid', '6grid', '9grid'];
	if (validLayouts.includes(layoutValue as GridLayoutOption)) {
		return layoutValue as GridLayoutOption;
	}

	console.error(`ERROR: Invalid layout value: ${layoutValue}`);
	console.error(`Valid values: ${validLayouts.join(', ')}`);
	process.exit(1);
}

/**
 * Parse Python-style array index syntax
 * Supports:
 * - Single index: "0", "5"
 * - Slice: "0:5", ":3", "2:", ":"
 * - Comma-separated: "0,2,4"
 * - Combined: "0,2:5,7"
 *
 * @param indexStr Index string in Python array syntax
 * @param maxLength Maximum length of the array (for slice resolution)
 * @returns Array of valid indices (0-based)
 */
function parseIndexExpression(indexStr: string, maxLength: number): number[] {
	const indices = new Set<number>();

	// Split by comma to handle multiple expressions
	const parts = indexStr.split(",").map((p) => p.trim());

	for (const part of parts) {
		if (part.includes(":")) {
			// Slice syntax: start:end, :end, start:, :
			const [startStr, endStr] = part.split(":").map((s) => s.trim());
			const start = startStr === "" ? 0 : parseInt(startStr, 10);
			const end = endStr === "" ? maxLength : parseInt(endStr, 10);

			if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || end < 0) {
				throw new Error(`Invalid slice syntax: ${part}`);
			}

			// Python slice: start is inclusive, end is exclusive
			for (let i = start; i < end && i < maxLength; i++) {
				indices.add(i);
			}
		} else {
			// Single index
			const index = parseInt(part, 10);
			if (Number.isNaN(index) || index < 0) {
				throw new Error(`Invalid index: ${part}`);
			}
			if (index < maxLength) {
				indices.add(index);
			}
		}
	}

	return Array.from(indices).sort((a, b) => a - b);
}

/**
 * Parse command line arguments into positional args and options
 * Separates flags (--*) from positional arguments
 * Supports both --key=value and --key value formats
 */
function parseArguments(args: string[]): {
	positional: string[];
	options: Set<string>;
	optionValues: Map<string, string>;
} {
	const positional: string[] = [];
	const options = new Set<string>();
	const optionValues = new Map<string, string>();

	// Known options that take values (not boolean flags)
	const valueOptions = new Set([
		'prompt', 'genre', 'length', 'representation-type', 'output',
		'detail-level', 'timeout', 'editing-buffer',
		'step', 'model', 'image-model', 'timeline-model', 'grid-model', 'video-model', 'layout', 'duration'
	]);

	for (let i = 0; i < args.length; i++) {
		const arg = args[i];
		if (arg.startsWith("--")) {
			if (arg.includes("=")) {
				// Option with value: --key=value
				const [key, ...valueParts] = arg.split("=");
				const keyName = key.slice(2); // Remove '--'
				optionValues.set(keyName, valueParts.join("="));
				options.add(keyName);
			} else {
				// Check if this is a known value option and next arg is the value
				const keyName = arg.slice(2); // Remove '--'
				if (valueOptions.has(keyName) && i + 1 < args.length && !args[i + 1].startsWith("--")) {
					// Next argument is the value: --key value
					optionValues.set(keyName, args[i + 1]);
					options.add(keyName);
					i++; // Skip the next argument since we consumed it as a value
				} else {
					// Boolean flag: --flag
					options.add(keyName);
				}
			}
		} else {
			// Positional argument
			positional.push(arg);
		}
	}

	return { positional, options, optionValues };
}

/**
 * Helper to get option value
 */
function getOptionValue(
	optionValues: Map<string, string>,
	key: string,
): string | undefined {
	return optionValues.get(key);
}

/**
 * Helper to check if option is set
 */
function hasOption(options: Set<string>, key: string): boolean {
	return options.has(key);
}

// Common option descriptions
const COMMON_OPTIONS = {
	episodeId: "  <episodeId>    剧集 ID",
	index: "  <index>        面板索引（支持 Python 数组语法：0, 0:5, :3, 2:, 0,2,4）",
	model: "  --model=<model>        通用模型（当未指定步骤特定模型时使用）",
	force: "  --force                 强制重新生成，即使数据已存在",
	dryRun: "  --dry-run              模拟执行，不调用 AI 或保存到数据库",
	verbose: "  --verbose, -v          显示详细进度信息",
	debug: "  --debug                显示调试日志（包含 verbose 输出）",
	logApiCalls: "  --log-api-calls        保存 AI API 请求/响应日志到 output/api-logs/ 目录",
} as const;

// Helper to build command help text
interface CommandHelpConfig {
	description: string;
	params?: string[];
	options?: string[];
	examples?: string[];
}

function buildCommandHelp(command: string, config: CommandHelpConfig): string {
	const { description, params = [], options = [], examples = [] } = config;

	const parts: string[] = [
		`Usage: storia ${command}${params.length > 0 ? ` ${params.join(' ')}` : ''} [options]`,
		'',
		description,
		'',
	];

	if (params.length > 0) {
		parts.push('参数:');
		for (const param of params) {
			if (param === '<episodeId>') parts.push(COMMON_OPTIONS.episodeId);
			else if (param === '<index>') parts.push(COMMON_OPTIONS.index);
			else parts.push(`  ${param}`);
		}
		parts.push('');
	}

	if (options.length > 0) {
		parts.push('选项:');
		for (const opt of options) {
			if (opt.startsWith('COMMON:')) {
				const commonKey = opt.slice(7) as keyof typeof COMMON_OPTIONS;
				if (commonKey in COMMON_OPTIONS) {
					parts.push(COMMON_OPTIONS[commonKey]);
				}
			} else {
				parts.push(`  ${opt}`);
			}
		}
		parts.push('');
	}

	if (examples.length > 0) {
		parts.push('示例:');
		for (const example of examples) {
			parts.push(`  ${example}`);
		}
	}

	return parts.join('\n');
}

// Command-specific help configurations
const COMMAND_HELPS: Record<string, CommandHelpConfig> = {
	video: {
		description: '生成视频片段（Step 3）',
		params: ['<episodeId>', '<index>'],
		options: [
			'  --video-model=<model>   指定视频生成模型',
			'  --duration=<seconds>     指定视频生成时长（秒），如果模型支持时间段则向上对齐',
			'COMMON:model',
			'COMMON:force',
			'COMMON:dryRun',
			'COMMON:verbose',
			'COMMON:debug',
			'COMMON:logApiCalls',
		],
		examples: [
			'storia video ep123456 0',
			'storia video ep123456 0:5 --video-model=yunwu-sora-2-openai',
			'storia video ep123456 0,2,4 --verbose',
			'storia video ep123456 0 --duration=5 --video-model=sora-2',
			'storia video ep123456 0 --duration=10 --video-model=sora-2',
		],
	},
	grid: {
		description: '生成分镜网格图（Step 2）',
		params: ['<episodeId>', '<index>'],
		options: [
			'  --grid-model=<model>       指定网格生成模型',
			'COMMON:model',
			'  --layout=<layout>          网格布局：auto（默认）、4grid、6grid 或 9grid',
			'  --prepend-black-frame      在第一个网格单元格（C00）添加黑色帧',
			'COMMON:force',
			'COMMON:dryRun',
			'COMMON:verbose',
			'COMMON:debug',
			'COMMON:logApiCalls',
		],
		examples: [
			'storia grid ep123456 0',
			'storia grid ep123456 0 --layout=9grid --prepend-black-frame',
			'storia grid ep123456 0:5 --grid-model=seedream-4.5 --verbose',
		],
	},
	image: {
		description: '生成面板图像（Step 0）',
		params: ['<episodeId>', '<index>'],
		options: [
			'  --image-model=<model>  指定图像生成模型',
			'COMMON:model',
			'COMMON:force',
			'COMMON:dryRun',
			'COMMON:verbose',
			'COMMON:debug',
			'COMMON:logApiCalls',
		],
		examples: [
			'storia image ep123456 0',
			'storia image ep123456 0:5 --image-model=seedream-4.5',
			'storia image ep123456 :3 --verbose',
		],
	},
	panel: {
		description: '生成面板内容（Step 0-3）',
		params: ['<episodeId>', '<index>'],
		options: [
			'  --step=<step>           执行步骤：0|image, 1|timeline, 2|grid, 3|video, 或 all（默认）',
			'  --image-model=<model>   图像生成模型（Step 0）',
			'  --timeline-model=<model> 时间线规划模型（Step 1）',
			'  --grid-model=<model>    网格生成模型（Step 2）',
			'  --video-model=<model>   视频生成模型（Step 3）',
			'COMMON:model',
			'  --layout=<layout>       网格布局：auto（默认）、4grid、6grid 或 9grid（仅 grid 步骤）',
			'  --prepend-black-frame   在第一个网格单元格（C00）添加黑色帧（仅 grid 步骤）',
			'COMMON:force',
			'COMMON:dryRun',
			'COMMON:verbose',
			'COMMON:debug',
			'COMMON:logApiCalls',
		],
		examples: [
			'storia panel ep123456 0',
			'storia panel ep123456 0:5 --step=image',
			'storia panel ep123456 0 --step=all --verbose',
		],
	},
	show: {
		description: '查看剧集信息（只读命令）',
		params: ['<subcommand>', '<episodeId>'],
		options: [
			'  --beats                 显示详细剧本节拍（show script）',
			'  --detailed              显示详细信息（show panels/panel）',
			'  --json                  以 JSON 格式输出',
			'  --output=<file>         保存输出到文件',
		],
		examples: [
			'storia show script ep123456',
			'storia show script ep123456 --beats',
			'storia show panels ep123456 --detailed',
			'storia show panel ep123456 0',
		],
	},
	story: {
		description: '从提示词生成故事',
		params: ['<episodeId>'],
		options: [
			'  --prompt="<text>"  故事想法/提示词（必需）',
			'  --genre=<genre>     故事类型偏好',
			'  --length=<short|medium|long>  故事长度偏好',
			'  --no-save           不保存到剧集，仅显示',
		],
		examples: [
			'storia story ep123456 --prompt="一个关于未来世界的科幻故事"',
			'storia story ep123456 --prompt="古代武侠故事" --genre=武侠 --length=medium',
		],
	},
	parse: {
		description: '解析或重新解析故事（创建场景/面板）',
		params: ['<episodeId>'],
		options: [
			'  --detail-level=<level>    解析详细程度：low, medium, high（默认：medium）',
			'  --no-wait                 不等待任务完成（默认：等待）',
			'  --timeout=<seconds>        等待超时时间（秒，默认：600）',
			'  --editing-buffer=<multiplier>  生成额外素材用于编辑（范围：1.0-3.0，默认：1.0）',
		],
		examples: [
			'storia parse ep123456',
			'storia parse ep123456 --detail-level=high --editing-buffer=1.5',
		],
	},
	timeline: {
		description: '为剧集中的所有面板生成分镜时间线',
		params: ['<episodeId>'],
		options: [
			'  --timeline-model=<model>  时间线规划模型',
			'COMMON:model',
			'COMMON:dryRun',
		],
		examples: [
			'storia timeline ep123456',
			'storia timeline ep123456 --timeline-model=gemini-3-flash',
		],
	},
	export: {
		description: '导出所有分镜时间线到 JSON',
		params: ['<episodeId>'],
		options: [],
		examples: [
			'storia export ep123456',
		],
	},
	models: {
		description: '列出可用的 AI 模型',
		params: ['[episodeId]'],
		options: [
			'  --type=<type>    按类型过滤模型：image, video, tts 等',
			'  --enabled        仅显示启用的模型',
			'  --json           以 JSON 格式输出',
			'  --output=<file>  保存输出到文件',
		],
		examples: [
			'storia models',
			'storia models ep123456 --type=video',
			'storia models --type=image --enabled',
		],
	},
	'characters generate': {
		description: '为缺少参考图像的角色生成参考图像',
		params: ['<episodeId>'],
		options: [
			'  --wait                  等待任务完成（默认：不等待）',
			'  --timeout=<seconds>       等待超时时间（秒，默认：600）',
			'  --auto-confirm          自动确认生成的参考图像（需要 --wait）',
		],
		examples: [
			'storia characters generate ep123456',
			'storia characters generate ep123456 --wait',
			'storia characters generate ep123456 --wait --auto-confirm --timeout=1200',
		],
	},
	'characters confirm': {
		description: '确认角色的未确认参考图像',
		params: ['<episodeId>'],
		options: [],
		examples: [
			'storia characters confirm ep123456',
		],
	},
	characters: {
		description: '角色资源管理命令',
		params: ['<subcommand>', '<episodeId>'],
		options: [],
		examples: [
			'storia characters generate ep123456',
			'storia characters confirm ep123456',
		],
	},
	'scenes generate': {
		description: '为缺少参考图像的场景生成参考图像',
		params: ['<episodeId>'],
		options: [
			'  --wait                  等待任务完成（默认：不等待）',
			'  --timeout=<seconds>       等待超时时间（秒，默认：600）',
			'  --auto-confirm          自动确认生成的参考图像（需要 --wait）',
		],
		examples: [
			'storia scenes generate ep123456',
			'storia scenes generate ep123456 --wait',
			'storia scenes generate ep123456 --wait --auto-confirm --timeout=1200',
		],
	},
	'scenes confirm': {
		description: '确认场景的未确认参考图像',
		params: ['<episodeId>'],
		options: [],
		examples: [
			'storia scenes confirm ep123456',
		],
	},
	scenes: {
		description: '场景资源管理命令',
		params: ['<subcommand>', '<episodeId>'],
		options: [],
		examples: [
			'storia scenes generate ep123456',
			'storia scenes confirm ep123456',
		],
	},
	'locations generate': {
		description: '为缺少参考图像的位置生成参考图像',
		params: ['<episodeId>'],
		options: [
			'  --wait                  等待任务完成（默认：不等待）',
			'  --timeout=<seconds>       等待超时时间（秒，默认：600）',
			'  --auto-confirm          自动确认生成的参考图像（需要 --wait）',
		],
		examples: [
			'storia locations generate ep123456',
			'storia locations generate ep123456 --wait',
			'storia locations generate ep123456 --wait --auto-confirm --timeout=1200',
		],
	},
	'locations confirm': {
		description: '确认位置的未确认参考图像',
		params: ['<episodeId>'],
		options: [],
		examples: [
			'storia locations confirm ep123456',
		],
	},
	locations: {
		description: '位置资源管理命令',
		params: ['<subcommand>', '<episodeId>'],
		options: [],
		examples: [
			'storia locations generate ep123456',
			'storia locations confirm ep123456',
		],
	},
	'items generate': {
		description: '为缺少参考图像的道具生成参考图像',
		params: ['<episodeId>'],
		options: [
			'  --wait                  等待任务完成（默认：不等待）',
			'  --timeout=<seconds>       等待超时时间（秒，默认：600）',
			'  --auto-confirm          自动确认生成的参考图像（需要 --wait）',
		],
		examples: [
			'storia items generate ep123456',
			'storia items generate ep123456 --wait',
			'storia items generate ep123456 --wait --auto-confirm --timeout=1200',
		],
	},
	'items confirm': {
		description: '确认道具的未确认参考图像',
		params: ['<episodeId>'],
		options: [],
		examples: [
			'storia items confirm ep123456',
		],
	},
	items: {
		description: '道具资源管理命令',
		params: ['<subcommand>', '<episodeId>'],
		options: [],
		examples: [
			'storia items generate ep123456',
			'storia items confirm ep123456',
		],
	},
};

/**
 * Helper to print command-specific help
 * Supports both simple commands (e.g., "video") and commands with subcommands (e.g., "characters generate")
 */
function printCommandHelp(command: string, subcommand?: string) {
	// Try to find help for the full command path first (e.g., "characters generate")
	// Then fall back to the base command (e.g., "characters")
	const commandKey = subcommand ? `${command} ${subcommand}` : command;
	const fullCommand = subcommand ? `${command} ${subcommand}` : command;
	
	// Look up help configuration
	const config = COMMAND_HELPS[commandKey] || COMMAND_HELPS[command];
	
	if (config) {
		console.log(buildCommandHelp(fullCommand, config));
	} else {
		// If no specific help found, show a helpful message
		console.log(`No specific help available for command "${commandKey}".`);
		console.log(`Run "storia --help" for general usage information.`);
		
		// For commands with subcommands, list available subcommands
		if (!subcommand && (command === 'characters' || command === 'scenes' || command === 'locations' || command === 'items')) {
			console.log(`\nAvailable subcommands for "${command}":`);
			console.log(`  ${command} generate <episodeId>  - Generate reference images`);
			console.log(`  ${command} confirm <episodeId>   - Confirm reference images`);
		}
	}
}

// Helper to print usage
function printUsage() {
	console.log(`
Usage:
  storia <command> <episodeId> [arguments] [options]

查看类命令（只读，不需要 index）:
  show script <episodeId>          Show scriptText and scriptBeats for the episode
  show panels <episodeId>          Show summary of all panels in the episode
  show panel <episodeId> <index>   Show detailed information for specific panel(s)
  show characters <episodeId>      Show all characters in the episode
  show scenes <episodeId>          Show all scenes in the episode
  show locations <episodeId>       Show all locations in the episode
  show items <episodeId>           Show all items/props in the episode
  show episode <episodeId>         Show complete episode information
  models [episodeId]               List available AI models (optional episodeId)

生成类命令（需要 index）:
  panel <episodeId> <index>        Generate content for panel(s) (Step 0-3)
  image <episodeId> <index>        Generate panel image(s) only (Step 0)
  grid <episodeId> <index>         Generate grid image(s) only (Step 2)
  video <episodeId> <index>        Generate video clip(s) only (Step 3)

工具类命令:
  story <episodeId>                Generate a story from a prompt
  parse <episodeId>                Parse or re-parse story for the episode (creates scenes/panels)
  timeline <episodeId>             Generate shot timelines for all panels in the episode
  export <episodeId>               Export all shot timelines to JSON

资源管理命令:
  characters generate <episodeId>  Generate reference images for characters missing them
  characters confirm <episodeId>   Confirm unconfirmed reference images for characters
  scenes generate <episodeId>     Generate reference images for scenes missing them
  scenes confirm <episodeId>       Confirm unconfirmed reference images for scenes
  locations generate <episodeId>   Generate reference images for locations missing them
  locations confirm <episodeId>    Confirm unconfirmed reference images for locations
  items generate <episodeId>       Generate reference images for items missing them
  items confirm <episodeId>        Confirm unconfirmed reference images for items

Index format (Python array syntax):
  Single:           0, 5
  Slice:            0:5, :3, 2:, :
  Multiple:         0,2,4 or 0,2:5,7

通用选项:
  --help, -h                       Show this help message
  --json                           Output in JSON format (Show/Models commands)
  --output=<file>                  Save output to file (Show/Models commands)
  --type=<type>                    Filter models by type: image, video, tts, etc. (Models command only)
  --enabled                        Show only enabled models (Models command only)

生成类命令选项:
  --step=<step>                    Panel command step: 0|image, 1|timeline, 2|grid, 3|video, or all (default)
  --model=<model>                  Use model for all steps (fallback if step-specific not set)
  --image-model=<model>            Model for image generation (Step 0)
  --timeline-model=<model>         Model for timeline planning (Step 1)
  --grid-model=<model>             Model for grid generation (Step 2)
  --video-model=<model>            Model for video generation (Step 3)
  --duration=<seconds>              Video generation duration in seconds (video command only, rounds up to model-supported values)
  --layout=<layout>                Grid layout: auto (default), 4grid, 6grid, or 9grid (grid command only)
  --prepend-black-frame            Add a black frame as the first grid cell (C00) (grid command only)
  --dry-run                        Simulate execution without calling AI or saving to DB
  --force                          Force regeneration even if data exists
  --verbose, -v                    Show detailed progress information
  --debug                          Show debug logs (includes verbose output)
  --log-api-calls                  Save AI API request/response logs to output/api-logs/ directory

查看类命令选项:
  --beats                          Show detailed script beats (show script)
  --detailed                       Show detailed information (show panels/panel)

工具类命令选项:
  --prompt="<text>"                 Story idea/prompt (story command only, required)
  --genre=<genre>                  Story genre preference (story command only)
  --length=<short|medium|long>     Story length preference (story command only)
  --no-save                        Don't save to episode, only display (story command only)
  --detail-level=<level>           Detail level for parsing: low, medium, high (parse command only, default: medium)
  --no-wait                        Do not wait for task completion (parse command only, default: waits)
  --timeout=<seconds>              Timeout in seconds for waiting (parse/resource generate commands, default: 600)
  --editing-buffer=<multiplier>    Generate extra material for editing (parse command only, range: 1.0-3.0, default: 1.0)

资源管理命令选项:
  --wait                           Wait for task completion (generate commands, default: false)
  --timeout=<seconds>              Timeout in seconds for waiting (generate commands, default: 600)
  --auto-confirm                   Automatically confirm generated reference images (generate commands, requires --wait)

Examples:
  # 查看命令
  storia show script ep123456
  storia show script ep123456 --beats
  storia show script ep123456 --json --output=script.json
  storia show panels ep123456
  storia show panels ep123456 --detailed
  storia show panel ep123456 0
  storia show panel ep123456 0:5 --detailed --json

  # 生成命令
  storia panel ep123456 0
  storia panel ep123456 0:5 --step=image
  storia image ep123456 :3
  storia video ep123456 0,2,4
  storia video ep123456 0 --duration=5 --video-model=sora-2
  storia video ep123456 0 --duration=10 --video-model=sora-2

  # 工具命令
  storia story ep123456 --prompt="一个关于时间旅行的科幻故事"
  storia story ep123456 --prompt="温馨的家庭故事" --genre="drama" --length="short"
  storia story ep123456 --prompt="悬疑侦探故事" --output=story.txt --no-save
  storia parse ep123456
  storia parse ep123456 --detail-level=high
  storia parse ep123456 --no-wait
  storia parse ep123456 --editing-buffer=2.0  # Generate 2x material for editing
  storia parse ep123456 --timeout=900
  storia timeline ep123456
  storia export ep123456

  # 资源管理命令
  storia characters generate ep123456
  storia characters generate ep123456 --wait --auto-confirm
  storia characters confirm ep123456
  storia scenes generate ep123456 --wait
  storia scenes confirm ep123456
  storia locations generate ep123456 --wait --auto-confirm
  storia locations confirm ep123456
  storia items generate ep123456 --wait
  storia items confirm ep123456
        `);
}
/**
 * Global output sanitizer to prevent binary/base64 dumps from flooding the console.
 * Intercepts console methods and stdout/stderr writes.
 */
function installOutputSanitizer() {
	const MAX_LOG_LENGTH = 2000;
	const MAX_NO_SPACE_LENGTH = 500; // Likely base64 if long and no spaces

	function sanitizeArg(arg: any): any {
		if (typeof arg === 'string') {
			// Check for potential base64 (long string with no spaces)
			if (arg.length > MAX_NO_SPACE_LENGTH && !arg.includes(' ') && !arg.includes('\n')) {
				return `${arg.substring(0, 50)}...[TRUNCATED BASE64/BINARY DATA (${arg.length} chars)]...${arg.slice(-20)}`;
			}
			// Check for just very long text
			if (arg.length > MAX_LOG_LENGTH) {
				return `${arg.substring(0, MAX_LOG_LENGTH)}...[TRUNCATED LONG OUTPUT (${arg.length} chars)]`;
			}
		}
		return arg;
	}

	// Patch console methods
	const originalLog = console.log;
	const originalError = console.error;
	const originalWarn = console.warn;

	console.log = (...args) => originalLog(...args.map(sanitizeArg));
	console.error = (...args) => originalError(...args.map(sanitizeArg));
	console.warn = (...args) => originalWarn(...args.map(sanitizeArg));

	// Patch stdout/stderr write
	// Note: This is risky if CLI uses interactive prompts or complex cursors,
	// but essential for blocking direct stream writes of binary data.
	const originalStdoutWrite = process.stdout.write.bind(process.stdout);
	const originalStderrWrite = process.stderr.write.bind(process.stderr);

	process.stdout.write = (chunk: any, encoding?: any, cb?: any) => {
		if (typeof chunk === 'string') {
			return originalStdoutWrite(sanitizeArg(chunk), encoding, cb);
		}
		return originalStdoutWrite(chunk, encoding, cb);
	};

	process.stderr.write = (chunk: any, encoding?: any, cb?: any) => {
		if (typeof chunk === 'string') {
			return originalStderrWrite(sanitizeArg(chunk), encoding, cb);
		}
		return originalStderrWrite(chunk, encoding, cb);
	};
}


async function main() {
	// Install global output sanitizer immediately
	installOutputSanitizer();

	// Import proxy setup first
	const { setupSystemProxy, setupGlobalAgent } = await import(
		"@/lib/cli/proxy"
	);
	setupSystemProxy();
	await setupGlobalAgent();

	// Parse all arguments (skip node executable and script path)
	const rawArgs = process.argv.slice(2);
	const { positional, options, optionValues } = parseArguments(rawArgs);

	/**
	 * Handle help requests
	 * Supports multiple formats:
	 * - storia --help
	 * - storia help
	 * - storia <command> --help
	 * - storia <command> <subcommand> --help
	 * - storia help <command>
	 * - storia help <command> <subcommand>
	 */
	const isHelpRequest = hasOption(options, "help") || hasOption(options, "h");
	const isHelpCommand = positional.length > 0 && (positional[0] === "help" || positional[0] === "-h" || positional[0] === "--help");
	
	if (isHelpRequest || isHelpCommand || positional.length === 0) {
		if (isHelpCommand) {
			// Format: storia help <command> [subcommand]
			if (positional.length > 1) {
				const command = positional[1];
				const subcommand = positional.length > 2 ? positional[2] : undefined;
				printCommandHelp(command, subcommand);
			} else {
				printUsage();
			}
			process.exit(0);
		} else if (isHelpRequest && positional.length > 0) {
			// Format: storia <command> [subcommand] --help
			const command = positional[0];
			// Try to determine if there's a subcommand by checking if the combination exists in COMMAND_HELPS
			let subcommand: string | undefined = undefined;
			if (positional.length > 1) {
				const possibleSubcommand = positional[1];
				// Check if this is a known subcommand by looking up in COMMAND_HELPS
				const fullCommandKey = `${command} ${possibleSubcommand}`;
				if (COMMAND_HELPS[fullCommandKey]) {
					subcommand = possibleSubcommand;
				}
			}
			printCommandHelp(command, subcommand);
			process.exit(0);
		} else {
			// Format: storia --help or storia (no args)
			printUsage();
			process.exit(positional.length === 0 ? 1 : 0);
		}
	}

	const subcommand = positional[0];

	// Handle 'show' command with subcommands
	if (subcommand === "show") {
		if (positional.length < 2) {
			console.error(
				`ERROR: Missing show subcommand. Usage: storia show <subcommand> <episodeId>`,
			);
			console.error(`Subcommands: script, panels, panel, characters, scenes, locations, items, episode\n`);
			printUsage();
			process.exit(1);
		}

		const showSubcommand = positional[1];
		const episodeId = positional[2];

		if (!episodeId) {
			console.error(
				`ERROR: Missing episodeId. Usage: storia show ${showSubcommand} <episodeId>`,
			);
			console.error(`Example: storia show ${showSubcommand} ep123456\n`);
			printUsage();
			process.exit(1);
		}

		// Import show commands
		const { showScript, showPanels, showPanel, showCharacters, showScenes, showLocations, showItems, showEpisode } = await import(
			"@/lib/cli/commands/show"
		);

		if (showSubcommand === "script") {
			const showBeats = hasOption(options, "beats");
			const json = hasOption(options, "json");
			const output = getOptionValue(optionValues, "output");

			await showScript(episodeId, { showBeats, json, output });
			return;
		} else if (showSubcommand === "panels") {
			const json = hasOption(options, "json");
			const detailed = hasOption(options, "detailed");
			const output = getOptionValue(optionValues, "output");

			await showPanels(episodeId, { json, output, detailed });
			return;
		} else if (showSubcommand === "panel") {
			const indexArg = positional[3];

			if (!indexArg) {
				console.error(`ERROR: Panel index required for "show panel" command`);
				console.error(`Usage: storia show panel <episodeId> <index>`);
				console.error(`Example: storia show panel ${episodeId} 0\n`);
				printUsage();
				process.exit(1);
			}

			// Get panel count for index resolution
			const prisma = (await import("@/lib/infra/db")).default;
			const panelCount = await prisma.panel.count({
				where: { episodeId },
			});

			if (panelCount === 0) {
				console.error(`ERROR: No panels found for episode ${episodeId}`);
				await prisma.$disconnect();
				process.exit(1);
			}

			// Parse indices
			let panelIndices: number[];
			try {
				panelIndices = parseIndexExpression(indexArg, panelCount);
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				console.error(
					`ERROR: Invalid index expression "${indexArg}": ${message}`,
				);
				console.error(`Available panels: 0-${panelCount - 1}`);
				await prisma.$disconnect();
				process.exit(1);
			}

			if (panelIndices.length === 0) {
				console.error(`ERROR: No valid panel indices found in "${indexArg}"`);
				console.error(`Available panels: 0-${panelCount - 1}`);
				await prisma.$disconnect();
				process.exit(1);
			}

			const json = hasOption(options, "json");
			const detailed = hasOption(options, "detailed");
			const output = getOptionValue(optionValues, "output");

			await showPanel(episodeId, panelIndices, { json, output, detailed });
			return;
		} else if (showSubcommand === "characters") {
			const json = hasOption(options, "json");
			const detailed = hasOption(options, "detailed");
			const output = getOptionValue(optionValues, "output");

			await showCharacters(episodeId, { json, output, detailed });
			return;
		} else if (showSubcommand === "scenes") {
			const json = hasOption(options, "json");
			const detailed = hasOption(options, "detailed");
			const output = getOptionValue(optionValues, "output");

			await showScenes(episodeId, { json, output, detailed });
			return;
		} else if (showSubcommand === "locations") {
			const json = hasOption(options, "json");
			const detailed = hasOption(options, "detailed");
			const output = getOptionValue(optionValues, "output");

			await showLocations(episodeId, { json, output, detailed });
			return;
		} else if (showSubcommand === "items") {
			const json = hasOption(options, "json");
			const detailed = hasOption(options, "detailed");
			const output = getOptionValue(optionValues, "output");

			await showItems(episodeId, { json, output, detailed });
			return;
		} else if (showSubcommand === "episode") {
			const json = hasOption(options, "json");
			const output = getOptionValue(optionValues, "output");

			await showEpisode(episodeId, { json, output });
			return;
		} else {
			console.error(`ERROR: Unknown show subcommand "${showSubcommand}"\n`);
			console.error(`Available subcommands: script, panels, panel, characters, scenes, locations, items, episode\n`);
			printUsage();
			process.exit(1);
		}
	}

	// Handle 'characters' command with subcommands
	if (subcommand === "characters") {
		if (positional.length < 2) {
			console.error(
				`ERROR: Missing characters subcommand. Usage: storia characters <subcommand> <episodeId>`,
			);
			console.error(`Subcommands: generate, confirm\n`);
			printUsage();
			process.exit(1);
		}

		const charactersSubcommand = positional[1];
		const episodeId = positional[2];

		if (!episodeId) {
			console.error(
				`ERROR: Missing episodeId. Usage: storia characters ${charactersSubcommand} <episodeId>`,
			);
			console.error(`Example: storia characters ${charactersSubcommand} ep123456\n`);
			printUsage();
			process.exit(1);
		}

		// Import characters commands
		const { runGenerateRefsCommand, runConfirmRefsCommand } = await import(
			"@/lib/cli/commands/characters"
		);

		if (charactersSubcommand === "generate") {
			const wait = hasOption(options, "wait");
			const timeoutStr = getOptionValue(optionValues, "timeout");
			const timeout = timeoutStr ? parseInt(timeoutStr, 10) : 600;
			const autoConfirm = hasOption(options, "auto-confirm");

			if (Number.isNaN(timeout) || timeout <= 0) {
				console.error(`ERROR: Invalid timeout value: ${timeoutStr}`);
				console.error("Timeout must be a positive number of seconds.");
				process.exit(1);
			}

			await runGenerateRefsCommand(episodeId, {
				wait,
				timeout,
				autoConfirm,
			});
			return;
		} else if (charactersSubcommand === "confirm") {
			await runConfirmRefsCommand(episodeId, {});
			return;
		} else {
			console.error(`ERROR: Unknown characters subcommand "${charactersSubcommand}"\n`);
			console.error(`Available subcommands: generate, confirm\n`);
			printUsage();
			process.exit(1);
		}
	}

	// Handle 'scenes' command with subcommands
	if (subcommand === "scenes") {
		if (positional.length < 2) {
			console.error(
				`ERROR: Missing scenes subcommand. Usage: storia scenes <subcommand> <episodeId>`,
			);
			console.error(`Subcommands: generate, confirm\n`);
			printUsage();
			process.exit(1);
		}

		const scenesSubcommand = positional[1];
		const episodeId = positional[2];

		if (!episodeId) {
			console.error(
				`ERROR: Missing episodeId. Usage: storia scenes ${scenesSubcommand} <episodeId>`,
			);
			console.error(`Example: storia scenes ${scenesSubcommand} ep123456\n`);
			printUsage();
			process.exit(1);
		}

		// Import scenes commands
		const { runGenerateRefsCommand, runConfirmRefsCommand } = await import(
			"@/lib/cli/commands/scenes"
		);

		if (scenesSubcommand === "generate") {
			const wait = hasOption(options, "wait");
			const timeoutStr = getOptionValue(optionValues, "timeout");
			const timeout = timeoutStr ? parseInt(timeoutStr, 10) : 600;
			const autoConfirm = hasOption(options, "auto-confirm");

			if (Number.isNaN(timeout) || timeout <= 0) {
				console.error(`ERROR: Invalid timeout value: ${timeoutStr}`);
				console.error("Timeout must be a positive number of seconds.");
				process.exit(1);
			}

			await runGenerateRefsCommand(episodeId, {
				wait,
				timeout,
				autoConfirm,
			});
			return;
		} else if (scenesSubcommand === "confirm") {
			await runConfirmRefsCommand(episodeId, {});
			return;
		} else {
			console.error(`ERROR: Unknown scenes subcommand "${scenesSubcommand}"\n`);
			console.error(`Available subcommands: generate, confirm\n`);
			printUsage();
			process.exit(1);
		}
	}

	// Handle 'locations' command with subcommands
	if (subcommand === "locations") {
		if (positional.length < 2) {
			console.error(
				`ERROR: Missing locations subcommand. Usage: storia locations <subcommand> <episodeId>`,
			);
			console.error(`Subcommands: generate, confirm\n`);
			printUsage();
			process.exit(1);
		}

		const locationsSubcommand = positional[1];
		const episodeId = positional[2];

		if (!episodeId) {
			console.error(
				`ERROR: Missing episodeId. Usage: storia locations ${locationsSubcommand} <episodeId>`,
			);
			console.error(`Example: storia locations ${locationsSubcommand} ep123456\n`);
			printUsage();
			process.exit(1);
		}

		// Import locations commands
		const { runGenerateRefsCommand, runConfirmRefsCommand } = await import(
			"@/lib/cli/commands/locations"
		);

		if (locationsSubcommand === "generate") {
			const wait = hasOption(options, "wait");
			const timeoutStr = getOptionValue(optionValues, "timeout");
			const timeout = timeoutStr ? parseInt(timeoutStr, 10) : 600;
			const autoConfirm = hasOption(options, "auto-confirm");

			if (Number.isNaN(timeout) || timeout <= 0) {
				console.error(`ERROR: Invalid timeout value: ${timeoutStr}`);
				console.error("Timeout must be a positive number of seconds.");
				process.exit(1);
			}

			await runGenerateRefsCommand(episodeId, {
				wait,
				timeout,
				autoConfirm,
			});
			return;
		} else if (locationsSubcommand === "confirm") {
			await runConfirmRefsCommand(episodeId, {});
			return;
		} else {
			console.error(`ERROR: Unknown locations subcommand "${locationsSubcommand}"\n`);
			console.error(`Available subcommands: generate, confirm\n`);
			printUsage();
			process.exit(1);
		}
	}

	// Handle 'items' command with subcommands
	if (subcommand === "items") {
		if (positional.length < 2) {
			console.error(
				`ERROR: Missing items subcommand. Usage: storia items <subcommand> <episodeId>`,
			);
			console.error(`Subcommands: generate, confirm\n`);
			printUsage();
			process.exit(1);
		}

		const itemsSubcommand = positional[1];
		const episodeId = positional[2];

		if (!episodeId) {
			console.error(
				`ERROR: Missing episodeId. Usage: storia items ${itemsSubcommand} <episodeId>`,
			);
			console.error(`Example: storia items ${itemsSubcommand} ep123456\n`);
			printUsage();
			process.exit(1);
		}

		// Import items commands
		const { runGenerateRefsCommand, runConfirmRefsCommand } = await import(
			"@/lib/cli/commands/items"
		);

		if (itemsSubcommand === "generate") {
			const wait = hasOption(options, "wait");
			const timeoutStr = getOptionValue(optionValues, "timeout");
			const timeout = timeoutStr ? parseInt(timeoutStr, 10) : 600;
			const autoConfirm = hasOption(options, "auto-confirm");

			if (Number.isNaN(timeout) || timeout <= 0) {
				console.error(`ERROR: Invalid timeout value: ${timeoutStr}`);
				console.error("Timeout must be a positive number of seconds.");
				process.exit(1);
			}

			await runGenerateRefsCommand(episodeId, {
				wait,
				timeout,
				autoConfirm,
			});
			return;
		} else if (itemsSubcommand === "confirm") {
			await runConfirmRefsCommand(episodeId, {});
			return;
		} else {
			console.error(`ERROR: Unknown items subcommand "${itemsSubcommand}"\n`);
			console.error(`Available subcommands: generate, confirm\n`);
			printUsage();
			process.exit(1);
		}
	}

	// Handle other commands (timeline, export, panel, image, grid, video, models)
	const episodeId = positional[1];

	if (!episodeId && subcommand !== "models") {
		console.error(
			`ERROR: Missing episodeId. Usage: storia ${subcommand} <episodeId>`,
		);
		console.error(`Example: storia ${subcommand} ep123456\n`);
		printUsage();
		process.exit(1);
	}

	// Known commands (excluding 'show' which is handled above)
	const knownCommands = [
		"story",
		"parse",
		"timeline",
		"export",
		"episode-timeline",
		"panel",
		"image",
		"grid",
		"video",
		"models",
	];

	if (!knownCommands.includes(subcommand)) {
		console.error(`ERROR: Unknown command "${subcommand}"\n`);
		printUsage();
		process.exit(1);
	}

	// Import commands
	const { runStoryCommand } = await import("@/lib/cli/commands/story");
	const { runTimelineCommand } = await import("@/lib/cli/commands/timeline");
	const { runExportCommand } = await import("@/lib/cli/commands/export");
	const { runParseCommand } = await import("@/lib/cli/commands/parse");
	const { runPanelCommand } = await import("@/lib/cli/commands/panel");
	const { runModelsCommand } = await import("@/lib/cli/commands/models");

	// Dispatch tool commands first
	if (subcommand === "models") {
		const type = getOptionValue(optionValues, "type");
		const json = hasOption(options, "json");
		const enabled = hasOption(options, "enabled");
		// episodeId is optional for models command, it might be undefined if run as `storia models`
		await runModelsCommand(episodeId, { type, json, enabled });
		return;
	} else if (subcommand === "story") {
		const prompt = getOptionValue(optionValues, "prompt");
		if (!prompt) {
			console.error('ERROR: --prompt is required for story command');
			console.error('Usage: storia story <episodeId> --prompt="your story idea"');
			console.error('Example: storia story ep123456 --prompt="一个关于时间旅行的科幻故事"\n');
			printUsage();
			process.exit(1);
		}

		const genre = getOptionValue(optionValues, "genre");
		const length = getOptionValue(optionValues, "length");
		const representationType = getOptionValue(optionValues, "representation-type");
		const save = !hasOption(options, "no-save");
		const output = getOptionValue(optionValues, "output");
		const json = hasOption(options, "json");

		await runStoryCommand(episodeId, {
			prompt,
			genre,
			length,
			representationType,
			save,
			output,
			json,
		});
		return;
	} else if (subcommand === "parse") {
		const detailLevelStr = getOptionValue(optionValues, "detail-level");
		const detailLevel =
			detailLevelStr && ["low", "medium", "high"].includes(detailLevelStr)
				? (detailLevelStr as "low" | "medium" | "high")
				: "medium";
		const noWait = hasOption(options, "no-wait");
		const wait = !noWait;
		const timeoutStr = getOptionValue(optionValues, "timeout");
		const timeout = timeoutStr ? parseInt(timeoutStr, 10) : 600;

		if (Number.isNaN(timeout) || timeout <= 0) {
			console.error(`ERROR: Invalid timeout value: ${timeoutStr}`);
			console.error("Timeout must be a positive number of seconds.");
			process.exit(1);
		}

		const editingBufferStr = getOptionValue(optionValues, "editing-buffer");
		const editingBuffer = editingBufferStr ? parseFloat(editingBufferStr) : 1.0;

		if (Number.isNaN(editingBuffer) || editingBuffer < 1.0 || editingBuffer > 3.0) {
			console.error(`ERROR: Invalid editing-buffer value: ${editingBufferStr}`);
			console.error("Editing buffer must be between 1.0 and 3.0 (e.g., 2.0 for 2x material).");
			process.exit(1);
		}

		const verbose = hasOption(options, "verbose") || hasOption(options, "v");

		await runParseCommand(episodeId, {
			detailLevel,
			wait,
			timeout,
			editingBuffer,
			verbose,
		});
		return;
	}

	// Parse model args - semantic names only, with --model as fallback
	const genericModelArg = getOptionValue(optionValues, "model");
	const models = {
		image: getOptionValue(optionValues, "image-model") ?? genericModelArg,
		timeline: getOptionValue(optionValues, "timeline-model") ?? genericModelArg,
		grid: getOptionValue(optionValues, "grid-model") ?? genericModelArg,
		video: getOptionValue(optionValues, "video-model") ?? genericModelArg,
	};

	const dryRun = hasOption(options, "dry-run");
	const forceRegenerate =
		hasOption(options, "force") || hasOption(options, "regenerate");
	const stepArg = getOptionValue(optionValues, "step");

	// Dispatch other tool commands
	if (subcommand === "timeline" || subcommand === "episode-timeline") {
		await runTimelineCommand(episodeId, { dryRun, model: models.timeline });
	} else if (subcommand === "export") {
		await runExportCommand(episodeId);
	} else {
		// Handle panel/image/grid/video commands (all require index)
		const isPanelCmd = subcommand === "panel";
		const isImageCmd = subcommand === "image";
		const isGridCmd = subcommand === "grid";
		const isVideoCmd = subcommand === "video";

		if (isPanelCmd || isImageCmd || isGridCmd || isVideoCmd) {
			const indexArg = positional[2];

			if (!indexArg) {
				console.error(
					`ERROR: Panel index required for command "${subcommand}"`,
				);
				console.error(`Usage: storia ${subcommand} <episodeId> <index>`);
				console.error(`Example: storia ${subcommand} ${episodeId} 0\n`);
				printUsage();
				process.exit(1);
			}

			// Get panel count from database to resolve slices
			const prisma = (await import("@/lib/infra/db")).default;
			const panelCount = await prisma.panel.count({
				where: { episodeId },
			});

			if (panelCount === 0) {
				console.error(`ERROR: No panels found for episode ${episodeId}`);
				await prisma.$disconnect();
				process.exit(1);
			}

			// Parse index expression
			let panelIndices: number[];
			try {
				panelIndices = parseIndexExpression(indexArg, panelCount);
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				console.error(
					`ERROR: Invalid index expression "${indexArg}": ${message}`,
				);
				console.error(`Available panels: 0-${panelCount - 1}`);
				await prisma.$disconnect();
				process.exit(1);
			}

			if (panelIndices.length === 0) {
				console.error(`ERROR: No valid panel indices found in "${indexArg}"`);
				console.error(`Available panels: 0-${panelCount - 1}`);
				await prisma.$disconnect();
				process.exit(1);
			}

			// Import logger
			const { info, success, error: logError, progress: progressLog, setVerboseMode, setDebugMode } = await import('@/lib/cli/utils/logger');

			// Check for verbose/debug flags
			const verbose = options.has('verbose') || options.has('v');
			const debug = options.has('debug');
			const logApiCalls = options.has('log-api-calls');
			setVerboseMode(verbose);
			setDebugMode(debug);

			const steps = {
				image: false,
				timeline: false,
				grid: false,
				video: false,
			};

			if (isImageCmd) steps.image = true;
			else if (isGridCmd) steps.grid = true;
			else if (isVideoCmd) steps.video = true;
			else {
				// Panel command
				const s = stepArg === "all" || !stepArg ? "all" : stepArg;
				if (s === "image" || s === "0") steps.image = true;
				else if (s === "timeline" || s === "1") steps.timeline = true;
				else if (s === "grid" || s === "2") steps.grid = true;
				else if (s === "video" || s === "3") steps.video = true;
				else {
					steps.image = true;
					steps.timeline = true;
					steps.grid = true;
					steps.video = true;
				}
			}

			// Auto-include dependencies with --force logic
			if (forceRegenerate) {
				if (steps.grid && !steps.timeline) steps.timeline = true;
				if (steps.video && !steps.timeline) steps.timeline = true;
				if (steps.video && !steps.grid) steps.grid = true;
			}

			// Process each panel
			let successCount = 0;
			const failedIndices: number[] = [];

			// Show initial info only in verbose mode
			if (verbose) {
				const activeSteps = Object.entries(steps).filter(([, v]) => v).map(([k]) => k);
				info(`Episode: ${episodeId}`);
				info(`Steps: ${activeSteps.join(', ')}`);
				if (dryRun) info(`Dry Run: enabled`);
				if (forceRegenerate) info(`Force Regenerate: enabled`);
			}

			// Check for prepend-black-frame option (for grid command or panel command with grid step)
			const prependBlackFrame = (isGridCmd || (isPanelCmd && steps.grid)) && hasOption(options, "prepend-black-frame");

			// Check for layout option (for grid command or panel command with grid step)
			const gridLayout = (isGridCmd || (isPanelCmd && steps.grid)) ? parseLayoutOption(optionValues) : undefined;

			// Parse duration option (for video command or panel command with video step)
			const durationStr = (isVideoCmd || (isPanelCmd && steps.video)) ? getOptionValue(optionValues, "duration") : undefined;
			let duration: number | undefined = undefined;
			if (durationStr) {
				const parsedDuration = parseFloat(durationStr);
				if (Number.isNaN(parsedDuration) || parsedDuration <= 0) {
					console.error(`ERROR: Invalid duration value: ${durationStr}`);
					console.error("Duration must be a positive number of seconds.");
					process.exit(1);
				}
				duration = parsedDuration;
			}

			for (let i = 0; i < panelIndices.length; i++) {
				const panelIndex = panelIndices[i];
				progressLog(i + 1, panelIndices.length, `Panel #${panelIndex}`);

				try {
					await runPanelCommand(episodeId, {
						panelIndex,
						steps,
						forceRegenerate,
						dryRun,
						models,
						verbose,
						debug,
						logApiCalls,
						prependBlackFrame,
						layout: gridLayout,
						duration,
					});
					successCount++;
				} catch (error) {
					const message =
						error instanceof Error ? error.message : String(error);
					logError(`Panel #${panelIndex}: ${message}`);
					failedIndices.push(panelIndex);
					// Continue with next panel
				}
			}

			info('');
			if (failedIndices.length === 0) {
				success(`Completed processing ${successCount} panel(s)`);
			} else {
				const { warn } = await import('@/lib/cli/utils/logger');
				warn(`Completed: ${successCount} succeeded, ${failedIndices.length} failed`);
				info(`Failed panels: ${failedIndices.join(", ")}`);
				process.exit(1);
			}

			await prisma.$disconnect();
		}
	}
}

main().catch(console.error);
