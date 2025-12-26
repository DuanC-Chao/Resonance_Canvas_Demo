import React, { useState, useRef, useCallback, useEffect } from 'react'
import './Node.css'

function ImageNode({ node, onUpdate, onDelete, onAddAgent, onAgentDrop, isBlurred = false, onConnectStart, onConnectEnd, isConnecting = false, isPPTMode = false, isSelected = false, onToggleSelection }) {
  const [isResizing, setIsResizing] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [resizeStart, setResizeStart] = useState({ x: 0, y: 0, width: 0, height: 0 })
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [maintainAspectRatio, setMaintainAspectRatio] = useState(true)
  const fileInputRef = useRef(null)

  const handleImageClick = () => {
    if (!node.imageUrl) {
      fileInputRef.current?.click()
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader()
      reader.onload = (event) => {
        const img = new Image()
        img.onload = () => {
          const aspectRatio = img.width / img.height
          onUpdate({
            imageUrl: event.target.result,
            aspectRatio,
            width: node.width || 300,
            height: (node.width || 300) / aspectRatio
          })
        }
        img.src = event.target.result
      }
      reader.readAsDataURL(file)
    }
  }

  const handleResizeStart = (e) => {
    e.stopPropagation()
    setIsResizing(true)
    setResizeStart({
      x: e.clientX,
      y: e.clientY,
      width: node.width,
      height: node.height
    })
  }

  const handleDragStart = (e) => {
    if (e.target.closest('.node-controls') || e.target.closest('.resize-handle')) {
      return
    }
    
    // PPT模式下点击节点切换选择状态
    if (isPPTMode && onToggleSelection) {
      e.stopPropagation()
      onToggleSelection()
      return
    }
    
    setIsDragging(true)
    setDragStart({
      x: e.clientX - node.x,
      y: e.clientY - node.y
    })
  }

  const handleDrag = useCallback((e) => {
    if (!isDragging) return
    onUpdate({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    })
  }, [isDragging, dragStart, onUpdate])

  const handleDragEnd = useCallback(() => {
    setIsDragging(false)
  }, [])

  const handleResize = useCallback((e) => {
    if (!isResizing) return
    
    const deltaX = e.clientX - resizeStart.x
    const deltaY = e.clientY - resizeStart.y
    
    let newWidth = resizeStart.width + deltaX
    let newHeight = resizeStart.height + deltaY

    if (maintainAspectRatio && node.aspectRatio) {
      const aspectRatio = node.aspectRatio
      const widthChange = Math.abs(deltaX) > Math.abs(deltaY)
      if (widthChange) {
        newHeight = newWidth / aspectRatio
      } else {
        newWidth = newHeight * aspectRatio
      }
    }

    onUpdate({
      width: Math.max(50, newWidth),
      height: Math.max(50, newHeight)
    })
  }, [isResizing, resizeStart, maintainAspectRatio, node.aspectRatio, onUpdate])

  const handleResizeEnd = useCallback(() => {
    setIsResizing(false)
  }, [])

  React.useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleDrag)
      window.addEventListener('mouseup', handleDragEnd)
      return () => {
        window.removeEventListener('mousemove', handleDrag)
        window.removeEventListener('mouseup', handleDragEnd)
      }
    }
  }, [isDragging, handleDrag, handleDragEnd])

  React.useEffect(() => {
    if (isResizing) {
      window.addEventListener('mousemove', handleResize)
      window.addEventListener('mouseup', handleResizeEnd)
      return () => {
        window.removeEventListener('mousemove', handleResize)
        window.removeEventListener('mouseup', handleResizeEnd)
      }
    }
  }, [isResizing, handleResize, handleResizeEnd])

  const handleContextMenu = (e) => {
    e.preventDefault()
    // 可以在这里添加右键菜单
  }

  // 监听imageUrl变化
  useEffect(() => {
    console.log('[ImageNode] imageUrl变化:', {
      nodeId: node.id,
      hasImageUrl: !!node.imageUrl,
      imageUrlPreview: node.imageUrl?.substring(0, 50) + '...'
    })
  }, [node.imageUrl, node.id])

  const handleDrop = (e) => {
    if (onAgentDrop) {
      onAgentDrop(e, node.id, 'image')
    }
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = 'move'
  }

  return (
    <div
      className={`node image-node ${isSelected ? 'node-selected' : ''}`}
      style={{
        left: node.x,
        top: node.y,
        width: node.width,
        height: node.height,
        zIndex: 10 // Image Node在Agent Node之上，但低于Agent Node的按钮区域（z-index: 20）
      }}
      onMouseDown={handleDragStart}
      onContextMenu={handleContextMenu}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      {node.imageUrl ? (
        <div className="image-wrapper" style={{ position: 'relative', width: '100%', height: '100%' }}>
          <img
            key={`${node.id}-img-${node._updateTimestamp || 0}-${node.imageUrl.length}`} // 使用时间戳和长度确保key唯一
            src={node.imageUrl}
            alt=""
            className={`node-image ${isBlurred ? 'image-blurred' : ''}`}
            draggable={false}
            onLoad={() => {
              console.log('[ImageNode] 图像加载成功:', node.id)
              console.log('[ImageNode] 当前图像URL长度:', node.imageUrl.length)
              console.log('[ImageNode] 图像URL末尾:', node.imageUrl.substring(Math.max(0, node.imageUrl.length - 50)))
            }}
            onError={(e) => {
              console.error('[ImageNode] 图像加载失败:', node.id, e)
              console.error('[ImageNode] 失败的URL长度:', node.imageUrl.length)
              console.error('[ImageNode] 失败的URL前100字符:', node.imageUrl.substring(0, 100))
              console.error('[ImageNode] 失败的URL后100字符:', node.imageUrl.substring(Math.max(0, node.imageUrl.length - 100)))
            }}
          />
          {isBlurred && <div className="image-blur-overlay"></div>}
        </div>
      ) : (
        <div className="image-placeholder" onClick={handleImageClick}>
          <div className="placeholder-icon">🖼️</div>
          <div className="placeholder-text">点击选择图片</div>
        </div>
      )}
      
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      <div className="node-controls">
        <button
          className={`node-button ${isConnecting ? 'node-button-active' : ''}`}
          onClick={() => {
            if (isConnecting && onConnectEnd) {
              onConnectEnd(node.id)
            } else if (onConnectStart) {
              onConnectStart()
            }
          }}
          title={isConnecting ? '点击目标节点完成连接' : '连接节点'}
        >
          🔗
        </button>
        <button
          className="node-button"
          onClick={() => setMaintainAspectRatio(!maintainAspectRatio)}
          title={maintainAspectRatio ? '锁定比例' : '解锁比例'}
        >
          {maintainAspectRatio ? '🔒' : '🔓'}
        </button>
        <button
          className="node-button"
          onClick={onAddAgent}
          title="添加Agent节点"
        >
          🤖
        </button>
        <button
          className="node-button node-button-danger"
          onClick={onDelete}
          title="删除"
        >
          ✕
        </button>
      </div>

      <div
        className="resize-handle"
        onMouseDown={handleResizeStart}
      />
    </div>
  )
}

export default ImageNode

