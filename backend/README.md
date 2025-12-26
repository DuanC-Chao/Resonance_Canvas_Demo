# Resonance Canvas Agent Backend

后端API服务，提供Agent管线功能。

## 功能特性

- 🎯 **模块化Agent管线**：基于LangGraph构建，易于扩展
- 🤝 **A2A协议**：实现Google A2A协议标准，支持Agent间通信
- 🖼️ **图像处理**：使用Stable Diffusion进行图像生成和编辑
- 📝 **文本处理**：使用Deepseek进行文本优化和处理

## 安装和运行

```bash
# 安装依赖
pip install -r requirements.txt

# 配置环境变量
cp ../.env.example ../.env
# 编辑.env文件，填入API密钥

# 运行服务
python main.py
# 或使用uvicorn
uvicorn main:app --reload --port 8000
```

## API配置

### Deepseek API

1. 访问 https://platform.deepseek.com/
2. 注册账号并获取API Key
3. 在`.env`文件中设置`DEEPSEEK_API_KEY`

### Stability AI API (Stable Diffusion)

1. 访问 https://platform.stability.ai/
2. 注册账号并获取API Key
3. 在`.env`文件中设置`STABILITY_API_KEY`

**注意**：Stability AI提供免费额度，但需要信用卡验证。

### 替代方案

如果不想使用Stability AI，可以使用以下替代方案：

1. **Replicate**：提供多种图像生成模型
   - API Key获取：https://replicate.com/
   - 设置`REPLICATE_API_KEY`

2. **Hugging Face Inference API**：免费但有限制
   - API Key获取：https://huggingface.co/
   - 设置`HUGGINGFACE_API_KEY`

## API端点

### POST /api/agent/execute

执行Agent任务

**请求体**：
```json
{
  "instruction": "给此图像里的人物换一身潮流风格的衣服",
  "targetType": "image",
  "targetData": {
    "imageUrl": "data:image/png;base64,..."
  }
}
```

**响应**：
```json
{
  "success": true,
  "result": {
    "imageUrl": "data:image/png;base64,..."
  },
  "message": "处理完成"
}
```

## 架构设计

### Agent管线

```
Router → Image Processor / Text Processor → END
```

### 模块化扩展

要添加新的Agent节点：

1. 在`agents/`目录下创建新的agent文件
2. 在`pipeline.py`中添加新的节点和路由
3. 实现对应的处理逻辑

### A2A协议

所有Agent通信遵循A2A协议标准：
- `A2AMessage`：消息格式
- `A2AResponse`：响应格式
- `A2AAgent`：Agent定义

