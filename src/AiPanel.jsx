import { useState, useRef, useEffect } from 'react'
import './AiPanel.css'

const QUICK_COMMANDS = [
  { label: '📊 填入销售数据', text: '填入销售数据' },
  { label: '🟢 标绿大于90', text: '把大于90的单元格标绿' },
  { label: '📈 计算平均值', text: '计算平均值' },
  { label: '➕ 计算求和', text: '计算求和' },
  { label: '🎨 设置表头', text: '把第一行设为表头加粗' },
  { label: '👀 查看数据', text: '看看有什么数据' },
  { label: '🗑️ 清空表格', text: '清空表格' },
]

export function AiPanel({ messages, isProcessing, onSend }) {
  const [input, setInput] = useState('')
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  // 自动滚动到底部
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSubmit = () => {
    const trimmed = input.trim()
    if (!trimmed || isProcessing) return
    onSend(trimmed)
    setInput('')
    inputRef.current?.focus()
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  return (
    <div className="ai-panel">
      {/* 标题栏 */}
      <div className="ai-panel-header">
        <div className="flex items-center gap-2">
          <span className="ai-icon">🤖</span>
          <span className="ai-title">AI 表格助手</span>
        </div>
        <span className={`ai-status ${isProcessing ? 'processing' : ''}`}>
          {isProcessing ? '处理中...' : '就绪'}
        </span>
      </div>

      {/* 消息列表 */}
      <div className="ai-messages">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`ai-message ${msg.role === 'user'
              ? 'ai-message-user'
              : msg.role === 'system'
                ? 'ai-message-system'
                : 'ai-message-assistant'
              }`}
          >
            <div className="ai-message-content">{msg.content}</div>
          </div>
        ))}
        {isProcessing && (
          <div className="ai-message ai-message-assistant">
            <div className="ai-typing">
              <span className="ai-typing-dot" />
              <span className="ai-typing-dot" />
              <span className="ai-typing-dot" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* 快捷命令 */}
      <div className="ai-quick-commands">
        {QUICK_COMMANDS.map(cmd => (
          <button
            key={cmd.text}
            className="ai-quick-btn"
            onClick={() => onSend(cmd.text)}
            disabled={isProcessing}
            title={cmd.text}
          >
            {cmd.label}
          </button>
        ))}
      </div>

      {/* 输入框 */}
      <div className="ai-input-area">
        <textarea
          ref={inputRef}
          className="ai-input"
          placeholder="输入自然语言指令...（Enter 发送）"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={2}
          disabled={isProcessing}
        />
        <button
          className="ai-send-btn"
          onClick={handleSubmit}
          disabled={isProcessing || !input.trim()}
        >
          {isProcessing ? '⏳' : '➤'}
        </button>
      </div>
    </div>
  )
}
