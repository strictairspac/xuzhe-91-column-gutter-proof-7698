// 独立复刻 src/domain/analysis.ts 的等宽字单元排版，用于验证场景
const entry = (order, kind, letters, span, height) => ({ order, kind, letters, span, height })

const seed = [
  { id: 'C-01', name: '银树街庭院导语', group: '报道开篇', values: entry(1, '正文', 216, 1, 0) },
  { id: 'C-02', name: '庭院夜读合照', group: '照片与图注', values: entry(2, '插图', 33, 2, 31) },
  { id: 'C-03', name: '周末故事角', group: '社区访谈', values: entry(3, '正文', 37, 1, 0) },
  { id: 'C-04', name: '旧门牌采集短记', group: '社区访谈', values: entry(4, '正文', 593, 1, 0) },
  { id: 'C-05', name: '便民修补台相片', group: '照片与图注', values: entry(5, '插图', 24, 1, 38) },
  { id: 'C-06', name: '下月轮值与场地', group: '实用信息', values: entry(6, '正文', 361, 1, 0) },
]

const scenarios = {
  '双栏初排档(含全部)': { width: 170, height: 221, columns: 2, gutter: 6, char: 4, line: 5, fragment: 2, pages: 2 },
  '三栏短版(后三条)': { width: 136, height: 87, columns: 3, gutter: 8, char: 4.5, line: 6, fragment: 3, pages: 1 },
  '窄双栏(大字单页)': { width: 180, height: 179, columns: 2, gutter: 7, char: 5.8, line: 7, fragment: 2, pages: 1 },
}

function evaluate(items, parameters) {
  const { width, height, columns, gutter, char, line, fragment, pages } = parameters
  const colWidth = (width - (columns - 1) * gutter) / columns
  const surface = Array.from({ length: pages }, () => Array(columns).fill(0))
  let page = 0
  let column = 0
  const move = (step) => { column += step; if (column >= columns) { column = 0; page++ } }
  const ordered = [...items].sort((a, b) => a.values.order - b.values.order)
  const report = []
  for (const item of ordered) {
    const { letters, span, height: image, kind } = item.values
    const isImage = kind === '插图'
    const measure = span * colWidth + (span - 1) * gutter
    const perLine = Math.floor(measure / char)
    const lines = Math.ceil(letters / perLine)
    const placed = []
    let remaining = lines
    if (isImage || span > 1) {
      const amount = (isImage ? image + 2 : 0) + line * lines
      while (page < pages && amount <= height + 1e-9) {
        if (column + span > columns) { move(columns - column); continue }
        const row = surface[page]
        const top = Math.max(...row.slice(column, column + span))
        if (top + amount > height + 1e-9) { move(1); continue }
        placed.push({ page, column, span, top, height: amount, lines })
        row.fill(top + amount, column, column + span)
        remaining = 0
        break
      }
    } else {
      while (page < pages && remaining > 0) {
        const top = surface[page][column]
        const take = Math.min(remaining, Math.floor((height - top + 1e-9) / line))
        if (take > 0) {
          const amount = take * line
          placed.push({ page, column, span, top, height: amount, lines: take })
          surface[page][column] += amount
          remaining -= take
        }
        if (remaining > 0) move(1)
      }
    }
    const missing = remaining > 0 || (isImage && !placed.length)
    const lone = !missing && placed.length > 1 && (placed[0].lines < fragment || placed.at(-1).lines < fragment)
    report.push({
      id: item.id, name: item.name, perLine, lines,
      status: missing ? '溢出/未排' : lone ? '孤行' : '排入',
      remaining,
      positions: placed.map(p => `p${p.page + 1}c${p.column + 1}${p.span > 1 ? `x${p.span}` : ''}:${p.lines}行@${p.top.toFixed(1)}`),
    })
  }
  return { colWidth, report, surface }
}

function run(label, parameters, items) {
  const { colWidth, report, surface } = evaluate(items, parameters)
  console.log(`\n===== ${label} | 栏宽=${colWidth.toFixed(2)}mm | 版心表面=${JSON.stringify(surface.map(r => r.map(v => Number(v.toFixed(1)))))} =====`)
  for (const r of report) {
    console.log(`${r.id} ${r.name.padEnd(8)} 每行${String(r.perLine).padStart(2)}字 共${String(r.lines).padStart(3)}行 -> ${r.status}${r.remaining ? `(剩${r.remaining}行)` : ''}  [${r.positions.join('，') || '无'}]`)
  }
  const firstOverflow = report.find(r => r.status === '溢出/未排')
  console.log(`最早超出版心的一块：${firstOverflow ? `${firstOverflow.id} ${firstOverflow.name}` : '无'}`)
}

// 原文
const original = structuredClone(seed)
// 导语改大字数（模拟照排员改大导语：216 -> 420）
const enlarged = structuredClone(seed)
enlarged[0].values.letters = 420

run('双栏初排档 · 原文（已签页样 A，含全部六条）', scenarios['双栏初排档(含全部)'], original)
run('三栏短版 · 原文后三条（已签页样 B）', scenarios['三栏短版(后三条)'], original.slice(3))
run('窄双栏 · 原文（改导语前对照）', scenarios['窄双栏(大字单页)'], original)
run('窄双栏 · 导语改大后（未签试排）', scenarios['窄双栏(大字单页)'], enlarged)
