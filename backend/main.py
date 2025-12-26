from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Literal, Optional
import os
import logging
from datetime import datetime
from dotenv import load_dotenv

from agents.pipeline import AgentPipeline
from agents.a2a_protocol import A2AMessage, A2AResponse

load_dotenv()

# 配置日志
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler('agent_api.log', encoding='utf-8')
    ]
)
logger = logging.getLogger(__name__)

app = FastAPI(title="Resonance Canvas Agent API")

# CORS配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],  # Vite默认端口
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 请求模型
class AgentExecuteRequest(BaseModel):
    instruction: str
    targetType: Literal["image", "note"]
    targetData: dict

# 响应模型
class AgentExecuteResponse(BaseModel):
    success: bool
    result: dict
    message: Optional[str] = None

# 初始化Agent管线
pipeline = AgentPipeline()

@app.post("/api/agent/execute", response_model=AgentExecuteResponse)
async def execute_agent(request: AgentExecuteRequest):
    """
    执行Agent任务
    """
    logger.info("=" * 80)
    logger.info(f"[API请求] 收到Agent执行请求")
    logger.info(f"  指令: {request.instruction}")
    logger.info(f"  目标类型: {request.targetType}")
    logger.info(f"  目标数据: {list(request.targetData.keys())}")
    
    try:
        # 构建A2A消息
        a2a_message = A2AMessage(
            instruction=request.instruction,
            target_type=request.targetType,
            target_data=request.targetData
        )
        
        logger.info(f"[A2A消息] 消息ID: {a2a_message.message_id}")
        logger.info(f"[A2A消息] 时间戳: {a2a_message.timestamp}")
        
        # 执行Agent管线
        logger.info(f"[管线执行] 开始执行Agent管线...")
        result = await pipeline.execute(a2a_message)
        
        logger.info(f"[管线执行] 执行完成")
        logger.info(f"  成功: {result.success}")
        logger.info(f"  消息: {result.message}")
        if result.error:
            logger.error(f"  错误: {result.error}")
        
        if not result.success:
            logger.error(f"[管线执行] Agent执行失败: {result.error}")
            logger.info("=" * 80)
            return AgentExecuteResponse(
                success=False,
                result={},
                message=result.error or "Agent执行失败"
            )
        
        logger.info(f"[API响应] 返回成功结果")
        logger.info("=" * 80)
        
        return AgentExecuteResponse(
            success=True,
            result=result.data,
            message=result.message
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"[API错误] 执行过程中发生异常: {str(e)}", exc_info=True)
        logger.info("=" * 80)
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/health")
async def health_check():
    return {"status": "ok"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

