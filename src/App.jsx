import { useState, useRef, useCallback } from 'react'
import { UniverSheet } from './UniverSheet'
import { AiPanel } from './AiPanel'
import { Toolbar } from './Toolbar'
import { exportXlsx } from './file-ops'
import './App.css'

// ============================================================
// DeepSeek API 配置
// ============================================================
const API_CONFIG = {
  baseUrl: 'https://api.deepseek.com/anthropic',
  token: import.meta.env.VITE_API_TOKEN,
  model: 'deepseek-v4-flash[1m]',
}

// ============================================================
// 系统提示词
// ============================================================
const SYSTEM_PROMPT = `你是 Univer 电子表格 AI 助手。用工具直接操作表格，用户说自然语言你调用工具完成。

规则：
- 先 get_spreadsheet_context 看当前数据
- 颜色用 hex：#22c55e(绿) #ef4444(红) #3b82f6(蓝) #fbbf24(黄) #1e293b(深灰) #f3f4f6(浅灰)
- 行列索引从 0 开始（第1行=0，A列=0）
- 公式必须以 = 开头：=SUM(B2:B10)
- 用中文回复，简洁`

// ============================================================
// Tool 定义
// ============================================================
const TOOLS = [
  // --- 读取 ---
  {
    name: 'get_spreadsheet_context',
    description: '读取表格区域数据，了解当前内容。每次对话前应调用此工具',
    input_schema: {
      type: 'object',
      properties: {
        range: { type: 'string', description: '如 "A1:D10"，默认 "A1:Z50"' },
      },
    },
  },
  // --- 写入 ---
  {
    name: 'set_cell_values',
    description: '向表格写入二维数组数据',
    input_schema: {
      type: 'object',
      properties: {
        range: { type: 'string', description: '起始格如 "A1"' },
        values: { type: 'array', items: { type: 'array', items: {} }, description: '如 [["姓名","分"],["张三",95]]' },
      },
      required: ['range', 'values'],
    },
  },
  // --- 公式 ---
  {
    name: 'set_formula',
    description: '在单元格设置公式，如 =SUM(B2:B10) 或 =AVERAGE(C2:C8)',
    input_schema: {
      type: 'object',
      properties: {
        cell: { type: 'string', description: '如 "B7"' },
        formula: { type: 'string', description: '如 "=SUM(B2:B6)"' },
      },
      required: ['cell', 'formula'],
    },
  },
  // --- 样式 ---
  {
    name: 'set_cell_style',
    description: '设置字体/颜色/背景/对齐',
    input_schema: {
      type: 'object',
      properties: {
        range: { type: 'string', description: '如 "A1:D1"' },
        fontWeight: { type: 'string', enum: ['bold', 'normal'] },
        fontColor: { type: 'string', description: 'hex 如 #ff0000' },
        backgroundColor: { type: 'string', description: 'hex 如 #22c55e' },
        alignment: { type: 'string', enum: ['left', 'center', 'right'] },
      },
      required: ['range'],
    },
  },
  // --- 条件样式 ---
  {
    name: 'conditionally_style_cells',
    description: '对满足数值条件的单元格设样式',
    input_schema: {
      type: 'object',
      properties: {
        range: { type: 'string' },
        operator: { type: 'string', enum: ['>', '<', '>=', '<=', '=='] },
        threshold: { type: 'number' },
        backgroundColor: { type: 'string' },
        fontColor: { type: 'string' },
      },
      required: ['range', 'operator', 'threshold'],
    },
  },
  // --- 行列操作 ---
  {
    name: 'insert_rows',
    description: '在指定位置插入空行。rowIndex 从0开始',
    input_schema: {
      type: 'object',
      properties: {
        rowIndex: { type: 'number', description: '插入位置行号，0=第一行' },
        count: { type: 'number', description: '插入行数，默认1' },
      },
      required: ['rowIndex'],
    },
  },
  {
    name: 'delete_rows',
    description: '删除指定位置起的行',
    input_schema: {
      type: 'object',
      properties: {
        rowIndex: { type: 'number', description: '起始行号，0=第一行' },
        count: { type: 'number', description: '删除行数，默认1' },
      },
      required: ['rowIndex'],
    },
  },
  {
    name: 'insert_columns',
    description: '在指定位置插入空列',
    input_schema: {
      type: 'object',
      properties: {
        colIndex: { type: 'number', description: '插入位置列号，0=A列' },
        count: { type: 'number', description: '插入列数，默认1' },
      },
      required: ['colIndex'],
    },
  },
  {
    name: 'delete_columns',
    description: '删除指定位置起的列',
    input_schema: {
      type: 'object',
      properties: {
        colIndex: { type: 'number', description: '起始列号，0=A列' },
        count: { type: 'number', description: '删除列数，默认1' },
      },
      required: ['colIndex'],
    },
  },
  // --- 列宽行高 ---
  {
    name: 'set_column_width',
    description: '设置列宽（像素）。通常 80-200 合适',
    input_schema: {
      type: 'object',
      properties: {
        colIndex: { type: 'number', description: '列号，0=A列' },
        width: { type: 'number', description: '宽度 px，如 120' },
      },
      required: ['colIndex', 'width'],
    },
  },
  // --- 合并 ---
  {
    name: 'merge_cells',
    description: '合并单元格区域',
    input_schema: {
      type: 'object',
      properties: {
        range: { type: 'string', description: '如 "A1:C1"' },
      },
      required: ['range'],
    },
  },
  // --- 清空 ---
  {
    name: 'clear_range',
    description: '清空区域数据和样式',
    input_schema: {
      type: 'object',
      properties: {
        range: { type: 'string', description: '如 "A1:D20"' },
      },
      required: ['range'],
    },
  },
  // --- 导出 ---
  {
    name: 'export_xlsx',
    description: '导出当前表格为 .xlsx 文件并下载',
    input_schema: { type: 'object', properties: {} },
  },
]

