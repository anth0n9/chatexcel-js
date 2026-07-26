/**
 * Univer 核心初始化
 */
import { Univer, LocaleType, Tools } from '@univerjs/core'
import { UniverFormulaEnginePlugin } from '@univerjs/engine-formula'
import { UniverRenderEnginePlugin } from '@univerjs/engine-render'
import { UniverUIPlugin } from '@univerjs/ui'
import { UniverDocsPlugin } from '@univerjs/docs'
import { UniverDocsUIPlugin } from '@univerjs/docs-ui'
import { UniverSheetsPlugin } from '@univerjs/sheets'
import { UniverSheetsUIPlugin } from '@univerjs/sheets-ui'
import { UniverSheetsFormulaPlugin } from '@univerjs/sheets-formula'
import { UniverSheetsNumfmtPlugin } from '@univerjs/sheets-numfmt'
import { UniverSheetsZenEditorPlugin } from '@univerjs/sheets-zen-editor'

import { FUniver } from '@univerjs/core/facade'
import '@univerjs/docs-ui/facade'
import '@univerjs/sheets/facade'
import '@univerjs/ui/facade'
import '@univerjs/sheets-ui/facade'

// 语言包
import zhDesign from '@univerjs/design/lib/locale/zh-CN'
import zhUI from '@univerjs/ui/lib/locale/zh-CN'
import zhDocsUI from '@univerjs/docs-ui/lib/locale/zh-CN'
import zhSheets from '@univerjs/sheets/lib/locale/zh-CN'

// 样式
import '@univerjs/design/lib/index.css'
import '@univerjs/ui/lib/index.css'
import '@univerjs/docs-ui/lib/index.css'
import '@univerjs/sheets-ui/lib/index.css'
import '@univerjs/sheets-zen-editor/lib/index.css'

/**
 * @param {HTMLElement} container
 * @returns {Promise<FUniver>}
 */
export async function initUniver(container) {
  const univer = new Univer()

  // 注册插件
  univer.registerPlugin(UniverRenderEnginePlugin)
  univer.registerPlugin(UniverFormulaEnginePlugin)
  univer.registerPlugin(UniverUIPlugin, {
    container,
    header: true,
    footer: true,
  })
  univer.registerPlugin(UniverDocsPlugin)
  univer.registerPlugin(UniverDocsUIPlugin)
  univer.registerPlugin(UniverSheetsPlugin)
  univer.registerPlugin(UniverSheetsUIPlugin)
  univer.registerPlugin(UniverSheetsFormulaPlugin)
  univer.registerPlugin(UniverSheetsNumfmtPlugin)
  univer.registerPlugin(UniverSheetsZenEditorPlugin)

  // Facade API
  const univerAPI = FUniver.newAPI(univer)

  // 语言包
  univerAPI.loadLocales('zhCN', {
    ...zhDesign,
    ...zhUI,
    ...zhDocsUI,
    ...zhSheets,
  })
  univerAPI.setLocale('zhCN')

  // 创建工作簿（补全必填字段）
  univerAPI.createUniverSheet({
    id: 'default-workbook',
    name: '工作簿1',
    appVersion: '0.25.1',
    locale: LocaleType.ZH_CN,
    sheetOrder: ['sheet-01'],
    styles: {},
    sheets: {
      'sheet-01': {
        id: 'sheet-01',
        name: 'Sheet1',
        tabColor: '',
        hidden: 0,
        freeze: {},
        rowCount: 500,
        columnCount: 26,
        zoomRatio: 1,
        scrollTop: 0,
        scrollLeft: 0,
        defaultColumnWidth: 93,
        defaultRowHeight: 27,
        cellData: {},
      },
    },
    resources: [],
  })

  return univerAPI
}
