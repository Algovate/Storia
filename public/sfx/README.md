# Sound Effects Library

本目录存放音效文件。详细源码位于 `src/lib/audio/`。

## 快速开始

```bash
# 查看缺失的音效文件
npx tsx scripts/sfx-library-helper.ts missing

# 生成 Freesound CC0 搜索链接
npx tsx scripts/sfx-library-helper.ts generate
```

## 目录结构

```
public/sfx/
├── impact/       # 撞击类
├── environment/  # 环境类
├── foley/        # 拟音类
├── ui/           # UI 类
├── transition/   # 转场类
└── emotion/      # 情绪类
```

## 推荐来源

| 网站 | 授权 |
|------|------|
| [Freesound](https://freesound.org) | CC0/CC-BY |
| [ZapSplat](https://www.zapsplat.com) | 免费（需归属） |
| [Sonniss GDC](https://sonniss.com/gameaudiogdc) | 免费商用 |

## 添加音效

1. 下载 MP3 文件
2. 重命名为 `sfx_xxx.mp3`
3. 放入 `public/sfx/` 或对应分类目录
4. 在 `src/lib/audio/data/sfxData.json` 中添加条目
