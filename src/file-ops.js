/**
 * XLSX 导入导出
 * ==============
 * 免费方案：SheetJS (xlsx) 社区版 — 处理单元格数据和基础格式
 * 进阶方案：@flowkscai/luckyexcel — 完整样式/条件格式/公式的导入导出
 *
 * 本文件使用 SheetJS 社区版实现基础导入导出（MIT 协议，完全免费）。
 * 如需保留单元格颜色、边框、条件格式等样式，请安装 luckyexcel。
 */

import * as XLSX from 'xlsx'

/**
 * 导入 XLSX 文件到 Univer
 * @param {File} file — 用户选择的文件
 * @param {FUniver} univerAPI — Univer Facade API
 */
export async function importXlsx(file, univerAPI) {
  // 1. 读取文件
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { type: 'array' })

  // 2. 取第一个 sheet
  const sheetName = workbook.SheetNames[0]
  if (!sheetName) throw new Error('文件中没有工作表')

  const worksheet = workbook.Sheets[sheetName]

  // 3. 转为二维数组
  const data = XLSX.utils.sheet_to_json(worksheet, {
    header: 1,          // 返回二维数组而非对象
    defval: '',         // 空单元格默认值
    blankrows: false,   // 跳过全空行
  })

  if (!data || data.length === 0) throw new Error('工作表为空')

  // 4. 获取 Univer 的活跃工作表
  const activeWorkbook = univerAPI.getActiveWorkbook()
  if (!activeWorkbook) throw new Error('未找到活动工作簿，请刷新页面后重试')
  const sheet = activeWorkbook.getActiveSheet()
  if (!sheet) throw new Error('未找到活动工作表')

  // 5. 计算范围
  const rowCount = data.length
  const colCount = Math.max(...data.map(row => row.length))

  // 6. 清洗 + 补齐数据
  const padded = data.map(row => {
    const arr = (Array.isArray(row) ? [...row] : [row]).map(sanitizeCell)
    while (arr.length < colCount) arr.push('')
    return arr
  })

  // 7. 列号 → A1 标记法（支持 >26 列）
  const endCol = numberToCol(colCount - 1)
  const rangeStr = `A1:${endCol}${rowCount}`

  // 8. 写入 Univer
  const range = sheet.getRange(rangeStr)
  range.setValues(padded)

  return `✅ 成功导入！${rowCount} 行 × ${colCount} 列（工作表: ${sheetName}）`
}

/**
 * 导出 Univer 数据为 XLSX 并下载
 * @param {FUniver} univerAPI
 */
export async function exportXlsx(univerAPI) {
  const workbook = univerAPI.getActiveWorkbook()
  if (!workbook) throw new Error('未找到活动工作簿')
  const sheet = workbook.getActiveSheet()
  if (!sheet) throw new Error('未找到活动工作表')

  // 1. 获取已使用的范围（简化：读取整个可能范围）
  // Univer Facade API 没有直接的 getUsedRange，我们读取较大范围再裁剪
  const range = sheet.getRange('A1:Z200')
  const values = await range.getValues()

  // 2. 裁剪掉尾部空行/空列
  const data = trimEmptyRows(values)

  if (data.length === 0) {
    alert('表格中没有数据，请先填入内容。')
    return
  }

  // 3. 构建 SheetJS workbook
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet(data)
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')

  // 4. 触发下载
  XLSX.writeFile(wb, 'univer-export.xlsx')
}

/**
 * 裁剪二维数组尾部的空行和空列
 */
function trimEmptyRows(data) {
  if (!Array.isArray(data)) return []

  // 找最后非空行
  let lastRow = data.length - 1
  while (lastRow >= 0 && data[lastRow].every(c => c === '' || c == null)) {
    lastRow--
  }
  if (lastRow < 0) return []

  // 找最后非空列
  let lastCol = 0
  for (let i = 0; i <= lastRow; i++) {
    const row = data[i] || []
    for (let j = row.length - 1; j >= 0; j--) {
      if (row[j] !== '' && row[j] != null) {
        lastCol = Math.max(lastCol, j)
        break
      }
    }
  }

  return data.slice(0, lastRow + 1).map(row =>
    (row || []).slice(0, lastCol + 1)
  )
}

// ============================================================
// 工具函数
// ============================================================

/**
 * 清洗单元格值，防止 XLSX 原始对象导致 Univer 渲染崩溃
 */
function sanitizeCell(val) {
  if (val == null) return ''
  if (val instanceof Date) {
    // Date → 日期字符串
    return val.toISOString().slice(0, 10)
  }
  if (typeof val === 'object') return String(val)
  if (typeof val === 'boolean') return val
  if (typeof val === 'number') return val
  if (typeof val === 'string') return val
  return String(val)
}

/**
 * 数字列号 → Excel 列字母（0=A, 1=B, ..., 25=Z, 26=AA, ...）
 */
function numberToCol(n) {
  let result = ''
  while (n >= 0) {
    result = String.fromCharCode(65 + (n % 26)) + result
    n = Math.floor(n / 26) - 1
  }
  return result
}

// ============================================================
// Luckyexcel 进阶方案（保留完整样式）
// ============================================================
//
// 安装：npm install @flowkscai/luckyexcel
//
// 导入（保留样式）：
// import { LuckyExcel } from '@flowkscai/luckyexcel'
// const univerData = await LuckyExcel.transformExcelToUniver(file)
// // 通过 Univer 内部 API 加载 univerData 到当前工作表
//
// 导出（保留样式）：
// const snapshot = univerAPI.getActiveWorkbook().getSnapshot()
// const blob = await LuckyExcel.transformUniverToExcel(snapshot)
// // 触发 blob 下载
//
// 优点：保留边框、字体、颜色、条件格式、公式
// 缺点：多一个依赖，API 可能随 Univer 版本变动
