import React, { useState, useRef, useCallback, useEffect } from 'react'
import ImageNode from './nodes/ImageNode'
import NoteNode from './nodes/NoteNode'
import AgentNode from './nodes/AgentNode'
import { NODE_TYPES } from './Toolbar'
import './Canvas.css'

function Canvas() {
  const [nodes, setNodes] = useState([])
  const [edges, setEdges] = useState([]) // 连线：{ id, from: nodeId, to: nodeId }
  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [connectingFrom, setConnectingFrom] = useState(null) // 正在连接的起始节点ID
  const [isPPTMode, setIsPPTMode] = useState(false) // PPT制作模式
  const [selectedNodeIds, setSelectedNodeIds] = useState(new Set()) // 选中的节点ID集合
  const canvasRef = useRef(null)
  const containerRef = useRef(null)

  // 生成唯一ID
  const generateId = () => `node-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

  // 处理画布拖拽
  const handleMouseDown = useCallback((e) => {
    // 如果点击的是节点，不拖动画布
    if (e.target.closest('.node')) {
      return
    }
    if (e.target === canvasRef.current || e.target === containerRef.current) {
      setIsDragging(true)
      setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y })
    }
  }, [offset])

  const handleMouseMove = useCallback((e) => {
    if (isDragging) {
      setOffset({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
      })
    }
  }, [isDragging, dragStart])

  const handleMouseUp = useCallback(() => {
    setIsDragging(false)
  }, [])

  // 处理画布缩放
  const handleWheel = useCallback((e) => {
    e.preventDefault()
    const delta = e.deltaY > 0 ? 0.9 : 1.1
    const newScale = Math.max(0.1, Math.min(3, scale * delta))
    setScale(newScale)
  }, [scale])

  // 处理从工具栏拖放节点
  const handleDrop = useCallback((e) => {
    e.preventDefault()
    const nodeType = e.dataTransfer.getData('application/node-type')
    if (!nodeType) return

    const rect = canvasRef.current.getBoundingClientRect()
    const x = (e.clientX - rect.left - offset.x) / scale
    const y = (e.clientY - rect.top - offset.y) / scale

    if (nodeType === NODE_TYPES.IMAGE) {
      const newNode = {
        id: generateId(),
        type: NODE_TYPES.IMAGE,
        x,
        y,
        width: 200,
        height: 150,
        imageUrl: null,
        aspectRatio: null
      }
      setNodes(prev => [...prev, newNode])
    } else if (nodeType === NODE_TYPES.NOTE) {
      const newNode = {
        id: generateId(),
        type: NODE_TYPES.NOTE,
        x,
        y,
        width: 250,
        height: 150,
        text: ''
      }
      setNodes(prev => [...prev, newNode])
    }
  }, [offset, scale])

  const handleDragOver = useCallback((e) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }, [])

  // 处理从外部拖拽图片
  const handleExternalDrop = useCallback((e) => {
    e.preventDefault()
    const files = Array.from(e.dataTransfer.files)
    const imageFiles = files.filter(file => file.type.startsWith('image/'))
    
    if (imageFiles.length > 0) {
      const rect = canvasRef.current.getBoundingClientRect()
      imageFiles.forEach((file, index) => {
        const reader = new FileReader()
        reader.onload = (event) => {
          const img = new Image()
          img.onload = () => {
            const aspectRatio = img.width / img.height
            const baseWidth = 300
            const baseHeight = baseWidth / aspectRatio
            
            const newNode = {
              id: generateId(),
              type: NODE_TYPES.IMAGE,
              x: (e.clientX - rect.left - offset.x) / scale + index * 50,
              y: (e.clientY - rect.top - offset.y) / scale + index * 50,
              width: baseWidth,
              height: baseHeight,
              imageUrl: event.target.result,
              aspectRatio
            }
            setNodes(prev => [...prev, newNode])
          }
          img.src = event.target.result
        }
        reader.readAsDataURL(file)
      })
    }
  }, [offset, scale])

  // 处理粘贴图片
  useEffect(() => {
    const handlePaste = (e) => {
      const items = Array.from(e.clipboardData.items)
      const imageItem = items.find(item => item.type.startsWith('image/'))
      
      if (imageItem) {
        e.preventDefault()
        const file = imageItem.getAsFile()
        const reader = new FileReader()
        reader.onload = (event) => {
          const img = new Image()
          img.onload = () => {
            const aspectRatio = img.width / img.height
            const baseWidth = 300
            const baseHeight = baseWidth / aspectRatio
            
            const rect = canvasRef.current.getBoundingClientRect()
            const centerX = (rect.width / 2 - offset.x) / scale
            const centerY = (rect.height / 2 - offset.y) / scale
            
            const newNode = {
              id: generateId(),
              type: NODE_TYPES.IMAGE,
              x: centerX - baseWidth / 2,
              y: centerY - baseHeight / 2,
              width: baseWidth,
              height: baseHeight,
              imageUrl: event.target.result,
              aspectRatio
            }
            setNodes(prev => [...prev, newNode])
          }
          img.src = event.target.result
        }
        reader.readAsDataURL(file)
      }
    }

    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [offset, scale])

  // 更新节点
  const updateNode = useCallback((id, updates) => {
    console.log('[Canvas] updateNode被调用:', { id, updates })
    setNodes(prev => {
      const updated = prev.map(node => {
        if (node.id === id) {
          const newNode = { ...node, ...updates }
          // 如果是更新imageUrl，检查是否真的不同
          if (updates.imageUrl && node.imageUrl) {
            const isDifferent = node.imageUrl !== newNode.imageUrl
            const oldLength = node.imageUrl.length
            const newLength = newNode.imageUrl.length
            console.log('[Canvas] 节点更新 (imageUrl):', {
              id,
              oldLength,
              newLength,
              isDifferent,
              oldImageUrlStart: node.imageUrl.substring(0, 50),
              newImageUrlStart: newNode.imageUrl.substring(0, 50),
              oldImageUrlEnd: node.imageUrl.substring(Math.max(0, oldLength - 50)),
              newImageUrlEnd: newNode.imageUrl.substring(Math.max(0, newLength - 50))
            })
            if (!isDifferent) {
              console.warn('[Canvas] 警告: 新图像URL与旧URL完全相同！')
            }
          } else {
            console.log('[Canvas] 节点更新:', {
              id,
              updates: Object.keys(updates)
            })
          }
          return newNode
        }
        return node
      })
      console.log('[Canvas] 更新后的节点列表长度:', updated.length)
      return updated
    })
  }, [])

  // 删除节点
  const deleteNode = useCallback((id) => {
    setNodes(prev => prev.filter(node => node.id !== id))
  }, [])

  // 添加Agent节点到图片节点或注释节点
  const attachAgentToNode = useCallback((targetNodeId, targetType) => {
    const targetNode = nodes.find(n => n.id === targetNodeId)
    if (!targetNode) return

    // 检查是否已有Agent节点
    if (targetNode.agentNodeId) {
      // 如果已有，更新现有Agent节点
      return
    }

    const agentNode = {
      id: generateId(),
      type: NODE_TYPES.AGENT,
      targetNodeId,
      targetType, // 'image' or 'note'
      text: ''
    }
    
    setNodes(prev => prev.map(node => 
      node.id === targetNodeId 
        ? { ...node, agentNodeId: agentNode.id }
        : node
    ))
    setNodes(prev => [...prev, agentNode])
  }, [nodes])

  // 处理Agent节点拖放到目标节点
  const handleAgentDrop = useCallback((e, targetNodeId, targetType) => {
    e.preventDefault()
    e.stopPropagation()
    const nodeType = e.dataTransfer.getData('application/node-type')
    if (nodeType === NODE_TYPES.AGENT) {
      attachAgentToNode(targetNodeId, targetType)
    }
  }, [attachAgentToNode])

  // 添加Agent节点到图片节点（保留原有功能）
  const addAgentToImage = useCallback((imageNodeId) => {
    attachAgentToNode(imageNodeId, 'image')
  }, [attachAgentToNode])

  // 切换PPT制作模式
  const togglePPTMode = useCallback(() => {
    if (isPPTMode) {
      // 取消选择所有节点
      setSelectedNodeIds(new Set())
      setIsPPTMode(false)
    } else {
      // 进入PPT制作模式
      setIsPPTMode(true)
    }
  }, [isPPTMode])

  // 切换节点选择状态
  const toggleNodeSelection = useCallback((nodeId) => {
    if (!isPPTMode) return
    
    setSelectedNodeIds(prev => {
      const newSet = new Set(prev)
      if (newSet.has(nodeId)) {
        newSet.delete(nodeId)
      } else {
        newSet.add(nodeId)
      }
      return newSet
    })
  }, [isPPTMode])

  return (
    <div 
      className="canvas-container"
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onWheel={handleWheel}
      onDrop={(e) => {
        handleDrop(e)
        handleExternalDrop(e)
      }}
      onDragOver={handleDragOver}
    >
      {/* 一键制作PPT按钮 */}
      <button
        className={`ppt-button ${isPPTMode ? 'ppt-button-active' : ''}`}
        onClick={togglePPTMode}
        title={isPPTMode ? '取消选择所有节点' : '一键制作PPT'}
      >
        📊 {isPPTMode ? '取消选择' : '一键制作PPT'}
      </button>
      <div
        ref={canvasRef}
        className="canvas"
        style={{
          transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
          transformOrigin: '0 0'
        }}
      >
        {/* 渲染连线 */}
        <svg
          className="edges-layer"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            zIndex: 5
          }}
        >
          {edges.map(edge => {
            const fromNode = nodes.find(n => n.id === edge.from)
            const toNode = nodes.find(n => n.id === edge.to)
            if (!fromNode || !toNode) return null
            
            // 计算连线起点和终点（节点中心）
            const fromX = fromNode.x + fromNode.width / 2
            const fromY = fromNode.y + fromNode.height / 2
            const toX = toNode.x + toNode.width / 2
            const toY = toNode.y + toNode.height / 2
            
            return (
              <line
                key={edge.id}
                x1={fromX}
                y1={fromY}
                x2={toX}
                y2={toY}
                stroke="#5a8c69"
                strokeWidth="2"
                markerEnd="url(#arrowhead)"
                opacity={0.6}
              />
            )
          })}
          {/* 箭头标记定义 */}
          <defs>
            <marker
              id="arrowhead"
              markerWidth="10"
              markerHeight="10"
              refX="9"
              refY="3"
              orient="auto"
            >
              <polygon
                points="0 0, 10 3, 0 6"
                fill="#5a8c69"
              />
            </marker>
          </defs>
        </svg>
        
        {nodes.map(node => {
          if (node.type === NODE_TYPES.IMAGE) {
            // 检查是否有执行中的Agent节点关联到此图像节点
            const associatedAgent = nodes.find(n => 
              n.type === NODE_TYPES.AGENT && 
              n.targetNodeId === node.id &&
              n.executionState === 'executing'
            )
            const hasExecutingAgent = !!associatedAgent
            
            return (
              <ImageNode
                key={node.id}
                node={node}
                onUpdate={(updates) => updateNode(node.id, updates)}
                onDelete={() => {
                  deleteNode(node.id)
                  // 删除相关连线
                  setEdges(prev => prev.filter(e => e.from !== node.id && e.to !== node.id))
                  // 从选中列表中移除
                  setSelectedNodeIds(prev => {
                    const newSet = new Set(prev)
                    newSet.delete(node.id)
                    return newSet
                  })
                }}
                onAddAgent={() => addAgentToImage(node.id)}
                onAgentDrop={handleAgentDrop}
                isBlurred={hasExecutingAgent}
                onConnectStart={() => setConnectingFrom(node.id)}
                onConnectEnd={(targetId) => {
                  if (connectingFrom && targetId && connectingFrom !== targetId) {
                    const edgeId = `edge-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
                    setEdges(prev => [...prev, { id: edgeId, from: connectingFrom, to: targetId }])
                  }
                  setConnectingFrom(null)
                }}
                isConnecting={connectingFrom === node.id}
                isPPTMode={isPPTMode}
                isSelected={selectedNodeIds.has(node.id)}
                onToggleSelection={() => toggleNodeSelection(node.id)}
              />
            )
          } else if (node.type === NODE_TYPES.NOTE) {
            return (
              <NoteNode
                key={node.id}
                node={node}
                onUpdate={(updates) => updateNode(node.id, updates)}
                onDelete={() => {
                  deleteNode(node.id)
                  // 删除相关连线
                  setEdges(prev => prev.filter(e => e.from !== node.id && e.to !== node.id))
                  // 从选中列表中移除
                  setSelectedNodeIds(prev => {
                    const newSet = new Set(prev)
                    newSet.delete(node.id)
                    return newSet
                  })
                }}
                onAgentDrop={handleAgentDrop}
                onConnectStart={() => setConnectingFrom(node.id)}
                onConnectEnd={(targetId) => {
                  if (connectingFrom && targetId && connectingFrom !== targetId) {
                    const edgeId = `edge-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
                    setEdges(prev => [...prev, { id: edgeId, from: connectingFrom, to: targetId }])
                  }
                  setConnectingFrom(null)
                }}
                isConnecting={connectingFrom === node.id}
                isPPTMode={isPPTMode}
                isSelected={selectedNodeIds.has(node.id)}
                onToggleSelection={() => toggleNodeSelection(node.id)}
              />
            )
          } else if (node.type === NODE_TYPES.AGENT) {
            const targetNode = nodes.find(n => n.id === node.targetNodeId)
            if (!targetNode) return null
            
            // 保存执行状态到节点数据中，以便ImageNode可以访问
            const agentNodeWithState = {
              ...node,
              executionState: node.executionState || 'idle'
            }
            
            return (
              <AgentNode
                key={node.id}
                node={agentNodeWithState}
                targetNode={targetNode}
                targetType={node.targetType}
                onUpdate={(updates) => {
                  updateNode(node.id, updates)
                }}
                onExecute={(result) => {
                  // 根据targetType更新对应的节点
                  // result格式: { success: true, result: { imageUrl: ... } 或 { text: ... } }
                  const targetNodeId = node.targetNodeId
                  const targetType = node.targetType
                  
                  console.log('[Canvas] onExecute回调被调用', {
                    targetType,
                    targetNodeId,
                    resultSuccess: result.success,
                    hasResult: !!result.result,
                    resultKeys: result.result ? Object.keys(result.result) : [],
                    resultData: result.result
                  })
                  
                  if (result.success && result.result) {
                    // 处理商品搜索结果
                    console.log('[Canvas] 检查商品搜索结果:', {
                      hasProducts: !!result.result.products,
                      hasNoteText: !!result.result.noteText,
                      productsType: typeof result.result.products,
                      noteTextType: typeof result.result.noteText,
                      productsValue: result.result.products,
                      noteTextValue: result.result.noteText?.substring(0, 100)
                    })
                    
                    if (targetType === 'image' && result.result.products && result.result.noteText) {
                      const products = result.result.products
                      const noteText = result.result.noteText
                      
                      // 创建注释节点
                      const noteNodeId = generateId()
                      const targetNode = nodes.find(n => n.id === targetNodeId)
                      const noteNode = {
                        id: noteNodeId,
                        type: NODE_TYPES.NOTE,
                        x: (targetNode?.x || 0) + (targetNode?.width || 200) + 50,
                        y: targetNode?.y || 0,
                        width: 300,
                        height: 200,
                        text: noteText
                      }
                      
                      // 创建连线：从Image Node到Note Node
                      const edgeId = `edge-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
                      const newEdge = {
                        id: edgeId,
                        from: targetNodeId,
                        to: noteNodeId
                      }
                      
                      setNodes(prev => [...prev, noteNode])
                      setEdges(prev => [...prev, newEdge])
                      
                      console.log('[Canvas] 创建商品搜索结果节点和连线:', {
                        noteNodeId,
                        edgeId,
                        from: targetNodeId,
                        to: noteNodeId
                      })
                    } else if (targetType === 'image' && result.result.imageUrl) {
                      const newImageUrl = result.result.imageUrl
                      console.log('[Canvas] 替换图像节点策略:', targetNodeId)
                      console.log('[Canvas] 新图像URL长度:', newImageUrl.length)
                      
                      // 策略：删除旧节点，创建新节点
                      setNodes(prevNodes => {
                        console.log('[Canvas] 当前节点列表长度:', prevNodes.length)
                        console.log('[Canvas] 当前节点ID列表:', prevNodes.map(n => ({ id: n.id, type: n.type })))
                        
                        const oldImageNode = prevNodes.find(n => n.id === targetNodeId)
                        if (!oldImageNode) {
                          console.warn('[Canvas] 找不到旧图像节点:', targetNodeId)
                          return prevNodes
                        }
                        
                        console.log('[Canvas] 找到旧图像节点:', {
                          id: oldImageNode.id,
                          x: oldImageNode.x,
                          y: oldImageNode.y,
                          width: oldImageNode.width,
                          height: oldImageNode.height
                        })
                        
                        // 生成新ID
                        const newId = `node-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
                        
                        // 创建新图像节点
                        const newImageNode = {
                          id: newId,
                          type: NODE_TYPES.IMAGE,
                          x: oldImageNode.x,
                          y: oldImageNode.y,
                          width: oldImageNode.width,
                          height: oldImageNode.height,
                          imageUrl: newImageUrl,
                          aspectRatio: oldImageNode.aspectRatio
                        }
                        
                        console.log('[Canvas] 创建新图像节点:', {
                          id: newImageNode.id,
                          x: newImageNode.x,
                          y: newImageNode.y,
                          width: newImageNode.width,
                          height: newImageNode.height
                        })
                        
                        // 删除旧节点，添加新节点
                        // 同时需要更新Agent节点的targetNodeId和连线
                        const nodesAfterFilter = prevNodes.filter(n => {
                          const shouldKeep = n.id !== targetNodeId
                          if (!shouldKeep) {
                            console.log('[Canvas] 删除节点:', n.id, n.type)
                          }
                          return shouldKeep
                        })
                        
                        console.log('[Canvas] 过滤后节点数量:', nodesAfterFilter.length, '原数量:', prevNodes.length)
                        
                        const updatedNodes = nodesAfterFilter.map(n => {
                          // 如果Agent节点指向旧图像节点，更新为指向新节点
                          if (n.type === NODE_TYPES.AGENT && n.targetNodeId === targetNodeId) {
                            console.log('[Canvas] 更新Agent节点关联:', n.id, '从', targetNodeId, '->', newId)
                            return { ...n, targetNodeId: newId }
                          }
                          return n
                        })
                        
                        // 更新连线：将指向旧节点的连线更新为指向新节点
                        setEdges(prev => prev.map(e => {
                          if (e.from === targetNodeId) {
                            return { ...e, from: newId }
                          }
                          if (e.to === targetNodeId) {
                            return { ...e, to: newId }
                          }
                          return e
                        }))
                        
                        // 添加新图像节点
                        const finalNodes = [...updatedNodes, newImageNode]
                        console.log('[Canvas] 最终节点列表长度:', finalNodes.length)
                        console.log('[Canvas] 最终节点ID列表:', finalNodes.map(n => ({ id: n.id, type: n.type })))
                        
                        // 验证旧节点是否被删除
                        const oldNodeStillExists = finalNodes.find(n => n.id === targetNodeId)
                        if (oldNodeStillExists) {
                          console.error('[Canvas] 错误：旧节点仍然存在！', targetNodeId)
                        } else {
                          console.log('[Canvas] 确认：旧节点已成功删除')
                        }
                        
                        // 验证新节点是否存在
                        const newNodeExists = finalNodes.find(n => n.id === newId)
                        if (newNodeExists) {
                          console.log('[Canvas] 确认：新节点已成功创建')
                        } else {
                          console.error('[Canvas] 错误：新节点未创建！', newId)
                        }
                        
                        return finalNodes
                      })
                    } else if (targetType === 'note' && result.result.text) {
                      const newText = result.result.text
                      console.log('[Canvas] 更新注释节点:', targetNodeId)
                      console.log('[Canvas] 新文本长度:', newText.length)
                      console.log('[Canvas] 新文本前100字符:', newText.substring(0, 100))
                      
                      // 使用setNodes的回调形式确保使用最新的状态
                      setNodes(prevNodes => 
                        prevNodes.map(n => 
                          n.id === targetNodeId 
                            ? { ...n, text: newText }
                            : n
                        )
                      )
                    } else {
                      console.warn('[Canvas] 无法更新节点:', {
                        targetType,
                        hasImageUrl: !!result.result.imageUrl,
                        hasText: !!result.result.text,
                        resultKeys: Object.keys(result.result)
                      })
                    }
                  } else {
                    console.warn('[Canvas] 结果格式不正确:', result)
                  }
                }}
                onDelete={() => {
                  // 删除Agent节点时，清除目标节点的关联
                  const targetNode = nodes.find(n => n.id === node.targetNodeId)
                  if (targetNode) {
                    updateNode(node.targetNodeId, { agentNodeId: null })
                  }
                  deleteNode(node.id)
                }}
              />
            )
          }
          return null
        })}
      </div>
    </div>
  )
}

export default Canvas

