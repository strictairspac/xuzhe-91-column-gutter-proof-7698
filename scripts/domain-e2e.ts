// 端到端领域断言：页样封存、失效重算、撤销保护、最早溢出定位。
// 通过 rolldown 打包后在 Node 运行，localStorage / crypto 由全局桩提供。
import { createWorkspace, freshState } from '../src/core/state'
import { enlargedLeadLetters } from '../src/domain/proofs'

const mem = new Map<string, string>()
;(globalThis as any).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
}

let pass = 0
const failures: string[] = []
function check(name: string, cond: boolean, extra = '') {
  if (cond) { pass++; console.log('  ✓', name) }
  else { failures.push(name + ' ' + extra); console.log('  ✗', name, extra) }
}

// 用全新状态（含两份已签页样）替换单例内部：直接走 freshState 的同一存储键
mem.clear()
const ws = createWorkspace()

console.log('\n[1] 首次装载：两份已签页样，且无试排')
const s0 = ws.state()
check('存在 2 份页样', s0.proofs.length === 2, `实际 ${s0.proofs.length}`)
check('两份均为已签', s0.proofs.every(p => p.status === 'signed'))
const proofA = s0.proofs.find(p => p.title.includes('A'))!
const proofB = s0.proofs.find(p => p.title.includes('B'))!
check('页样 A 取材六条', proofA.records.length === 6)
check('页样 B 取材后三条', proofB.records.length === 3)
check('页样 B 不含导语 C-01', !proofB.records.some(r => r.id === 'C-01'))

console.log('\n[2] 已签页样不可撤销/删除')
const errDiscardSigned = ws.discardProof(proofA.id)
check('撤销已签页样被拒绝', typeof errDiscardSigned === 'string' && errDiscardSigned.length > 0, errDiscardSigned)
check('拒绝后页样仍在', ws.state().proofs.some(p => p.id === proofA.id))

console.log('\n[3] 录入员生成未签试排（窄双栏，原文）')
ws.role('operator')
const allIds = ws.state().items.map(i => i.id)
const narrowParams = { ...proofA.parameters, width: 150, height: 170, columns: 2, gutter: 6, char: 4, line: 5, fragment: 2, pages: 1 }
const tErr = ws.trial(narrowParams, '窄双栏压版', allIds, '窄双栏试排·原文')
check('试排创建成功', tErr === '', tErr)
const trial1 = ws.state().proofs.find(p => p.status === 'trial')!
check('试排页样存在且为 trial', !!trial1 && trial1.status === 'trial')

console.log('\n[4] 撤销未签试排不影响已签页样')
const beforeSigned = ws.state().proofs.filter(p => p.status !== 'trial').length
ws.discardProof(trial1.id)
const after = ws.state()
check('试排已删除', !after.proofs.some(p => p.id === trial1.id))
check('已签页样数量不变', after.proofs.filter(p => p.status !== 'trial').length === beforeSigned)

console.log('\n[5] 照排员改大导语 + 压窄双栏（演练）')
const leadBefore = ws.state().items.find(i => i.id === 'C-01')!.values.letters
const drillErr = ws.enlargeLead()
check('演练成功', drillErr === '', drillErr)
const s2 = ws.state()
check('导语字数已改大', s2.items.find(i => i.id === 'C-01')!.values.letters === enlargedLeadLetters)
check('导语确实变化', leadBefore !== enlargedLeadLetters)
const narrowTrial = s2.proofs.find(p => p.scenario === '窄双栏压版' && p.status === 'trial')!
check('生成了窄双栏未签试排', !!narrowTrial)

console.log('\n[6] 窄双栏按图文顺序，第四块 C-04 最早溢出')
check('最早溢出块 = C-04', narrowTrial.firstOverflowItemId === 'C-04', `实际 ${narrowTrial.firstOverflowItemId}`)
const ordered = [...narrowTrial.findings].sort((a, b) => a.order - b.order)
const firstOverflowIndex = ordered.findIndex(f => f.overflow)
check('前三条均未溢出', ordered.slice(0, 3).every(f => !f.overflow))
check('第四条标记溢出', ordered[3]?.itemId === 'C-04' && ordered[3].overflow)
check('溢出即最早的一块', firstOverflowIndex === 3, `索引 ${firstOverflowIndex}`)

console.log('\n[7] 失效判定：导语变化只令页样 A 失效，页样 B 仍有效')
const a2 = s2.proofs.find(p => p.id === proofA.id)!
const b2 = s2.proofs.find(p => p.id === proofB.id)!
check('页样 A 标记 stale', a2.status === 'stale')
check('页样 A 带失效原因', !!a2.staleReason)
check('页样 B 仍 signed', b2.status === 'signed', `实际 ${b2.status}`)
check('页样 B 无失效原因', !b2.staleReason)

console.log('\n[8] 失效页样仍保留封存内容（旧版心与旧快照不被改稿污染）')
check('失效页样未被删除', s2.proofs.some(p => p.id === proofA.id))
check('封存快照导语仍是旧字数', a2.records.find(r => r.id === 'C-01')!.values.letters === leadBefore)
check('封存版心参数不变', a2.parameters.width === proofA.parameters.width)

console.log('\n[9] 非版面字段（名称/分组/备注）变化不令页样失效')
const c04 = ws.state().items.find(i => i.id === 'C-04')!
ws.save({ ...c04, name: c04.name + '（修订）', note: '仅改备注', values: { ...c04.values } })
const b3 = ws.state().proofs.find(p => p.id === proofB.id)!
check('改名称备注后页样 B 仍有效', b3.status === 'signed', `实际 ${b3.status}`)

console.log('\n[10] 复核员可签发试排，签发后不可再撤销')
ws.role('reviewer')
const signErr = ws.signProof(narrowTrial.id, '窄双栏付印页样')
check('签发成功', signErr === '', signErr)
const signedNarrow = ws.state().proofs.find(p => p.id === narrowTrial.id)!
check('状态变为 signed', signedNarrow.status === 'signed')
const errAfterSign = ws.discardProof(narrowTrial.id)
check('签发后撤销被拒', typeof errAfterSign === 'string' && errAfterSign.length > 0)
check('签发页样仍保留', ws.state().proofs.some(p => p.id === narrowTrial.id))

console.log('\n[11] 访客只读：不能试排/签发/改稿')
ws.role('reader')
check('访客试排被拒', (ws.trial(narrowParams, 'x', allIds, 'y') || '').length > 0)
check('访客签发被拒', (ws.signProof(signedNarrow.id, 'z') || '').length > 0)

console.log(`\n结果：${pass} 通过，${failures.length} 失败`)
if (failures.length) { for (const f of failures) console.log('  FAIL:', f); process.exit(1) }
void freshState
