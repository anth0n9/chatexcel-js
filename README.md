# ChatExcel.js

> 🗣️ AI 驱动的纯前端电子表格 — 用自然语言操控表格，零服务端依赖

## 🚀 快速启动

```bash
cd tailwind/univer-demo
npm install
npm run dev
```

浏览器打开 `http://localhost:5173` 即可看到：

```
┌──────────────────────────────────────────────────┐
│  📊 Univer + AI Agent                    [导入][导出] │
├────────────────────────┬─────────────────────────┤
│                        │  🤖 AI 表格助手          │
│   Univer 电子表格       │  ┌─────────────────────┐ │
│   (Canvas 渲染)        │  │ 自然语言指令...       │ │
│                        │  └─────────────────────┘ │
│   可直接点击单元格编辑   │  [填入数据][标绿][平均]  │
│   支持公式、格式等      │                         │
│                        │  命令执行结果反馈...      │
├────────────────────────┴─────────────────────────┤
│  Sheet1  │  +                                    │
└──────────────────────────────────────────────────┘
```

## 🎯 架构说明

```
用户输入自然语言
       │
       ▼
┌─────────────┐    ┌──────────────────┐
│  AI Panel   │───▶│  processAiCommand │  ← 匹配意图
│  (React)    │    │  (App.jsx)       │
└─────────────┘    └────────┬─────────┘
                            │
                            ▼
                   ┌────────────────┐
                   │  Facade API    │  ← univerAPI
                   │  getRange()    │     简化接口
                   │  setValues()   │
                   │  setFontWeight │
                   └──────┬─────────┘
                          │
                          ▼
                   ┌────────────────┐
                   │  Univer Engine │  ← Canvas 渲染
                   │  插件化架构     │     公式引擎
                   └────────────────┘
```

## 📦 技术栈

| 层 | 技术 | 说明 |
|---|------|------|
| 表格引擎 | **Univer** v0.25 (Apache 2.0) | Canvas 渲染、公式引擎、插件架构 |
| UI 框架 | **React** 18 | 侧边栏 + 工具栏 |
| 构建 | **Vite** 6 | 开发服务器 + 打包 |
| XLSX | **SheetJS** (MIT) | 免费导入导出单元格数据 |
| AI | **可替换** | 当前本地匹配意图，接入 LLM API 即可 |

## 🗣️ 支持的自然语言命令

| 命令 | 效果 |
|------|------|
| "填入销售数据" | A1:D6 生成示例数据 |
| "把大于 90 的单元格标绿" | 条件格式 |
| "计算平均值" | B列平均值写入 B7 |
| "计算求和" | B列合计写入 B7 |
| "把第一行设为表头加粗" | 格式化表头 |
| "清空表格" | 清除数据和样式 |
| "看看有什么数据" | 读取并显示内容 |

## 🔌 接入真实 LLM

`App.jsx` 中的 `processAiCommand()` 目前是本地规则匹配。
接入真实 LLM 只需替换为 API 调用：

```js
async function processAiCommand(message, univerAPI) {
  // 1. 获取当前表格上下文
  const sheet = univerAPI.getActiveWorkbook().getActiveSheet()
  const context = await sheet.getRange('A1:D10').getValues()

  // 2. 发送给 LLM（带 Function Calling）
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer sk-xxx' },
    body: JSON.stringify({
      model: 'gpt-4',
      messages: [
        { role: 'system', content: `你是表格操作助手。可用API: setValues(range, data), setFontWeight(weight), setBackgroundColor(color)...` },
        { role: 'user', content: message },
      ],
      functions: [/* 定义表格操作函数 */],
    }),
  })

  // 3. LLM 返回结构化操作指令 → 调用 Facade API 执行
  const result = await response.json()
  // 执行 result.choices[0].message.function_call ...
}
```

## 📎 进阶：完整样式导入导出

SheetJS 社区版只处理数据，不保留样式。如需保留：
- 单元格颜色、边框、字体 → 安装 `@flowkscai/luckyexcel`
- 条件格式、公式 → Luckyexcel 完整支持

```bash
npm install @flowkscai/luckyexcel
```

## 📖 相关资源

- [Univer 官方文档](https://docs.univer.ai)
- [Univer GitHub](https://github.com/dream-num/univer)
- [Univer MCP（AI 驱动表格）](https://github.com/dream-num/univer-mcp)
- [Luckyexcel（XLSX 桥接）](https://www.npmjs.com/package/@flowkscai/luckyexcel)
