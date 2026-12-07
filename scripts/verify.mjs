// 定稿参数验证
const entry = (order, kind, letters, span, height) => ({ order, kind, letters, span, height })
const seed = [
  { id: 'C-01', name: '银树街庭院导语', values: entry(1, '正文', 216, 1, 0) },
  { id: 'C-02', name: '庭院夜读合照', values: entry(2, '插图', 33, 2, 31) },
  { id: 'C-03', name: '周末故事角', values: entry(3, '正文', 37, 1, 0) },
  { id: 'C-04', name: '旧门牌采集短记', values: entry(4, '正文', 593, 1, 0) },
  { id: 'C-05', name: '便民修补台相片', values: entry(5, '插图', 24, 1, 38) },
  { id: 'C-06', name: '下月轮值与场地', values: entry(6, '正文', 361, 1, 0) },
]
const P = {
  A_double: { width: 170, height: 221, columns: 2, gutter: 6, char: 4, line: 5, fragment: 2, pages: 2 },
  B_triple: { width: 136, height: 87, columns: 3, gutter: 8, char: 4.5, line: 6, fragment: 3, pages: 1 },
  N_narrow: { width: 150, height: 170, columns: 2, gutter: 6, char: 4, line: 5, fragment: 2, pages: 1 },
}

function evaluate(items, p) {
  const colWidth = (p.width - (p.columns - 1) * p.gutter) / p.columns
  const surface = Array.from({ length: p.pages }, () => Array(p.columns).fill(0))
  let page = 0, column = 0
  const move = (s) => { column += s; if (column >= p.columns) { column = 0; page++ } }
  const report = []
  for (const item of [...items].sort((a, b) => a.values.order - b.values.order)) {
    const { letters, span, height: img, kind } = item.values
    const isImage = kind === '插图'
    const measure = span * colWidth + (span - 1) * p.gutter
    const perLine = Math.floor(measure / p.char)
    const lines = Math.ceil(letters / perLine)
    let remaining = lines
    const placed = []
    if (isImage || span > 1) {
      const amount = (isImage ? img + 2 : 0) + p.line * lines
      while (page < p.pages && amount <= p.height + 1e-9) {
        if (column + span > p.columns) { move(p.columns - column); continue }
        const row = surface[page]
        const top = Math.max(...row.slice(column, column + span))
        if (top + amount > p.height + 1e-9) { move(1); continue }
        placed.push({ page, column, span, top, lines }); row.fill(top + amount, column, column + span); remaining = 0; break
      }
    } else {
      while (page < p.pages && remaining > 0) {
        const top = surface[page][column]
        const take = Math.min(remaining, Math.floor((p.height - top + 1e-9) / p.line))
        if (take > 0) { placed.push({ page, column, span: 1, top, lines: take }); surface[page][column] += take * p.line; remaining -= take }
        if (remaining > 0) move(1)
      }
    }
    const missing = remaining > 0 || (isImage && !placed.length)
    report.push({ id: item.id, name: item.name, perLine, lines, missing, remaining,
      pos: placed.map(q => `p${q.page + 1}c${q.column + 1}${q.span > 1 ? 'x' + q.span : ''}:${q.lines}行@${q.top}`) })
  }
  return { colWidth, surface, report }
}

const show = (label, p, items) => {
  const { colWidth, surface, report } = evaluate(items, p)
  console.log(`\n== ${label} 栏宽=${colWidth} 表面=${JSON.stringify(surface.map(r => r.map(v => Math.round(v))))} ==`)
  report.forEach(r => console.log(`${r.id} ${r.name.padEnd(7)} 每行${String(r.perLine).padStart(2)}字 ${String(r.lines).padStart(3)}行 ${r.missing ? '溢出(剩' + r.remaining + ')' : '排入'} [${r.pos.join('，') || '无'}]`))
  const f = report.find(r => r.missing)
  console.log('最早溢出：', f ? `${f.id} ${f.name}` : '无')
}

const original = structuredClone(seed)
const enlarged = structuredClone(seed); enlarged[0].values.letters = 360

show('A 双栏含全部 · 原文（已签）', P.A_double, original)
show('B 三栏后三条 · 原文（已签）', P.B_triple, original.slice(3))
show('N 窄双栏含全部 · 原文（改导语前，试排基线）', P.N_narrow, original)
show('N 窄双栏含全部 · 导语360（未签试排）', P.N_narrow, enlarged)

// 失效判定演示：导语字段变化对两份已签页样的影响
console.log('\n== 失效判定 ==')
const changed = new Set(['C-01'])
const A_ids = new Set(original.map(i => i.id))
const B_ids = new Set(original.slice(3).map(i => i.id))
console.log('页样A（含全部六条）受影响：', [...changed].some(id => A_ids.has(id)))
console.log('页样B（仅后三条 C-04..C-06）受影响：', [...changed].some(id => B_ids.has(id)))
