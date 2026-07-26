import { useRef } from 'react'
import { importXlsx, exportXlsx } from './file-ops'
import './Toolbar.css'

export function Toolbar({ univerApiRef }) {
  const fileInputRef = useRef(null)

  const handleImport = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const api = univerApiRef.current
    if (!api) {
      alert('表格尚未初始化，请稍候。')
      return
    }

    try {
      const result = await importXlsx(file, api)
      alert(result)
    } catch (err) {
      alert(`导入失败: ${err.message}`)
    } finally {
      // 清空 input 以便重复选同一文件
      e.target.value = ''
    }
  }

  const handleExport = async () => {
    const api = univerApiRef.current
    if (!api) {
      alert('表格尚未初始化，请稍候。')
      return
    }

    try {
      await exportXlsx(api)
    } catch (err) {
      alert(`导出失败: ${err.message}\n\n💡 提示：复杂格式请用 Luckyexcel 桥接库。`)
    }
  }

  return (
    <div className="toolbar">
      {/* Logo */}
      <div className="toolbar-brand">
        <span className="toolbar-logo">📊</span>
        <span className="toolbar-title">ChatExcel.js</span>
        <span className="toolbar-badge">DEMO</span>
      </div>

      {/* 中间提示 */}
      <div className="toolbar-hint">
        <span>💡 右侧面板用自然语言操作表格，或直接点击单元格编辑</span>
      </div>

      {/* 操作按钮 */}
      <div className="toolbar-actions">
        <button className="tb-btn tb-btn-outline" onClick={() => fileInputRef.current?.click()}>
          📥 导入 XLSX
        </button>
        <button className="tb-btn tb-btn-outline" onClick={handleExport}>
          📤 导出 XLSX
        </button>
        <span className="tb-divider" />
        <a
          href="https://docs.univer.ai"
          target="_blank"
          rel="noopener"
          className="tb-btn tb-btn-ghost"
        >
          📖 文档
        </a>
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={handleImport}
          style={{ display: 'none' }}
        />
      </div>
    </div>
  )
}
