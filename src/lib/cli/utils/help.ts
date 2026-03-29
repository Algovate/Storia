import { GridLayoutOption } from "@/lib/image/keyframeGrid";

export const COMMON_OPTIONS = {
    episodeId: "  <episodeId>    剧集 ID",
    index: "  <index>        面板索引（支持 Python 数组语法：0, 0:5, :3, 2:, 0,2,4）",
    model: "  --model=<model>        通用模型（当未指定步骤特定模型时使用）",
    force: "  --force                 强制重新生成，即使数据已存在",
    dryRun: "  --dry-run              模拟执行，不调用 AI 或保存到数据库",
    verbose: "  --verbose, -v          显示详细进度信息",
    debug: "  --debug                显示调试日志（包含 verbose 输出）",
    logApiCalls: "  --log-api-calls        保存 AI API 请求/响应日志到 output/api-logs/ 目录",
} as const;

export interface CommandHelpConfig {
    description: string;
    params?: string[];
    options?: string[];
    examples?: string[];
}

export function buildCommandHelp(command: string, config: CommandHelpConfig): string {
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

export const COMMAND_HELPS: Record<string, CommandHelpConfig> = {
    'extract characters': {
        description: '从剧本/文本中提取角色（独立功能）',
        params: ['<input>'],
        options: [
            '  <input>                剧本文件路径或文本内容',
            '  --json                  以 JSON 格式输出',
            '  --output=<file>         保存结果到文件',
        ],
        examples: [
            'storia extract characters script.txt',
        ],
    },
    'extract locations': {
        description: '从剧本/文本中提取地点（独立功能）',
        params: ['<input>'],
        options: [
            '  <input>                剧本文件路径或文本内容',
            '  --json                  以 JSON 格式输出',
            '  --output=<file>         保存结果到文件',
        ],
        examples: [
            'storia extract locations script.txt',
        ],
    },
    'extract items': {
        description: '从剧本/文本中提取物品/道具（独立功能）',
        params: ['<input>'],
        options: [
            '  <input>                剧本文件路径或文本内容',
            '  --json                  以 JSON 格式输出',
            '  --output=<file>         保存结果到文件',
        ],
        examples: [
            'storia extract items script.txt',
        ],
    },
    'extract all': {
        description: '从剧本/文本中提取所有资源（角色、地点、物品）',
        params: ['<input>'],
        options: [
            '  --json                  以 JSON 格式输出',
            '  --output=<file>         保存结果到文件',
        ],
        examples: [
            'storia extract all script.txt',
        ],
    },
    extract: {
        description: '提取资源命令',
        params: ['<subcommand>', '<input>'],
        options: [],
        examples: [
            'storia extract characters script.txt',
            'storia extract locations script.txt',
            'storia extract items script.txt',
            'storia extract all script.txt',
        ],
    },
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
            'storia video ep123456 0:5 --video-model=seedance-1-5-pro',
            'storia video ep123456 0,2,4 --verbose',
            'storia video ep123456 0 --duration=5 --video-model=seedance-1-0-pro',
            'storia video ep123456 0 --duration=10 --video-model=wan2.6-i2v',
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
            '  --detailed              显示详细信息（show panels/panel）',
            '  --json                  以 JSON 格式输出',
            '  --output=<file>         保存输出到文件',
        ],
        examples: [
            'storia show script ep123456',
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
            '  --editing-buffer=<multiplier>  生成额外素材用于编辑（范围：1.0-3.0，默认：1.0）',
            '  --keep-existing          保留原有角色、场景、物品、地点（默认：清理所有）',
            '  --verbose, -v             显示详细进度信息',
            '  --debug                   显示调试信息（包括完整metadata JSON）',
        ],
        examples: [
            'storia parse ep123456',
            'storia parse ep123456 --detail-level=high --editing-buffer=1.5',
            'storia parse ep123456 --keep-existing',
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

export function printCommandHelp(command: string, subcommand?: string) {
    const commandKey = subcommand ? `${command} ${subcommand}` : command;
    const fullCommand = subcommand ? `${command} ${subcommand}` : command;
    const config = COMMAND_HELPS[commandKey] || COMMAND_HELPS[command];

    if (config) {
        console.log(buildCommandHelp(fullCommand, config));
    } else {
        console.log(`No specific help available for command "${commandKey}".`);
        console.log(`Run "storia --help" for general usage information.`);

        if (!subcommand && (['characters', 'scenes', 'locations', 'items', 'extract'].includes(command))) {
            console.log(`\nAvailable subcommands for "${command}":`);
            if (command === 'extract') {
                console.log(`  ${command} characters <input>  - Extract characters from text/file`);
                console.log(`  ${command} locations <input>   - Extract locations from text/file`);
                console.log(`  ${command} items <input>       - Extract items from text/file`);
                console.log(`  ${command} all <input>         - Extract all resources from text/file`);
            } else {
                console.log(`  ${command} generate <episodeId>  - Generate reference images`);
                console.log(`  ${command} confirm <episodeId>   - Confirm reference images`);
            }
        }
    }
}

export function printUsage() {
    console.log(`
Usage:
  storia <command> <episodeId> [arguments] [options]

查看类命令（只读，不需要 index）:
  show script <episodeId>          Show story summary for the episode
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
  extract <type> <input>           Extract resources (characters/locations/items/all) from script (Independent)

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
  --detailed                       Show detailed information (show panels/panel)

工具类命令选项:
  --prompt="<text>"                 Story idea/prompt (story command only, required)
  --genre=<genre>                  Story genre preference (story command only)
  --length=<short|medium|long>     Story length preference (story command only)
  --no-save                        Don't save to episode, only display (story command only)
  --detail-level=<level>           Detail level for parsing: low, medium, high (parse command only, default: medium)
  --editing-buffer=<multiplier>    Generate extra material for editing (parse command only, range: 1.0-3.0, default: 1.0)

资源管理命令选项:
  --wait                           Wait for task completion (generate commands, default: false)
  --timeout=<seconds>              Timeout in seconds for waiting (generate commands, default: 600)
  --auto-confirm                   Automatically confirm generated reference images (generate commands, requires --wait)
`);
}
