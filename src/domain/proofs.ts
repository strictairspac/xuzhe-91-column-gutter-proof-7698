import type { Item, Parameters, Proof, ProofFinding, Result } from '../core/types'
import { evaluate } from './analysis'
import { seedRecords } from './records'

/** 窄双栏试排版心：比双栏初排档更窄、单页，照排员改大导语后第四块最先超出版心。 */
export const narrowProofParameters: Parameters = {
  width: 150, height: 170, columns: 2, gutter: 6, char: 4, line: 5, fragment: 2, pages: 1,
}

export const narrowProofScenario = '窄双栏压版'

/** 导语改大后的字数（原 216 字 → 360 字）。 */
export const enlargedLeadLetters = 360

/**
 * 把一次演算的逐项结论整理成页样发现，按图文顺序给出落位与溢出标记。
 * evaluate 的 findings 已按 order 排序，missing（超出版心）即需要改稿。
 * 行数按与引擎一致的口径换算：跨栏宽度 = 栏数×栏宽 + (栏数-1)×栏距。
 */
export function toProofFindings(records: Item[], result: Result, parameters: Parameters): ProofFinding[] {
  const columns = Number(parameters.columns)
  const gutter = Number(parameters.gutter)
  const char = Number(parameters.char)
  const colWidth = (Number(parameters.width) - (columns - 1) * gutter) / columns
  const byId = new Map(records.map(item => [item.id, item]))
  return result.findings
    .map(finding => {
      const item = byId.get(finding.id)
      if (!item) return undefined
      const span = Number(item.values.span)
      const measure = span * colWidth + (span - 1) * gutter
      const perLine = Math.max(1, Math.floor(measure / char))
      const lines = Math.ceil(Number(item.values.letters) / perLine)
      return {
        itemId: item.id,
        name: item.name,
        order: Number(item.values.order),
        lines,
        placed: finding.positions ?? [],
        overflow: finding.value === '需要增容',
        orphan: finding.value === '需调整断点',
        remaining: finding.remainingLines ?? 0,
      } satisfies ProofFinding
    })
    .filter((value): value is ProofFinding => value !== undefined)
    .sort((a, b) => a.order - b.order)
}

/** 按图文顺序找到最早超出版心的一块；没有溢出时返回 undefined。 */
export function firstOverflow(findings: ProofFinding[]) {
  return findings.find(entry => entry.overflow)
}

/** 以固定取材和版心生成一份未签试排页样。 */
export function makeTrialProof(title: string, scenario: string, records: Item[], parameters: Parameters): Proof {
  const result = evaluate(records, parameters)
  const findings = toProofFindings(records, result, parameters)
  const overflow = firstOverflow(findings)
  return {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    title,
    scenario,
    status: 'trial',
    parameters: { ...parameters },
    records: structuredClone(records),
    result,
    findings,
    firstOverflowItemId: overflow?.itemId,
  }
}

/** 把一份试排页样封存为已签页样（深拷快照，杜绝后续改稿影响）。 */
export function signProof(proof: Proof, note: string, at = new Date().toISOString()): Proof {
  return {
    ...structuredClone(proof),
    status: 'signed',
    signedAt: at,
    signedNote: note.trim(),
    staleReason: undefined,
  }
}

export type Staleness = { stale: boolean; reason: string }

/**
 * 按编辑使用页样的方式判定是否失效：
 * 编辑只关心页样取材内的图文块，且只看影响排版的字段（顺序、类型、字数、跨栏、图高）。
 * 名称、分组、备注等非版面字段变化不影响页样；取材之外的稿件变化也不影响。
 */
const layoutKeys = ['order', 'kind', 'letters', 'span', 'height'] as const

function layoutFingerprint(item: Item) {
  return layoutKeys.map(key => String(item.values[key])).join('|')
}

export function judgeStaleness(proof: Proof, liveItems: Item[]): Staleness {
  const liveById = new Map(liveItems.map(item => [item.id, item]))
  for (const frozen of proof.records) {
    const live = liveById.get(frozen.id)
    if (!live) return { stale: true, reason: `取材中的「${frozen.name}」已被删除，页样图文不再齐全。` }
    if (layoutFingerprint(live) !== layoutFingerprint(frozen)) {
      return { stale: true, reason: `「${live.name}」的版面字段（顺序/类型/字数/跨栏/图高）已变更，旧版心结论需重算。` }
    }
  }
  return { stale: false, reason: '' }
}

/** 对一批已签页样重新判定失效状态；试排页样不参与，已失效页样保留首次原因。 */
export function reconcileProofs(proofs: Proof[], liveItems: Item[]): Proof[] {
  return proofs.map(proof => {
    if (proof.status === 'trial') return proof
    const verdict = judgeStaleness(proof, liveItems)
    if (verdict.stale) return { ...proof, status: 'stale', staleReason: proof.staleReason ?? verdict.reason }
    return { ...proof, status: 'signed', staleReason: undefined }
  })
}

function cloneRecords(ids: string[]) {
  return structuredClone(seedRecords.filter(item => ids.includes(item.id)))
}

/**
 * 付印前已签的两份页样（按当时图文内容与版心封存）：
 * A 双栏含全部六条；B 三栏短样只取后三条，导语是第一条（不在 B 的取材内）。
 */
export function seedSignedProofs(): Proof[] {
  const allIds = seedRecords.map(item => item.id)
  const backIds = seedRecords.filter(item => Number(item.values.order) >= 4).map(item => item.id)

  const doubleParams: Parameters = { width: 170, height: 221, columns: 2, gutter: 6, char: 4, line: 5, fragment: 2, pages: 2 }
  const tripleParams: Parameters = { width: 136, height: 87, columns: 3, gutter: 8, char: 4.5, line: 6, fragment: 3, pages: 1 }

  const build = (title: string, scenario: string, ids: string[], parameters: Parameters, note: string, minutesAgo: number): Proof => {
    const records = cloneRecords(ids)
    const result = evaluate(records, parameters)
    const findings = toProofFindings(records, result, parameters)
    const at = new Date(Date.now() - minutesAgo * 60_000).toISOString()
    return {
      id: crypto.randomUUID(),
      at,
      title,
      scenario,
      status: 'signed',
      parameters: { ...parameters },
      records,
      result,
      findings,
      firstOverflowItemId: result.firstOverflow?.id ?? firstOverflow(findings)?.itemId,
      signedAt: at,
      signedNote: note,
    }
  }

  return [
    build('页样 A · 双栏全样', '双栏初排档', allIds, doubleParams, '双栏含全部六条，付印前页样已签。', 42),
    build('页样 B · 三栏短样', '三栏短版', backIds, tripleParams, '三栏短样只取后三条（C-04 至 C-06），导语不在取材内。', 31),
  ]
}
