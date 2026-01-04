#!/bin/bash
# GPTProto Sora2 本地图片测试脚本
# 测试 Official 格式 API 使用本地图片生成视频

# 从 .env 读取 API Key
ENV_FILE="/Users/rodin/Workspace/algovate/Storia/.env"
if [ -f "$ENV_FILE" ]; then
    export $(grep -v '^#' "$ENV_FILE" | grep GPTPROTO_API_KEY | xargs)
fi

if [ -z "$GPTPROTO_API_KEY" ]; then
    echo "❌ 错误: GPTPROTO_API_KEY 未设置"
    exit 1
fi

# 本地图片路径
LOCAL_IMAGE="/Users/rodin/Workspace/algovate/Storia/public/images/panel_cmjybgvwb000y1i14169maevr_1767445766407.png"

if [ ! -f "$LOCAL_IMAGE" ]; then
    echo "❌ 错误: 本地图片不存在: $LOCAL_IMAGE"
    exit 1
fi

echo "=========================================="
echo "GPTProto Sora2 本地图片视频生成测试"
echo "=========================================="
echo "API Key: ${GPTPROTO_API_KEY:0:10}..."
echo "本地图片: $LOCAL_IMAGE"
echo "图片大小: $(ls -lh "$LOCAL_IMAGE" | awk '{print $5}')"
echo ""

# 测试 Official 格式 API (FormData with local file)
echo "📡 使用 Official 格式 API 生成视频..."
echo "   端点: https://gptproto.com/v1/videos"
echo ""

PROMPT="特写镜头。韩立的手臂在雷光下裂开，表皮焦黑脱落，内部露出的骨头竟闪烁着如黄金般的光泽。Camera focuses on Han Li's arm cracking under the thunderlight, charred skin peeling off to reveal golden-glowing bones beneath. Dramatic lighting, cinematic close-up shot."

echo "Prompt: ${PROMPT:0:100}..."
echo ""

RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "https://gptproto.com/v1/videos" \
    -H "Authorization: $GPTPROTO_API_KEY" \
    -F "model=sora-2" \
    -F "prompt=$PROMPT" \
    -F "seconds=4" \
    -F "size=1280x720" \
    -F "input_reference=@$LOCAL_IMAGE;type=image/png")

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | sed '$d')

echo "HTTP 状态码: $HTTP_CODE"
echo "响应内容:"
echo "$BODY" | jq . 2>/dev/null || echo "$BODY"

if [ "$HTTP_CODE" == "200" ]; then
    TASK_ID=$(echo "$BODY" | jq -r '.id')
    STATUS=$(echo "$BODY" | jq -r '.status')
    
    if [ "$TASK_ID" != "null" ] && [ -n "$TASK_ID" ]; then
        echo ""
        echo "✅ 视频生成任务创建成功!"
        echo "   任务 ID: $TASK_ID"
        echo "   状态: $STATUS"
        
        # 轮询检查状态
        echo ""
        echo "📊 开始轮询任务状态 (每 10 秒检查一次，最多 5 分钟)..."
        
        MAX_ATTEMPTS=30
        ATTEMPT=0
        
        while [ $ATTEMPT -lt $MAX_ATTEMPTS ]; do
            sleep 10
            ATTEMPT=$((ATTEMPT + 1))
            
            STATUS_RESPONSE=$(curl -s "https://gptproto.com/v1/videos/$TASK_ID" \
                -H "Authorization: $GPTPROTO_API_KEY")
            
            CURRENT_STATUS=$(echo "$STATUS_RESPONSE" | jq -r '.status')
            PROGRESS=$(echo "$STATUS_RESPONSE" | jq -r '.progress // 0')
            VIDEO_URL=$(echo "$STATUS_RESPONSE" | jq -r '.soraVideoUrl // empty')
            ERROR=$(echo "$STATUS_RESPONSE" | jq -r '.error.message // empty')
            
            echo "   [$ATTEMPT/$MAX_ATTEMPTS] 状态: $CURRENT_STATUS, 进度: $PROGRESS%"
            
            if [ "$CURRENT_STATUS" == "completed" ]; then
                echo ""
                echo "🎉 视频生成完成!"
                echo "   视频 URL: $VIDEO_URL"
                
                # 下载视频
                if [ -n "$VIDEO_URL" ]; then
                    OUTPUT_FILE="/tmp/gptproto_test_video_$(date +%s).mp4"
                    echo ""
                    echo "📥 正在下载视频到: $OUTPUT_FILE"
                    curl -s -o "$OUTPUT_FILE" "$VIDEO_URL"
                    echo "   文件大小: $(ls -lh "$OUTPUT_FILE" | awk '{print $5}')"
                    echo ""
                    echo "   使用 'open $OUTPUT_FILE' 查看视频"
                fi
                break
            elif [ "$CURRENT_STATUS" == "failed" ]; then
                echo ""
                echo "❌ 视频生成失败: $ERROR"
                break
            fi
        done
        
        if [ $ATTEMPT -ge $MAX_ATTEMPTS ]; then
            echo ""
            echo "⏰ 超时：任务仍在处理中，请稍后使用以下命令检查状态："
            echo "   curl -s 'https://gptproto.com/v1/videos/$TASK_ID' -H 'Authorization: $GPTPROTO_API_KEY' | jq ."
        fi
    fi
else
    echo ""
    echo "❌ API 请求失败 (HTTP $HTTP_CODE)"
fi

echo ""
echo "=========================================="
echo "测试完成"
echo "=========================================="
