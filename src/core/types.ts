export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone; remainingLines?: number; positions?: string[] }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type PlotBlock = { x: number; y: number; width: number; height: number; label?: string; tone?: Tone }
export type PlotPath = { points: [number, number][]; tone?: Tone; color?: string; filled?: boolean }
export type PlotLayout = { width: number; height: number; blocks?: PlotBlock[]; paths?: PlotPath[] }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack'; layout?: PlotLayout }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot; firstOverflow?: Finding }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'
export type Snapshot = { id: string; at: string; scenario: string; parameters: Parameters; inputs: string[]; result: Result }
export type Handoff = { runId: string; at: string; note: string }

/** 页样状态：已签页样为封存快照；失效仅标记，绝不删除。 */
export type ProofStatus = 'signed' | 'stale' | 'trial'
/** 一块图文在某次试排中的落位与是否超出版心。 */
export type ProofFinding = {
  itemId: string
  name: string
  order: number
  lines: number
  placed: string[]
  overflow: boolean
  orphan: boolean
  remaining: number
}
/**
 * 页样 = 一份固定版心（parameters）+ 固定取材（records 快照）+ 当时演算结论。
 * 已签（signed/stale）后内容只读；试排（trial）可撤销。
 */
export type Proof = {
  id: string
  at: string
  title: string
  scenario: string
  status: ProofStatus
  parameters: Parameters
  records: Item[]
  result: Result
  findings: ProofFinding[]
  firstOverflowItemId?: string
  signedAt?: string
  signedNote?: string
  /** 失效原因，仅 stale 页样需要。 */
  staleReason?: string
}
export type State = { items: Item[]; runs: Snapshot[]; handoffs: Handoff[]; proofs: Proof[]; role: Role }
