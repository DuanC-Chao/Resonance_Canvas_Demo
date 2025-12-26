# Resonance Canvas Demo

一个基于React的无限探索画布Demo，支持多种节点类型的拖放和编辑，集成了本地Agent管线功能。

## 功能特性

- 🎨 **无限画布**：支持缩放和平移的无限画布
- 🖼️ **图片节点**：支持拖放、文件选择、调整大小、保持比例
- 📝 **注释节点**：可编辑的文本注释框
- 🤖 **Agent工作节点**：可附加到图片或注释节点上的智能Agent节点
- 🧠 **Agent管线**：基于LangGraph的模块化Agent管线
- 🔄 **A2A协议**：实现Google A2A协议标准，支持Agent间通信

## 项目结构

```
Resonance_Canvas_Demo/
├── src/                    # 前端React代码
│   ├── components/
│   │   ├── Canvas.jsx     # 画布组件
│   │   ├── Toolbar.jsx    # 工具栏
│   │   └── nodes/         # 节点组件
│   └── ...
├── backend/               # 后端API服务
│   ├── agents/           # Agent实现
│   │   ├── pipeline.py   # LangGraph管线
│   │   ├── image_agent.py # 图像处理Agent
│   │   ├── text_agent.py  # 文本处理Agent
│   │   └── a2a_protocol.py # A2A协议实现
│   └── main.py           # FastAPI主服务
└── ...
```

## 安装和运行

### 前端

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

### 后端

```bash
cd backend

# 安装Python依赖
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

### Deepseek API（必需）

1. 访问 https://platform.deepseek.com/
2. 注册账号并获取API Key
3. 在`.env`文件中设置：
   ```
   DEEPSEEK_API_KEY=your_deepseek_api_key_here
   ```

### Stability AI API（图像处理）

1. 访问 https://platform.stability.ai/
2. 注册账号并获取API Key（需要信用卡验证）
3. 在`.env`文件中设置：
   ```
   STABILITY_API_KEY=your_stability_api_key_here
   ```

**替代方案**：如果不想使用Stability AI，可以修改`backend/agents/image_agent.py`使用其他服务：
- Replicate API
- Hugging Face Inference API
- 其他图像生成服务

## 使用说明

### 基本操作

1. **添加图片节点**：从左侧工具栏拖拽图片节点到画布，点击占位符选择图片
2. **调整图片大小**：拖动图片右下角的调整手柄
3. **保持比例**：点击图片节点上的锁图标来切换是否保持宽高比
4. **添加注释节点**：从工具栏拖拽注释节点到画布
5. **拖拽图片**：直接从文件管理器拖拽图片到画布会自动创建图片节点
6. **粘贴图片**：复制图片后，在画布上按 Ctrl+V (或 Cmd+V) 粘贴

### Agent功能

1. **添加Agent节点**：
   - 方式1：从工具栏拖拽Agent节点到图像或注释节点上
   - 方式2：点击图像节点上的机器人图标

2. **图像处理**：
   - 将Agent节点拖到图像节点上
   - 输入指令，例如："给此图像里的人物换一身潮流风格的衣服"
   - 点击"执行"按钮
   - Agent会自动调用图像生成模型处理图像

3. **文本处理**：
   - 将Agent节点拖到注释节点上
   - 输入指令，例如："重新组织此注释里的语言，让其更专业化"
   - 点击"执行"按钮
   - Agent会自动调用LLM优化文本

## 技术栈

### 前端
- React 18
- Vite
- 纯CSS（深色主题）

### 后端
- Python 3.10+
- FastAPI
- LangGraph（Agent管线）
- httpx（HTTP客户端）

## Agent管线架构

### 模块化设计

Agent管线采用模块化设计，可以轻松添加新的处理节点：

1. 在`backend/agents/`目录下创建新的agent文件
2. 在`backend/agents/pipeline.py`中添加新的节点和路由
3. 实现对应的处理逻辑

### A2A协议

所有Agent通信遵循Google A2A协议标准：
- `A2AMessage`：消息格式
- `A2AResponse`：响应格式
- `A2AAgent`：Agent定义

## 开发说明

### 添加新的Agent节点

1. 创建新的agent文件，例如`backend/agents/custom_agent.py`
2. 实现Agent类，继承或参考现有的Agent实现
3. 在`pipeline.py`中添加路由和处理节点
4. 更新前端以支持新的Agent类型（如需要）

### 扩展Agent功能

Agent管线使用LangGraph构建，支持复杂的工作流：
- 条件路由
- 状态管理
- 错误处理
- 并行处理（可扩展）

## 许可证

MIT
