"""
文本处理Agent
使用Deepseek API进行文本优化和处理
"""
import os
import httpx
import logging
from typing import Dict, Any
from agents.a2a_protocol import A2AMessage, A2AResponse

logger = logging.getLogger(__name__)

class TextProcessingAgent:
    """
    文本处理Agent
    支持文本优化、翻译、重写等功能
    """
    
    def __init__(self):
        self.api_key = os.getenv("DEEPSEEK_API_KEY")
        self.api_url = "https://api.deepseek.com/v1/chat/completions"
        
        if not self.api_key:
            logger.warning("DEEPSEEK_API_KEY未设置，文本处理功能将不可用")
        else:
            logger.info(f"[TextAgent] 初始化完成，API URL: {self.api_url}")
            logger.info(f"[TextAgent] API Key已设置: {self.api_key[:10]}...")
    
    async def process(self, message: A2AMessage) -> A2AResponse:
        """
        处理文本任务
        """
        logger.info(f"[TextAgent.process] 开始处理文本任务")
        logger.info(f"  消息ID: {message.message_id}")
        logger.info(f"  指令: {message.instruction}")
        
        try:
            instruction = message.instruction
            text = message.target_data.get("text", "")
            
            if not text:
                logger.error("[TextAgent.process] 文本内容为空")
                raise ValueError("文本内容不能为空")
            
            text_preview = text[:100] if len(text) > 100 else text
            logger.info(f"[TextAgent.process] 文本预览: {text_preview}...")
            logger.info(f"[TextAgent.process] 文本长度: {len(text)} 字符")
            
            # 根据指令选择处理方式
            if "专业化" in instruction or "专业" in instruction or "优化" in instruction:
                logger.info("[TextAgent.process] 使用文本优化模式")
                result_text = await self._optimize_text(text, instruction)
            elif "翻译" in instruction:
                logger.info("[TextAgent.process] 使用翻译模式")
                result_text = await self._translate_text(text, instruction)
            else:
                logger.info("[TextAgent.process] 使用通用文本处理模式")
                result_text = await self._general_text_process(text, instruction)
            
            logger.info(f"[TextAgent.process] 文本处理成功完成，结果长度: {len(result_text)} 字符")
            return A2AResponse(
                message_id=message.message_id,
                success=True,
                data={"text": result_text},
                message="文本处理完成"
            )
        except Exception as e:
            logger.error(f"[TextAgent.process] 处理失败: {str(e)}", exc_info=True)
            return A2AResponse(
                message_id=message.message_id,
                success=False,
                data={},
                error=str(e)
            )
    
    async def _optimize_text(self, text: str, instruction: str) -> str:
        """
        优化文本，使其更专业化
        """
        system_prompt = """你是一个专业的文本优化助手。请根据用户的要求优化文本，使其更加专业、清晰、有条理。保持原意不变，只优化表达方式。"""
        
        user_prompt = f"""请根据以下要求优化文本：

要求：{instruction}

原文：
{text}

请直接返回优化后的文本，不要添加任何解释或说明。"""
        
        return await self._call_llm(system_prompt, user_prompt)
    
    async def _translate_text(self, text: str, instruction: str) -> str:
        """
        翻译文本
        """
        system_prompt = """你是一个专业的翻译助手。请准确、流畅地翻译文本。"""
        
        user_prompt = f"""请翻译以下文本：

{text}

{instruction}"""
        
        return await self._call_llm(system_prompt, user_prompt)
    
    async def _general_text_process(self, text: str, instruction: str) -> str:
        """
        通用文本处理
        """
        system_prompt = """你是一个专业的文本处理助手。请根据用户的要求处理文本。"""
        
        user_prompt = f"""请根据以下要求处理文本：

要求：{instruction}

原文：
{text}

请直接返回处理后的文本，不要添加任何解释或说明。"""
        
        return await self._call_llm(system_prompt, user_prompt)
    
    async def _call_llm(self, system_prompt: str, user_prompt: str) -> str:
        """
        调用Deepseek API
        """
        logger.info(f"[外部API调用] Deepseek - 开始LLM调用")
        logger.info(f"  API URL: {self.api_url}")
        logger.info(f"  模型: deepseek-chat")
        logger.info(f"  System Prompt长度: {len(system_prompt)} 字符")
        logger.info(f"  User Prompt长度: {len(user_prompt)} 字符")
        
        if not self.api_key:
            raise Exception("DEEPSEEK_API_KEY未设置，无法调用API")
        
        import time
        start_time = time.time()
        
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                payload = {
                    "model": "deepseek-chat",
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt}
                    ],
                    "temperature": 0.7,
                    "max_tokens": 2000
                }
                
                headers = {
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json"
                }
                
                logger.info(f"[外部API调用] 发送POST请求到Deepseek...")
                logger.info(f"  请求参数: temperature=0.7, max_tokens=2000")
                
                response = await client.post(
                    self.api_url,
                    json=payload,
                    headers=headers
                )
                
                elapsed_time = time.time() - start_time
                logger.info(f"[外部API调用] 收到响应，状态码: {response.status_code}, 耗时: {elapsed_time:.2f}秒")
                
                if response.status_code != 200:
                    error_text = response.text[:500]  # 限制错误信息长度
                    logger.error(f"[外部API调用] API调用失败")
                    logger.error(f"  状态码: {response.status_code}")
                    logger.error(f"  错误信息: {error_text}")
                    raise Exception(f"API调用失败: {response.status_code} - {error_text}")
                
                result = response.json()
                logger.info(f"[外部API调用] API调用成功")
                logger.info(f"  响应键: {list(result.keys())}")
                
                if "choices" in result and len(result["choices"]) > 0:
                    content = result["choices"][0]["message"]["content"].strip()
                    logger.info(f"[外部API调用] 成功获取LLM响应，长度: {len(content)} 字符")
                    if "usage" in result:
                        usage = result["usage"]
                        logger.info(f"[外部API调用] Token使用情况:")
                        logger.info(f"  prompt_tokens: {usage.get('prompt_tokens', 'N/A')}")
                        logger.info(f"  completion_tokens: {usage.get('completion_tokens', 'N/A')}")
                        logger.info(f"  total_tokens: {usage.get('total_tokens', 'N/A')}")
                    return content
                else:
                    logger.error(f"[外部API调用] API返回格式错误，响应: {result}")
                    raise Exception("API返回格式错误")
        except httpx.TimeoutException:
            logger.error(f"[外部API调用] 请求超时（60秒）")
            raise Exception("API请求超时")
        except Exception as e:
            logger.error(f"[外部API调用] 发生异常: {str(e)}", exc_info=True)
            raise

