import React, { useState, useEffect } from 'react'
import './Node.css'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

function AgentNode({ node, targetNode, targetType, onUpdate, onExecute, onDelete }) {
  const [isExecuting, setIsExecuting] = useState(false)
  const [error, setError] = useState(null)
  const [isHovered, setIsHovered] = useState(false) // hover状态
  // 从节点数据读取executionState，如果没有则默认为'idle'
  const [executionState, setExecutionState] = useState(node.executionState || 'idle')
  const [originalImageUrl, setOriginalImageUrl] = useState(null) // 保存原始图像URL用于撤回
  const [resultImageUrl, setResultImageUrl] = useState(null) // 保存结果图像URL
  
  // 当节点数据中的executionState变化时，同步本地state
  useEffect(() => {
    if (node.executionState && node.executionState !== executionState) {
      setExecutionState(node.executionState)
    }
  }, [node.executionState, executionState])

  const handleExecute = async () => {
    if (!node.text.trim()) {
      alert('请输入Agent工作指令')
      return
    }

    setIsExecuting(true)
    setError(null)
    setExecutionState('executing')
    onUpdate({ executionState: 'executing' }) // 更新节点状态
    
    // 保存原始图像URL（如果是图像节点）
    if (targetType === 'image' && targetNode.imageUrl) {
      setOriginalImageUrl(targetNode.imageUrl)
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/agent/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          instruction: node.text,
          targetType: targetType,
          targetData: targetType === 'image' 
            ? { imageUrl: targetNode.imageUrl }
            : { text: targetNode.text }
        })
      })

      if (!response.ok) {
        let errorMessage = '执行失败'
        try {
          const errorData = await response.json()
          errorMessage = errorData.detail || errorData.error || errorMessage
        } catch (e) {
          errorMessage = `HTTP错误: ${response.status} ${response.statusText}`
        }
        throw new Error(errorMessage)
      }

      const result = await response.json()
      console.log('Agent执行结果:', result)
      console.log('Agent执行结果详情:', {
        success: result.success,
        hasResult: !!result.result,
        resultKeys: result.result ? Object.keys(result.result) : [],
        hasProducts: !!result.result?.products,
        hasNoteText: !!result.result?.noteText,
        hasImageUrl: !!result.result?.imageUrl
      })
      
      // 检查结果是否成功
      if (!result.success) {
        throw new Error(result.message || result.error || '执行失败')
      }
      
      // 判断任务类型：商品搜索任务立即执行，图生图任务等待查看结果
      const isProductSearch = targetType === 'image' && result.result?.products && result.result?.noteText
      const isImageGeneration = targetType === 'image' && result.result?.imageUrl
      
      if (isProductSearch) {
        // 商品搜索任务：立即创建Note Node和连线
        console.log('[AgentNode] 商品搜索任务，立即创建Note Node')
        if (onExecute) {
          onExecute(result)
        }
        setExecutionState('idle') // 商品搜索完成后回到idle状态
        onUpdate({ executionState: 'idle' })
      } else if (isImageGeneration) {
        // 图生图任务：保存结果，等待查看结果
        setResultImageUrl(result.result.imageUrl)
        setExecutionState('completed')
        onUpdate({ executionState: 'completed' })
        // 不立即调用onExecute，等待用户点击"查看结果"
      } else {
        // 其他任务类型（如文本处理）
        if (onExecute) {
          onExecute(result)
        }
        setExecutionState('idle')
        onUpdate({ executionState: 'idle' })
      }
    } catch (err) {
      setError(err.message)
      setExecutionState('idle')
      onUpdate({ executionState: 'idle' })
      console.error('Agent执行错误:', err)
    } finally {
      setIsExecuting(false)
    }
  }

  const handleViewResult = () => {
    setExecutionState('viewing')
    onUpdate({ executionState: 'viewing' })
    // 通知ImageNode移除毛玻璃效果并显示新图像
    if (targetType === 'image' && resultImageUrl && onExecute) {
      onExecute({ success: true, result: { imageUrl: resultImageUrl } })
    }
  }

  const handleRevert = () => {
    // 撤回：恢复原始图像
    if (targetType === 'image' && originalImageUrl && onExecute) {
      onExecute({ success: true, result: { imageUrl: originalImageUrl } })
    }
    setExecutionState('idle')
    onUpdate({ executionState: 'idle' })
    setResultImageUrl(null)
  }

  const handleRegenerate = () => {
    // 重新生成：使用相同的Prompt
    setResultImageUrl(null)
    setExecutionState('idle')
    onUpdate({ executionState: 'idle' })
    handleExecute()
  }

  const handleComplete = () => {
    // 完成：删除Agent节点
    if (onDelete) {
      onDelete()
    }
  }

  const handleTextChange = (e) => {
    onUpdate({ text: e.target.value })
  }

  // 计算Agent节点的位置，完全包围目标节点
  // Agent Node包住Image Node，按钮区域半透明覆盖在Image Node上方
  const padding = 20
  const promptHeight = 120 // Prompt输入框的高度
  const agentX = targetNode.x - padding
  const agentY = targetNode.y - padding // Agent Node和Image Node顶部对齐
  const agentWidth = targetNode.width + padding * 2
  const agentHeight = targetNode.height + padding * 2 // Agent Node完全包住Image Node

  return (
    <div
      className="node agent-node"
      style={{
        left: agentX,
        top: agentY,
        width: agentWidth,
        height: agentHeight,
        zIndex: targetType === 'image' ? 15 : 10,
        pointerEvents: 'auto' // 允许hover事件
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Agent Node的边框，包住Image Node */}
      {targetType === 'image' && (
        <div 
          className="agent-node-border"
          style={{
            position: 'absolute',
            left: padding,
            top: padding,
            width: targetNode.width,
            height: targetNode.height,
            border: '2px solid rgba(90, 90, 90, 0.8)',
            borderRadius: '8px',
            pointerEvents: 'none',
            zIndex: 5,
            boxShadow: '0 0 0 1px rgba(90, 90, 90, 0.3) inset'
          }}
        />
      )}
      {/* 加载指示器 */}
      {executionState === 'executing' && (
        <div className="agent-loading-indicator" style={{ zIndex: 40 }}>
          <div className="agent-loading-spinner"></div>
          <span className="agent-loading-text">Agent正在为您完成任务，请稍后再来检查</span>
        </div>
      )}
      
      {/* Agent Node的按钮区域，半透明覆盖在Image Node上方，hover时显示 */}
      <div 
        className={`agent-control-panel ${isHovered ? 'agent-control-panel-visible' : 'agent-control-panel-hidden'}`}
        style={{
          position: 'absolute',
          top: padding,
          left: padding,
          right: padding,
          zIndex: 30, // 确保按钮区域在图像节点之上
          pointerEvents: isHovered ? 'auto' : 'none', // hover时才能点击
          backgroundColor: 'rgba(42, 42, 42, 0.85)', // 半透明背景
          backdropFilter: 'blur(8px)',
          borderRadius: '8px',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.3)',
          display: 'flex',
          flexDirection: 'column',
          transition: 'opacity 0.3s ease, transform 0.3s ease'
        }}
      >
        <div className="agent-header" style={{ 
          backgroundColor: 'rgba(51, 51, 51, 0.9)',
          borderRadius: '8px 8px 0 0'
        }}>
          <span className="agent-title">
            🤖 Agent工作节点 ({targetType === 'image' ? '图像' : '注释'})
          </span>
          {executionState === 'idle' && onDelete && (
            <button
              className="node-button node-button-danger"
              onClick={onDelete}
              title="删除"
              style={{ marginLeft: 'auto' }}
            >
              ✕
            </button>
          )}
        </div>
        
        <div className="agent-content" style={{ 
          padding: '12px'
        }}>
        <textarea
          className="agent-textarea"
          value={node.text}
          onChange={handleTextChange}
          placeholder={
            targetType === 'image' 
              ? '输入图像处理指令，例如：给此图像里的人物换一身潮流风格的衣服'
              : '输入文本处理指令，例如：重新组织此注释里的语言，让其更专业化'
          }
          disabled={executionState === 'executing'}
        />
        {error && (
          <div className="agent-error">
            {error}
          </div>
        )}
        
        {/* 按钮区域 */}
        {executionState === 'idle' && (
          <button
            className="agent-execute-button"
            onClick={handleExecute}
            disabled={isExecuting}
          >
            执行
          </button>
        )}
        
        {executionState === 'completed' && (
          <button
            className="agent-execute-button agent-view-button"
            onClick={handleViewResult}
          >
            查看结果
          </button>
        )}
        
        {executionState === 'viewing' && (
          <div className="agent-action-buttons">
            <button
              className="agent-action-button agent-revert-button"
              onClick={handleRevert}
            >
              撤回
            </button>
            <button
              className="agent-action-button agent-regenerate-button"
              onClick={handleRegenerate}
              disabled={isExecuting}
            >
              重新生成
            </button>
            <button
              className="agent-action-button agent-complete-button"
              onClick={handleComplete}
            >
              完成
            </button>
          </div>
        )}
        </div>
      </div>
      
    </div>
  )
}

export default AgentNode
