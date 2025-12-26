"""
LangGraph Agent Pipeline
模块化的Agent管线实现
"""
import logging
from typing import TypedDict
from langgraph.graph import StateGraph, END

from agents.a2a_protocol import A2AMessage, A2AResponse
from agents.image_agent import ImageProcessingAgent
from agents.text_agent import TextProcessingAgent

logger = logging.getLogger(__name__)

class AgentState(TypedDict, total=False):
    """Agent状态"""
    message: A2AMessage
    result: dict
    error: str | None
    task_type: str  # 任务类型：image_generation, product_search, ocr

class AgentPipeline:
    """
    模块化的Agent管线
    可以轻松添加新的Agent节点
    """
    
    def __init__(self):
        self.image_agent = ImageProcessingAgent()
        self.text_agent = TextProcessingAgent()
        self.graph = self._build_graph()
    
    def _build_graph(self) -> StateGraph:
        """
        构建LangGraph工作流
        """
        workflow = StateGraph(AgentState)
        
        # 添加路由节点
        workflow.add_node("router", self._route_agent)
        
        # 添加处理节点
        workflow.add_node("image_processor", self._process_image)
        workflow.add_node("text_processor", self._process_text)
        
        # 设置入口点
        workflow.set_entry_point("router")
        
        # 添加条件边
        workflow.add_conditional_edges(
            "router",
            self._route_condition,
            {
                "image": "image_processor",
                "text": "text_processor",
            }
        )
        
        # 连接到结束节点
        workflow.add_edge("image_processor", END)
        workflow.add_edge("text_processor", END)
        
        return workflow.compile()
    
    def _route_agent(self, state: AgentState) -> AgentState:
        """
        路由节点：根据target_type选择处理路径
        对于image类型，先进行任务分类
        """
        target_type = state["message"].target_type
        logger.info(f"[路由节点] 路由到: {target_type}处理器")
        
        # 对于image类型，进行任务分类
        if target_type == 'image':
            task_type = self._classify_image_task(state["message"].instruction)
            logger.info(f"[路由节点] 图像任务分类: {task_type}")
            # 将任务类型添加到state中
            state["task_type"] = task_type
        
        return state
    
    def _route_condition(self, state: AgentState) -> str:
        """
        路由条件：根据target_type返回路由
        """
        target_type = state["message"].target_type
        logger.info(f"[路由条件] 目标类型: {target_type}")
        # 将'note'映射到'text'，因为注释节点也是文本处理
        if target_type == 'note':
            return 'text'
        return target_type
    
    def _classify_image_task(self, instruction: str) -> str:
        """
        分类图像任务类型
        返回: 'image_generation', 'product_search', 'ocr'
        """
        instruction_lower = instruction.lower()
        
        # 商品搜索关键词
        product_keywords = ['找', '搜索', '在哪', '有卖', '购买', '商品', '产品', '链接', '网址', 'url']
        if any(keyword in instruction_lower for keyword in product_keywords):
            logger.info(f"[任务分类] 识别为商品搜索任务")
            return 'product_search'
        
        # OCR关键词
        ocr_keywords = ['识别', '提取', '文字', '文本', 'ocr', '读取']
        if any(keyword in instruction_lower for keyword in ocr_keywords):
            logger.info(f"[任务分类] 识别为OCR任务")
            return 'ocr'
        
        # 默认是图生图任务
        logger.info(f"[任务分类] 识别为图生图任务")
        return 'image_generation'
    
    async def _process_image(self, state: AgentState) -> AgentState:
        """
        图像处理节点
        """
        logger.info(f"[图像处理节点] 开始处理图像任务")
        try:
            message = state["message"]
            task_type = state.get("task_type", "image_generation")
            logger.info(f"[图像处理节点] 指令: {message.instruction}")
            logger.info(f"[图像处理节点] 任务类型: {task_type}")
            logger.info(f"[图像处理节点] 调用ImageProcessingAgent.process()")
            result = await self.image_agent.process(message, task_type=task_type)
            logger.info(f"[图像处理节点] 处理完成，成功: {result.success}")
            
            # 如果Agent返回失败，设置error字段
            if not result.success:
                logger.error(f"[图像处理节点] Agent返回失败: {result.error}")
                return {
                    **state,
                    "result": {},
                    "error": result.error or "图像处理失败"
                }
            
            return {
                **state,
                "result": result.data,
                "error": None
            }
        except Exception as e:
            logger.error(f"[图像处理节点] 处理失败: {str(e)}", exc_info=True)
            return {
                **state,
                "result": {},
                "error": str(e)
            }
    
    async def _process_text(self, state: AgentState) -> AgentState:
        """
        文本处理节点
        """
        logger.info(f"[文本处理节点] 开始处理文本任务")
        try:
            message = state["message"]
            logger.info(f"[文本处理节点] 指令: {message.instruction}")
            text_preview = message.target_data.get("text", "")[:50]
            logger.info(f"[文本处理节点] 文本预览: {text_preview}...")
            logger.info(f"[文本处理节点] 调用TextProcessingAgent.process()")
            result = await self.text_agent.process(message)
            logger.info(f"[文本处理节点] 处理完成，成功: {result.success}")
            
            # 如果Agent返回失败，设置error字段
            if not result.success:
                logger.error(f"[文本处理节点] Agent返回失败: {result.error}")
                return {
                    **state,
                    "result": {},
                    "error": result.error or "文本处理失败"
                }
            
            return {
                **state,
                "result": result.data,
                "error": None
            }
        except Exception as e:
            logger.error(f"[文本处理节点] 处理失败: {str(e)}", exc_info=True)
            return {
                **state,
                "result": {},
                "error": str(e)
            }
    
    async def execute(self, message: A2AMessage) -> A2AResponse:
        """
        执行Agent管线
        """
        logger.info(f"[Pipeline.execute] 开始执行Agent管线")
        logger.info(f"  消息ID: {message.message_id}")
        logger.info(f"  目标类型: {message.target_type}")
        
        initial_state: AgentState = {
            "message": message,
            "result": {},
            "error": None
        }
        
        # 运行图
        logger.info(f"[Pipeline.execute] 调用LangGraph执行工作流...")
        final_state = await self.graph.ainvoke(initial_state)
        logger.info(f"[Pipeline.execute] LangGraph执行完成")
        
        if final_state["error"]:
            logger.error(f"[Pipeline.execute] 管线执行失败: {final_state['error']}")
            return A2AResponse(
                message_id=message.message_id,
                success=False,
                data={},
                error=final_state["error"]
            )
        
        logger.info(f"[Pipeline.execute] 管线执行成功")
        logger.info(f"  结果键: {list(final_state['result'].keys())}")
        return A2AResponse(
            message_id=message.message_id,
            success=True,
            data=final_state["result"],
            message="处理完成"
        )

