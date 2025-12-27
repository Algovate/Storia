目前公开文档显示，**Gemini 系列（包括 `gemini-2.5-pro-tts`）的 TTS 并不采用传统意义上的"固定音线列表"，而是通过模型本身结合提示（prompt）来灵活生成不同的声音风格与表现方式。**也就是说，你不能像某些传统 TTS 那样选择一个 *固定"音线名称列表"*，而是通过 **提示语 + voiceName + 风格参数** 来控制生成的语音效果。([Google Cloud Documentation][1])

不过常见做法是使用一些**预构建的基础 voiceName** 与**自然语言提示控制风格**结合，生成你想要的角色音线。下面是对这类可用 "音线 / 风格控制方式" 的总结。

---

## ✅ 1. 预构建 voiceName（可指定基础语音）

在 Gemini TTS API 中，可以通过 `voiceConfig.prebuiltVoiceConfig.voice_name` 来选择基础语音：

示例代码中用到的 voiceName：

* **Kore**
* **Puck**
  这些是示例性的 voiceName 名称，用于指定不同的基础音色。([Google AI for Developers][2])

> 提示：voiceName 列表会随平台更新，官方文档会在 **voices 配置页** 中列出所有支持的名字。([Google AI for Developers][2])

---

## ✅ 2. 风格与语音特性通过自然语言提示控制（核心）

特别是在 `gemini-2.5-pro-tts` 这种**高质量可控 TTS 模型**中，语音风格变化是通过**prompt 文本指令**来引导的：

你可以用自然语言提示描述：

* 情绪（愉快 / 沉痛 / 冷静 / 激动）
* 节奏（慢速 / 标准 / 快速）
* 语调（轻柔 / 强调 / 低沉 / 欣喜）
* 角色身份（年轻女性 / 中年男性 / 解说员 / 怪诞角色）

比如提示：

```
Say in a cheerful and enthusiastic tone: "Welcome everyone!"
```

或者：

```
Speak slowly and dramatically: "I waited here... but you never came."
```

这样模型会根据提示控制音线风格。([blog.google][3])

---

## ✅ 3. 多角色 / 多说话人支持

Gemini 2.5 Pro TTS 支持 **多说话人（multi-speaker）对话**，可以在同一文本中设置多个 speaker 并分配不同的音线风格，例如：

```python
speech_config = {
  multi_speaker_voice_config: [
    { "speaker": "Alice", "voiceConfig": { "voice_name": "Kore" } },
    { "speaker": "Bob",   "voiceConfig": { "voice_name": "Puck" } }
  ]
}
```

这可以用于创作**角色对白**。([Google AI for Developers][2])

---

## 📌 可用的 "基础 voiceName / 音线" 示例（目前已知）

> 注意：real-time 具体 voiceName 列表可能因版本与区域不同而变化，基础做法是通过 API 查询或官方 docs。

已在示例代码中出现的 voiceName：

* **Kore** — 示例音线名称
* **Puck** — 示例音线名称

这些名称通常是代表不同角色风格的预构建声音。([Google AI for Developers][2])

如果你通过 Gemini API 查询/控制台实际查询，会看到完整 voiceName 列表（如：`Charon`、`Orus` 等与模型示例关联的名称）。

---

## 📌 总结：Gemini-2.5-Pro-TTS 的音线使用方式

| 控制方式                | 是否需要参数    | 示例                                 |
| ------------------- | --------- | ---------------------------------- |
| **voiceName（基础音色）** | 是         | `"Kore"`, `"Puck"`                 |
| **自然语言风格提示**        | 是         | `"Say it dramatically"`            |
| **情绪/语气指导**         | 通过 prompt | `"in a calm and thoughtful voice"` |
| **多角色对话设置**         | 通过配置      | multi-speaker voiceConfig          |

---

## 🎯 推荐用于 Storia 的 TTS 音线策略

为了满足 **情绪对白 + 多角色表达 + 故事氛围** 的需求，可以组合：

```
{
  "voiceConfig": {
    "prebuiltVoiceConfig": {
      "voice_name": "Kore"
    }
  },
  "prompt": "Speak slowly and seriously: \"I never thought you would come back.\""
}
```

或者多说话人情景：

```
Alice (Kore, cheerful),
Bob   (Puck, somber)
```

---

## 总结

* **Gemini-2.5-Pro-TTS 不固定提供一个长列表的"音线库"**，而是通过 **voiceName + prompt 风格控制** 实现多样化音线表现。([Google Cloud Documentation][4])
* **voiceName** 是基础音色选择点（比如 `Kore`、`Puck` 等示例）。([Google AI for Developers][2])
* **自然语言提示** 是主要的音线/风格控制机制（情绪、语气、速度、腔调等）。([blog.google][3])
* 支持 **单人 + 多说话人对话**场景，非常适合**剧情化对白与角色化 TTS**。([Google AI for Developers][2])


[1]: https://docs.cloud.google.com/text-to-speech/docs/gemini-tts?hl=zh-cn&utm_source=chatgpt.com "Gemini-TTS | Cloud Text-to-Speech | Google Cloud Documentation"
[2]: https://ai.google.dev/gemini-api/docs/speech-generation?utm_source=chatgpt.com "Speech generation (text-to-speech) | Gemini API | Google AI for Developers"
[3]: https://blog.google/technology/developers/gemini-2-5-text-to-speech/?utm_source=chatgpt.com "Gemini 2.5 Text-to-Speech model updates - The Keyword"
[4]: https://docs.cloud.google.com/text-to-speech/docs/gemini-tts?utm_source=chatgpt.com "Gemini-TTS | Cloud Text-to-Speech | Google Cloud Documentation"