// ============================================================
// Tool 执行器
// ============================================================
function executeToolCall(toolName, toolInput, univerAPI) {
  const workbook = univerAPI.getActiveWorkbook()
  if (!workbook) throw new Error('工作簿未就绪')
  const sheet = workbook.getActiveSheet()
  if (!sheet) throw new Error('工作表未就绪')

  switch (toolName) {

    // ====== 读取 ======
    case 'get_spreadsheet_context': {
      const rangeStr = toolInput.range || 'A1:Z50'
      const values = sheet.getRange(rangeStr).getValues()
      const nonEmpty = (values || []).filter(r => r && r.some(c => c !== '' && c != null))
      if (!nonEmpty.length) return { data: [], message: '表格为空' }
      return { data: nonEmpty.slice(0, 30), rowCount: nonEmpty.length, message: `共 ${nonEmpty.length} 行` }
    }

    // ====== 写入 ======
    case 'set_cell_values': {
      const { range: rangeStr, values } = toolInput
      const rowCount = values.length
      const colCount = Math.max(...values.map(r => r.length))
      const endCol = numberToCol(colCount - 1)
      const fullRange = sheet.getRange(`${rangeStr}:${endCol}${parseInt(rangeStr.slice(1)) + rowCount - 1}`)
      fullRange.setValues(values)
      return { message: `已写入 ${rowCount} 行 × ${colCount} 列到 ${rangeStr}` }
    }

    // ====== 公式 ======
    case 'set_formula': {
      const { cell, formula } = toolInput
      sheet.getRange(cell).setValue(formula)
      return { message: `${cell} ← ${formula}` }
    }

    // ====== 样式 ======
    case 'set_cell_style': {
      const { range: rangeStr, fontWeight, fontColor, backgroundColor, alignment } = toolInput
      const r = sheet.getRange(rangeStr)
      if (fontWeight) r.setFontWeight(fontWeight)
      if (fontColor) r.setFontColor(fontColor)
      if (backgroundColor) r.setBackgroundColor(backgroundColor)
      if (alignment) r.setHorizontalAlignment(alignment)
      const parts = [fontWeight && `字重=${fontWeight}`, fontColor && `字体=${fontColor}`, backgroundColor && `背景=${backgroundColor}`, alignment && `对齐=${alignment}`].filter(Boolean)
      return { message: `已设 ${rangeStr}: ${parts.join(', ')}` }
    }

    // ====== 条件样式 ======
    case 'conditionally_style_cells': {
      const { range: rangeStr, operator, threshold, backgroundColor, fontColor } = toolInput
      const range = sheet.getRange(rangeStr)
      const data = range.getValues()
      if (!data) return { message: '范围内无数据' }
      const parsed = parseRange(rangeStr)
      if (!parsed) return { message: '无法解析范围' }
      let count = 0
      for (let i = 0; i < data.length; i++) {
        for (let j = 0; j < (data[i] || []).length; j++) {
          const val = Number(data[i][j])
          if (isNaN(val)) continue
          let match = false
          switch (operator) { case '>': match = val > threshold; break; case '<': match = val < threshold; break; case '>=': match = val >= threshold; break; case '<=': match = val <= threshold; break; case '==': match = val === threshold; break }
          if (match) {
            const cell = sheet.getRange(`${numberToCol(parsed.startCol + j)}${parsed.startRow + i + 1}`)
            cell.setBackgroundColor(backgroundColor || '#22c55e')
            cell.setFontColor(fontColor || '#ffffff')
            count++
          }
        }
      }
      return { message: `${count} 个符合条件的单元格已设样式` }
    }

    // ====== 插入行 ======
    case 'insert_rows': {
      const { rowIndex, count = 1 } = toolInput
      sheet.insertRows(rowIndex, count)
      return { message: `已在第 ${rowIndex + 1} 行前插入 ${count} 行` }
    }

    // ====== 删除行 ======
    case 'delete_rows': {
      const { rowIndex, count = 1 } = toolInput
      sheet.deleteRows(rowIndex, count)
      return { message: `已删除第 ${rowIndex + 1} 行起共 ${count} 行` }
    }

    // ====== 插入列 ======
    case 'insert_columns': {
      const { colIndex, count = 1 } = toolInput
      sheet.insertColumns(colIndex, count)
      return { message: `已在 ${numberToCol(colIndex)} 列前插入 ${count} 列` }
    }

    // ====== 删除列 ======
    case 'delete_columns': {
      const { colIndex, count = 1 } = toolInput
      sheet.deleteColumns(colIndex, count)
      return { message: `已删除 ${numberToCol(colIndex)} 列起共 ${count} 列` }
    }

    // ====== 列宽 ======
    case 'set_column_width': {
      const { colIndex, width } = toolInput
      sheet.setColumnWidth(colIndex, width)
      return { message: `${numberToCol(colIndex)} 列宽 → ${width}px` }
    }

    // ====== 合并 ======
    case 'merge_cells': {
      const { range: rangeStr } = toolInput
      sheet.getRange(rangeStr).merge()
      return { message: `已合并 ${rangeStr}` }
    }

    // ====== 清空 ======
    case 'clear_range': {
      const { range: rangeStr } = toolInput
      const parsed = parseRange(rangeStr)
      if (!parsed) return { message: '无法解析范围' }
      const rows = parsed.endRow - parsed.startRow + 1
      const cols = parsed.endCol - parsed.startCol + 1
      const r = sheet.getRange(rangeStr)
      r.setValues(Array(rows).fill(Array(cols).fill('')))
      r.setFontWeight('normal')
      r.setFontColor('#000000')
      r.setBackgroundColor('#ffffff')
      return { message: `已清空 ${rangeStr}` }
    }

    // ====== 导出 ======
    case 'export_xlsx': {
      exportXlsx(univerAPI)
      return { message: '已触发 .xlsx 下载' }
    }

    default:
      throw new Error(`未知工具: ${toolName}`)
  }
}

