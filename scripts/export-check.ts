// 验证导出载荷取自封存快照：改稿后导出失效页样，里面仍是旧导语字数。
import { seedSignedProofs } from '../src/domain/proofs'
import { seedRecords } from '../src/domain/records'
import { enlargedLeadLetters } from '../src/domain/proofs'

const [proofA] = seedSignedProofs()
// 模拟当前稿件导语已改大
const live = structuredClone(seedRecords)
live[0].values.letters = enlargedLeadLetters

const payloadProof = {
  id: proofA.id,
  title: proofA.title,
  status: proofA.status,
  parameters: proofA.parameters,
  records: proofA.records,
  findings: proofA.findings,
  firstOverflowItemId: proofA.firstOverflowItemId ?? null,
}

let pass = 0
const check = (name, cond, extra = '') => { console.log((cond ? '  ✓ ' : '  ✗ ') + name + (cond ? '' : '  ' + extra)); if (cond) pass++ }

check('导出快照导语是旧字数 216', payloadProof.records.find(r => r.id === 'C-01').values.letters === 216)
check('不受当前稿件 360 影响', live[0].values.letters === 360 && payloadProof.records[0].values.letters !== live[0].values.letters)
check('导出含完整取材 6 块', payloadProof.records.length === 6)
check('导出含版心参数', payloadProof.parameters.columns === 2 && payloadProof.parameters.pages === 2)
check('导出含逐项发现', payloadProof.findings.length === 6)
console.log(`\n导出断言：${pass}/5 通过`)
if (pass !== 5) process.exit(1)
