"""
图像处理Agent
使用Stable Diffusion API进行图像生成和处理
"""
import os
import base64
import httpx
import logging
from io import BytesIO
from PIL import Image
from typing import Dict, Any, Tuple
from datetime import datetime
from pathlib import Path
from dotenv import load_dotenv
from agents.a2a_protocol import A2AMessage, A2AResponse

# 加载环境变量（确保在读取IMAGE_TEST之前）
load_dotenv()

logger = logging.getLogger(__name__)

# 图像测试保存目录
IMAGE_TEST_DIR = Path(__file__).parent.parent.parent / "Data" / "Image_test"
IMAGE_TEST_ENABLED = os.getenv("IMAGE_TEST", "false").lower() == "true"

logger.info(f"[ImageAgent] IMAGE_TEST环境变量值: {os.getenv('IMAGE_TEST', '未设置')}")
logger.info(f"[ImageAgent] IMAGE_TEST_ENABLED: {IMAGE_TEST_ENABLED}")

if IMAGE_TEST_ENABLED:
    IMAGE_TEST_DIR.mkdir(parents=True, exist_ok=True)
    logger.info(f"[ImageAgent] 图像测试模式已启用，保存目录: {IMAGE_TEST_DIR}")
else:
    logger.info(f"[ImageAgent] 图像测试模式未启用（IMAGE_TEST=false或未设置）")

# Stability AI SDXL模型允许的尺寸
ALLOWED_DIMENSIONS = [
    (1024, 1024), (1152, 896), (1216, 832), (1344, 768), (1536, 640),
    (640, 1536), (768, 1344), (832, 1216), (896, 1152)
]