// ============================================================
// LLM API 调用
// ============================================================
async function callLLM(messages, tools, systemPrompt) {
  const resp = await fetch(`${API_CONFIG.baseUrl}/v1/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_CONFIG.token,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: API_CONFIG.model,
      max_tokens: 2048,
      system: systemPrompt,
      messages: messages.map(m => ({ role: m.role, content: m.content })),
      tools,
    }),
  })

  if (!resp.ok) {
    const errBody = await resp.text().catch(() => '')
    throw new Error(`API ${resp.status}: ${errBody}`)
  }
  return resp.json()
}

// ============================================================
// 主处理
// ============================================================
async function processAiCommand(userMessage, univerAPI, conversationHistory) {
  if (!univerAPI) return '⚠️ 表格尚未加载'

  const messages = [
    ...conversationHistory.filter(m => m.role !== 'system'),
    { role: 'user', content: userMessage },
  ]

  // 自动注入表格上下文
  let contextMsg = ''
  try {
    const ctx = executeToolCall('get_spreadsheet_context', {}, univerAPI)
    contextMsg = ctx.data?.length
      ? `\n[表格数据]\n${JSON.stringify(ctx.data.slice(0, 20))}`
      : '\n[表格为空]'
  } catch { contextMsg = '\n[无法读取表格]' }

  try {
    const result = await callLLM(messages, TOOLS, SYSTEM_PROMPT + contextMsg)
    let responseText = ''

    for (const block of result.content || []) {
      if (block.type === 'text') {
        responseText += block.text
      } else if (block.type === 'tool_use') {
        try {
          const tr = executeToolCall(block.name, block.input, univerAPI)
          responseText += `\n✅ ${tr.message}`
        } catch (e) {
          responseText += `\n❌ ${block.name}: ${e.message}`
        }
      }
    }

    return responseText || '操作完成。'
  } catch (err) {
    console.error('LLM 失败，降级本地:', err)
    return fallbackLocal(userMessage, univerAPI)
  }
}

// ============================================================
// 本地降级
// ============================================================
async function fallbackLocal(message, univerAPI) {
  const msg = message.toLowerCase()
  try {
    if (msg.includes('填入') || msg.includes('示例')) {
      executeToolCall('set_cell_values', { range: 'A1', values: [['产品', '销售额', '数量', '区域'], ['笔记本电脑', 85000, 120, '华北'], ['手机', 62000, 200, '华东'], ['平板', 38000, 85, '华南'], ['耳机', 15000, 500, '华中'], ['显示器', 45000, 60, '华北']] }, univerAPI)
      executeToolCall('set_cell_style', { range: 'A1:D1', fontWeight: 'bold', fontColor: '#38bdf8', backgroundColor: '#1e293b' }, univerAPI)
      return '✅ 已填入销售数据。\n💡 LLM 不可用，本地规则模式。'
    }
    if (msg.includes('标绿') || msg.includes('绿色')) {
      const m = msg.match(/(\d+)/); const t = m ? Number(m[0]) : 90
      return '✅ ' + executeToolCall('conditionally_style_cells', { range: 'A1:D6', operator: '>', threshold: t, backgroundColor: '#22c55e', fontColor: '#ffffff' }, univerAPI).message + '\n💡 本地规则模式。'
    }
    if (msg.includes('清空')) {
      executeToolCall('clear_range', { range: 'A1:D20' }, univerAPI)
      return '✅ 已清空 A1:D20\n💡 本地规则模式。'
    }
    return `🤔 LLM 暂不可用。\n\n本地支持：\n• "填入示例数据"\n• "把大于90的标绿"\n• "清空表格"\n\n检查 API Key 配置恢复 AI 模式。`
  } catch (e) { return `❌ ${e.message}` }
}

// ============================================================
// 工具函数
// ============================================================
function numberToCol(n) { let r = ''; while (n >= 0) { r = String.fromCharCode(65 + (n % 26)) + r; n = Math.floor(n / 26) - 1 } return r }
function colToNumber(c) { let r = 0; for (let i = 0; i < c.length; i++) r = r * 26 + (c.charCodeAt(i) - 64); return r - 1 }
function parseRange(s) { const m = s.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/); if (!m) return null; return { startCol: colToNumber(m[1]), startRow: parseInt(m[2]) - 1, endCol: colToNumber(m[3]), endRow: parseInt(m[4]) - 1 } }

// ============================================================
// App 组件
// ============================================================
export default function App() {
  const [aiMessages, setAiMessages] = useState([{
    role: 'system',
    content: '👋 你好！我是 ChatExcel.js 表格 AI 助手（DeepSeek 驱动）。\n\n🗣️ 随便说，比如：\n• "在A1填入销售表，产品/销售额/数量/区域，8行"\n• "把销售额>50000的标蓝，<10000的标红"\n• "在底下加合计行用SUM公式"\n• "美化表头，合并标题行"\n• "导出为Excel文件"',
  }])
  const [isProcessing, setIsProcessing] = useState(false)
  const univerApiRef = useRef(null)

  const handleUniverReady = useCallback(api => { univerApiRef.current = api }, [])

  const handleSendMessage = useCallback(async message => {
    setAiMessages(prev => [...prev, { role: 'user', content: message }])
    setIsProcessing(true)
    try {
      const history = aiMessages.filter(m => m.role !== 'system')
      const response = await processAiCommand(message, univerApiRef.current, history)
      setAiMessages(prev => [...prev, { role: 'assistant', content: response }])
    } catch (err) {
      setAiMessages(prev => [...prev, { role: 'assistant', content: `❌ ${err.message}` }])
    } finally { setIsProcessing(false) }
  }, [aiMessages])

  return (
    <div className="app-layout">
      <Toolbar univerApiRef={univerApiRef} />
      <div className="app-main">
        <div className="sheet-container"><UniverSheet onReady={handleUniverReady} /></div>
        <div className="ai-panel-container">
          <AiPanel messages={aiMessages} isProcessing={isProcessing} onSend={handleSendMessage} />
        </div>
      </div>
    </div>
  )
}
