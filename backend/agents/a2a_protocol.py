"""
Google A2A (Agent-to-Agent) Protocol Implementation
基于Google A2A协议标准实现Agent间通信
"""
from typing import Literal, Dict, Any, Optional
from pydantic import BaseModel
from datetime import datetime
import uuid

class A2AMessage(BaseModel):
    """
    A2A协议消息格式
    """
    message_id: str = None
    timestamp: str = None
    instruction: str
    target_type: Literal["image", "note"]
    target_data: Dict[str, Any]
    context: Optional[Dict[str, Any]] = None
    
    def __init__(self, **data):
        if 'message_id' not in data:
            data['message_id'] = str(uuid.uuid4())
        if 'timestamp' not in data:
            data['timestamp'] = datetime.utcnow().isoformat()
        super().__init__(**data)

class A2AResponse(BaseModel):
    """
    A2A协议响应格式
    """
    message_id: str
    timestamp: str
    success: bool
    data: Dict[str, Any]
    message: Optional[str] = None
    error: Optional[str] = None
    
    def __init__(self, message_id: str, **data):
        if 'timestamp' not in data:
            data['timestamp'] = datetime.utcnow().isoformat()
        super().__init__(message_id=message_id, **data)

class A2AAgent(BaseModel):
    """
    A2A协议Agent定义
    """
    agent_id: str
    agent_type: str
    capabilities: list[str]
    status: Literal["idle", "processing", "error"] = "idle"

