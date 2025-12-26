import React from 'react'
import './Toolbar.css'

const NODE_TYPES = {
  IMAGE: 'image',
  NOTE: 'note',
  AGENT: 'agent'
}

function Toolbar({ onDragStart }) {
  const handleDragStart = (e, nodeType) => {
    e.dataTransfer.setData('application/node-type', nodeType)
    e.dataTransfer.effectAllowed = 'move'
  }

  return (
    <div className="toolbar">
      <div className="toolbar-title">工具栏</div>
      <div className="toolbar-items">
        <div
          className="toolbar-item"
          draggable
          onDragStart={(e) => handleDragStart(e, NODE_TYPES.IMAGE)}
        >
          <div className="toolbar-icon">🖼️</div>
          <div className="toolbar-label">图片节点</div>
        </div>
        <div
          className="toolbar-item"
          draggable
          onDragStart={(e) => handleDragStart(e, NODE_TYPES.NOTE)}
        >
          <div className="toolbar-icon">📝</div>
          <div className="toolbar-label">注释节点</div>
        </div>
        <div
          className="toolbar-item"
          draggable
          onDragStart={(e) => handleDragStart(e, NODE_TYPES.AGENT)}
          title="拖放到图像或注释节点上"
        >
          <div className="toolbar-icon">🤖</div>
          <div className="toolbar-label">Agent节点</div>
        </div>
      </div>
    </div>
  )
}

export default Toolbar
export { NODE_TYPES }