class ImageProcessingAgent:
    """
    图像处理Agent
    支持图像生成、编辑等功能
    """
    
    def __init__(self):
        # 使用Stability AI API (Stable Diffusion)
        # 也可以使用其他服务如Replicate、HuggingFace等
        self.api_key = os.getenv("STABILITY_API_KEY")
        self.api_url = "https://api.stability.ai/v1/generation/stable-diffusion-xl-1024-v1-0/image-to-image"
        
        # Deepseek API用于优化Prompt
        self.deepseek_api_key = os.getenv("DEEPSEEK_API_KEY")
        self.deepseek_api_url = "https://api.deepseek.com/v1/chat/completions"
        
        if not self.api_key:
            logger.warning("STABILITY_API_KEY未设置，图像处理功能将不可用")
        else:
            logger.info(f"[ImageAgent] 初始化完成，API URL: {self.api_url}")
            logger.info(f"[ImageAgent] API Key已设置: {self.api_key[:10]}...")
        
        if not self.deepseek_api_key:
            logger.warning("DEEPSEEK_API_KEY未设置，Prompt优化功能将不可用，将直接使用原始指令")
    
    def _resize_image_to_allowed_dimensions(self, image_data: bytes) -> Tuple[bytes, Tuple[int, int]]:
        """
        将图像调整到Stability AI允许的尺寸
        """
        # 打开图像
        img = Image.open(BytesIO(image_data))
        original_size = img.size
        logger.info(f"[图像调整] 原始尺寸: {original_size[0]}x{original_size[1]}")
        
        # 检查是否已经是允许的尺寸
        if original_size in ALLOWED_DIMENSIONS:
            logger.info(f"[图像调整] 图像尺寸已符合要求，无需调整")
            return image_data, original_size
        
        # 找到最接近的允许尺寸（保持宽高比）
        width, height = original_size
        aspect_ratio = width / height
        
        # 选择最接近的允许尺寸
        best_size = None
        min_diff = float('inf')
        
        for allowed_w, allowed_h in ALLOWED_DIMENSIONS:
            allowed_ratio = allowed_w / allowed_h
            # 计算尺寸差异（考虑宽高比）
            diff = abs(aspect_ratio - allowed_ratio) + abs(width - allowed_w) / 1000 + abs(height - allowed_h) / 1000
            if diff < min_diff:
                min_diff = diff
                best_size = (allowed_w, allowed_h)
        
        logger.info(f"[图像调整] 选择目标尺寸: {best_size[0]}x{best_size[1]}")
        
        # 调整图像尺寸（使用高质量重采样）
        resized_img = img.resize(best_size, Image.Resampling.LANCZOS)
        
        # 转换为字节
        output = BytesIO()
        # 确保图像是RGB模式（Stability AI要求）
        if resized_img.mode != 'RGB':
            resized_img = resized_img.convert('RGB')
        resized_img.save(output, format='PNG', quality=95)
        resized_data = output.getvalue()
        
        logger.info(f"[图像调整] 图像调整完成，新尺寸: {best_size[0]}x{best_size[1]}, 大小: {len(resized_data)} bytes")
        
        return resized_data, best_size
    
    async def process(self, message: A2AMessage, task_type: str = "image_generation") -> A2AResponse:
        """
        处理图像任务
        task_type: 'image_generation', 'product_search', 'ocr'
        """
        logger.info(f"[ImageAgent.process] 开始处理图像任务")
        logger.info(f"  消息ID: {message.message_id}")
        logger.info(f"  指令: {message.instruction}")
        logger.info(f"  任务类型: {task_type}")
        
        try:
            instruction = message.instruction
            image_url = message.target_data.get("imageUrl")
            
            if not image_url:
                logger.error("[ImageAgent.process] 图像URL为空")
                raise ValueError("图像URL不能为空")
            
            logger.info(f"[ImageAgent.process] 图像URL类型: {'base64' if image_url.startswith('data:image') else 'URL'}")
            
            # 根据任务类型选择处理方式
            if task_type == "product_search":
                logger.info("[ImageAgent.process] 使用商品搜索模式")
                result = await self._search_products(image_url, instruction, message.message_id)
                return A2AResponse(
                    message_id=message.message_id,
                    success=True,
                    data=result,
                    message="商品搜索完成"
                )
            elif task_type == "ocr":
                logger.info("[ImageAgent.process] 使用OCR模式（暂未实现）")
                return A2AResponse(
                    message_id=message.message_id,
                    success=False,
                    data={},
                    error="OCR功能暂未实现"
                )
            else:  # image_generation
                # 根据指令选择处理方式
                if "换" in instruction or "换装" in instruction or "衣服" in instruction:
                    logger.info("[ImageAgent.process] 使用换装处理模式")
                    result_image = await self._change_clothing(image_url, instruction, message.message_id)
                else:
                    logger.info("[ImageAgent.process] 使用通用图像编辑模式")
                    result_image = await self._general_image_edit(image_url, instruction, message.message_id)
                
                logger.info("[ImageAgent.process] 图像处理成功完成")
                return A2AResponse(
                    message_id=message.message_id,
                    success=True,
                    data={"imageUrl": result_image},
                    message="图像处理完成"
                )
        except Exception as e:
            logger.error(f"[ImageAgent.process] 处理失败: {str(e)}", exc_info=True)
            return A2AResponse(
                message_id=message.message_id,
                success=False,
                data={},
                error=str(e)
            )
    
    async def _change_clothing(self, image_url: str, instruction: str, message_id: str = None) -> str:
        """
        换装功能：使用Stable Diffusion进行图像编辑
        """
        logger.info(f"[外部API调用] Stability AI - 开始图像处理")
        logger.info(f"  API URL: {self.api_url}")
        logger.info(f"  指令: {instruction}")
        
        if not self.api_key:
            raise Exception("STABILITY_API_KEY未设置，无法调用API")
        
        # 将base64图像转换为文件
        original_image_data = None
        if image_url.startswith("data:image"):
            # 提取base64数据
            header, encoded = image_url.split(",", 1)
            image_data = base64.b64decode(encoded)
            original_image_data = image_data  # 保存原始图像数据用于测试
            logger.info(f"[外部API调用] 图像格式: base64, 大小: {len(image_data)} bytes")
        else:
            # 如果是URL，需要下载
            logger.info(f"[外部API调用] 从URL下载图像: {image_url}")
            async with httpx.AsyncClient() as client:
                response = await client.get(image_url)
                image_data = response.content
                original_image_data = image_data  # 保存原始图像数据用于测试
                logger.info(f"[外部API调用] 图像下载完成，大小: {len(image_data)} bytes")
        
        # 保存调整前的原始图像（用于测试对比）
        resized_original_image_data = original_image_data
        
        # 调整图像尺寸到允许的尺寸
        image_data, final_size = self._resize_image_to_allowed_dimensions(image_data)
        logger.info(f"[外部API调用] 图像已调整到允许尺寸: {final_size[0]}x{final_size[1]}")
        
        # 如果尺寸被调整了，更新resized_original_image_data为调整后的图像
        # 这样保存的就是实际发送给API的图像
        resized_original_image_data = image_data
        
        # 优化并翻译Prompt为英文
        optimized_prompt = await self._optimize_prompt(instruction)
        
        # 构建提示词
        prompt = f"{optimized_prompt}, high quality, detailed, professional photography"
        negative_prompt = "blurry, low quality, distorted, deformed"
        logger.info(f"[外部API调用] 原始指令: {instruction}")
        logger.info(f"[外部API调用] 优化后的英文Prompt: {prompt}")
        logger.info(f"[外部API调用] 负面提示词: {negative_prompt}")
        
        # 调用Stability AI API
        # 注意：Stability AI的API格式可能需要根据实际API文档调整
        import time
        start_time = time.time()
        
        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                # Stability AI API使用init_image作为字段名
                # 使用multipart/form-data格式
                files = {
                    "init_image": ("image.png", image_data, "image/png")
                }
                data = {
                    "text_prompts[0][text]": prompt,
                    "text_prompts[0][weight]": "1.0",
                    "text_prompts[1][text]": negative_prompt,
                    "text_prompts[1][weight]": "-1.0",
                    "cfg_scale": 7,
                    "image_strength": 0.35,  # 降低image_strength以产生更明显的变化 (0.35 = 65%新内容，35%原图)
                    "steps": 30,
                    "seed": 0
                }
                headers = {
                    "Authorization": f"Bearer {self.api_key}",
                    "Accept": "application/json"
                }
                
                logger.info(f"[外部API调用] 发送POST请求到Stability AI...")
                logger.info(f"  请求参数: cfg_scale=7, image_strength=0.35, steps=30")
                logger.info(f"  图像字段名: init_image")
                logger.info(f"  提示词: {prompt}")
                logger.info(f"  负面提示词: {negative_prompt}")
                
                response = await client.post(
                    self.api_url,
                    files=files,
                    data=data,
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
                
                # 返回base64编码的图像
                if "artifacts" in result and len(result["artifacts"]) > 0:
                    image_base64 = result["artifacts"][0]["base64"]
                    logger.info(f"[外部API调用] 成功获取处理后的图像，大小: {len(image_base64)} 字符")
                    
                    # 如果启用了图像测试模式，保存图像
                    logger.info(f"[外部API调用] 检查图像测试模式: IMAGE_TEST_ENABLED={IMAGE_TEST_ENABLED}, has_image_data={bool(resized_original_image_data)}, message_id={message_id}")
                    if IMAGE_TEST_ENABLED and resized_original_image_data and message_id:
                        logger.info(f"[外部API调用] 开始保存测试图像...")
                        try:
                            self._save_test_images(resized_original_image_data, image_base64, instruction, message_id)
                            logger.info(f"[外部API调用] 测试图像保存成功")
                        except Exception as e:
                            logger.error(f"[外部API调用] 保存测试图像失败: {str(e)}", exc_info=True)
                    else:
                        logger.info(f"[外部API调用] 跳过图像保存: IMAGE_TEST_ENABLED={IMAGE_TEST_ENABLED}, has_image_data={bool(resized_original_image_data)}, message_id={message_id}")
                    
                    return f"data:image/png;base64,{image_base64}"
                else:
                    logger.error(f"[外部API调用] API返回格式错误，响应: {result}")
                    raise Exception("API返回格式错误")
        except httpx.TimeoutException:
            logger.error(f"[外部API调用] 请求超时（120秒）")
            raise Exception("API请求超时")
        except Exception as e:
            logger.error(f"[外部API调用] 发生异常: {str(e)}", exc_info=True)
            raise
    
    def _save_test_images(self, original_image_data: bytes, result_image_base64: str, instruction: str, message_id: str):
        """
        保存测试图像：原始图像和处理后的图像，用于对比验证
        """
        try:
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            # 清理指令字符串，使其适合作为文件名
            safe_instruction = "".join(c for c in instruction[:50] if c.isalnum() or c in (' ', '-', '_', '，', '。')).strip()
            safe_instruction = safe_instruction.replace(' ', '_').replace('，', '_').replace('。', '_')
            if not safe_instruction:
                safe_instruction = "processed"
            
            short_message_id = message_id[:8] if message_id else "unknown"
            
            # 保存原始图像（调整尺寸后的输入图像）
            original_path = IMAGE_TEST_DIR / f"{timestamp}_{short_message_id}_input.png"
            with open(original_path, 'wb') as f:
                f.write(original_image_data)
            logger.info(f"[图像测试] 保存输入图像: {original_path}")
            logger.info(f"[图像测试] 输入图像大小: {len(original_image_data)} bytes")
            
            # 保存处理后的图像
            result_image_data = base64.b64decode(result_image_base64)
            result_path = IMAGE_TEST_DIR / f"{timestamp}_{short_message_id}_output_{safe_instruction}.png"
            with open(result_path, 'wb') as f:
                f.write(result_image_data)
            logger.info(f"[图像测试] 保存输出图像: {result_path}")
            logger.info(f"[图像测试] 输出图像大小: {len(result_image_data)} bytes")
            
            # 计算图像哈希值用于对比
            import hashlib
            original_hash = hashlib.md5(original_image_data).hexdigest()
            result_hash = hashlib.md5(result_image_data).hexdigest()
            images_are_different = original_hash != result_hash
            
            logger.info(f"[图像测试] 输入图像MD5: {original_hash}")
            logger.info(f"[图像测试] 输出图像MD5: {result_hash}")
            logger.info(f"[图像测试] 图像是否不同: {images_are_different}")
            
            # 保存元数据
            metadata_path = IMAGE_TEST_DIR / f"{timestamp}_{short_message_id}_metadata.txt"
            with open(metadata_path, 'w', encoding='utf-8') as f:
                f.write(f"Message ID: {message_id}\n")
                f.write(f"Timestamp: {timestamp}\n")
                f.write(f"Instruction: {instruction}\n")
                f.write(f"\n=== 图像信息 ===\n")
                f.write(f"Input Image Size: {len(original_image_data)} bytes\n")
                f.write(f"Output Image Size: {len(result_image_data)} bytes\n")
                f.write(f"Input Image MD5: {original_hash}\n")
                f.write(f"Output Image MD5: {result_hash}\n")
                f.write(f"Images Are Different: {images_are_different}\n")
                f.write(f"\n=== 文件路径 ===\n")
                f.write(f"Input Image: {original_path.name}\n")
                f.write(f"Output Image: {result_path.name}\n")
            logger.info(f"[图像测试] 保存元数据: {metadata_path}")
            
            if not images_are_different:
                logger.warning(f"[图像测试] 警告：输入图像和输出图像完全相同！可能API没有正确处理图像。")
            
        except Exception as e:
            logger.error(f"[图像测试] 保存图像时出错: {str(e)}", exc_info=True)
    
    async def _optimize_prompt(self, instruction: str) -> str:
        """
        优化并翻译Prompt为英文
        使用Deepseek API将中文指令转换为优化的英文Prompt
        """
        # 如果没有Deepseek API Key，直接返回原始指令（虽然不理想，但至少不会报错）
        if not self.deepseek_api_key:
            logger.warning(f"[Prompt优化] Deepseek API Key未设置，使用原始指令: {instruction}")
            return instruction
        
        try:
            logger.info(f"[Prompt优化] 开始优化Prompt: {instruction}")
            
            # 构建优化Prompt的请求
            system_prompt = """You are a professional prompt engineer for image generation models. 
Your task is to translate and optimize image generation instructions into high-quality English prompts.

Requirements:
1. Translate the instruction to English accurately
2. Optimize the prompt for Stable Diffusion/Stable Diffusion XL models
3. Use clear, descriptive language that image models understand well
4. Add relevant artistic style keywords if appropriate
5. Keep it concise but descriptive (preferably under 100 words)
6. Do NOT add "high quality", "detailed" or similar generic terms (they will be added separately)
7. Focus on the main subject and action

Return ONLY the optimized English prompt, nothing else."""

            user_prompt = f"Translate and optimize this image generation instruction into an English prompt: {instruction}"
            
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.post(
                    self.deepseek_api_url,
                    json={
                        "model": "deepseek-chat",
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt}
                        ],
                        "temperature": 0.7,
                        "max_tokens": 200
                    },
                    headers={
                        "Authorization": f"Bearer {self.deepseek_api_key}",
                        "Content-Type": "application/json"
                    }
                )
                
                if response.status_code != 200:
                    logger.warning(f"[Prompt优化] API调用失败: {response.status_code}，使用原始指令")
                    return instruction
                
                result = response.json()
                optimized = result.get("choices", [{}])[0].get("message", {}).get("content", "").strip()
                
                if optimized:
                    logger.info(f"[Prompt优化] 优化成功: {instruction} -> {optimized}")
                    return optimized
                else:
                    logger.warning(f"[Prompt优化] 返回结果为空，使用原始指令")
                    return instruction
                    
        except Exception as e:
            logger.error(f"[Prompt优化] 优化失败: {str(e)}，使用原始指令", exc_info=True)
            return instruction
    
    async def _general_image_edit(self, image_url: str, instruction: str, message_id: str = None) -> str:
        """
        通用图像编辑
        """
        # 使用与换装相同的逻辑，但可以调整参数
        return await self._change_clothing(image_url, instruction, message_id)
    
    async def _search_products(self, image_url: str, instruction: str, message_id: str = None) -> dict:
        """
        搜索商品：使用图片搜索商品API
        返回格式: {
            "products": [
                {
                    "url": "商品链接",
                    "title": "商品标题",
                    "price": "价格",
                    "description": "商品描述"
                }
            ],
            "noteText": "格式化后的商品信息文本"
        }
        """
        logger.info(f"[商品搜索] 开始搜索商品")
        logger.info(f"  指令: {instruction}")
        logger.info(f"  消息ID: {message_id}")
        
        # TODO: 集成实际的商品搜索API
        # 这里先返回模拟数据，后续可以集成淘宝/1688/百度等API
        
        # 模拟商品搜索结果
        products = [
            {
                "url": "https://item.taobao.com/item.htm?id=123456789",
                "title": "时尚潮流T恤",
                "price": "¥99.00",
                "description": "高品质纯棉T恤，舒适透气，多色可选"
            },
            {
                "url": "https://item.taobao.com/item.htm?id=987654321",
                "title": "同款T恤 限时特价",
                "price": "¥79.00",
                "description": "相似款式，性价比之选"
            }
        ]
        
        # 格式化商品信息为文本
        note_text = "根据图片搜索到的商品：\n\n"
        for i, product in enumerate(products, 1):
            note_text += f"{i}. {product['title']}\n"
            note_text += f"   价格: {product['price']}\n"
            note_text += f"   描述: {product['description']}\n"
            note_text += f"   链接: {product['url']}\n\n"
        
        logger.info(f"[商品搜索] 搜索完成，找到 {len(products)} 个商品")
        
        return {
            "products": products,
            "noteText": note_text
        }

