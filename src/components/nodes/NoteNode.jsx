import React, { useState, useRef, useCallback } from 'react'
import './Node.css'

function NoteNode({ node, onUpdate, onDelete, onAgentDrop, onConnectStart, onConnectEnd, isConnecting = false, isPPTMode = false, isSelected = false, onToggleSelection }) {
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const textareaRef = useRef(null)

  const handleMouseDown = (e) => {
    if (e.target === textareaRef.current) return
    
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

  const handleMouseMove = useCallback((e) => {
    if (!isDragging) return
    onUpdate({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    })
  }, [isDragging, dragStart, onUpdate])

  const handleMouseUp = useCallback(() => {
    setIsDragging(false)
  }, [])

  React.useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove)
      window.addEventListener('mouseup', handleMouseUp)
      return () => {
        window.removeEventListener('mousemove', handleMouseMove)
        window.removeEventListener('mouseup', handleMouseUp)
      }
    }
  }, [isDragging, handleMouseMove, handleMouseUp])

  const handleTextChange = (e) => {
    onUpdate({ text: e.target.value })
  }

  const handleDrop = (e) => {
    if (onAgentDrop) {
      onAgentDrop(e, node.id, 'note')
    }
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = 'move'
  }

  return (
    <div
      className={`node note-node ${isSelected ? 'node-selected' : ''}`}
      style={{
        left: node.x,
        top: node.y,
        width: node.width,
        height: node.height
      }}
      onMouseDown={handleMouseDown}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      <div className="node-header">
        <span className="node-title">📝 注释</span>
        <div style={{ display: 'flex', gap: '4px' }}>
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
            className="node-button node-button-danger"
            onClick={onDelete}
            title="删除"
          >
            ✕
          </button>
        </div>
      </div>
      <textarea
        ref={textareaRef}
        className="note-textarea"
        value={node.text}
        onChange={handleTextChange}
        placeholder="输入注释内容..."
      />
    </div>
  )
}

export default NoteNode

