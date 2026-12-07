import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { readState, writeState } from './storage'
import { evaluate } from '../domain/analysis'
import {
  enlargedLeadLetters, judgeStaleness, makeTrialProof, narrowProofParameters,
  narrowProofScenario, reconcileProofs, seedSignedProofs, signProof,
} from '../domain/proofs'
import { validateFields } from './validation'
import type { Item, Parameters, Proof, Role, Snapshot, State } from './types'

function freshState(): State {
  return { items: structuredClone(seedRecords), runs: [], handoffs: [], proofs: seedSignedProofs(), role: 'operator' }
}

export function createWorkspace() {
  let current: State = readState() ?? freshState()
  const observers = new Set<() => void>()

  function commit(next: State) {
    // 任何写操作前，按当前稿件重算已签页样失效状态；试排页样不参与。
    const reconciled: State = { ...next, proofs: reconcileProofs(next.proofs, next.items) }
    const error = writeState(reconciled)
    if (!error) {
      current = reconciled
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })
      return commit({ ...current, items: current.items.map(existing => existing.id === item.id ? item : existing) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const run: Snapshot = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: items.map(item => item.name + ' · ' + item.id),
          result: evaluate(items, parameters),
        }
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      if (!current.runs.some(run => run.id === runId)) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      const handoffs = [{ runId, at: new Date().toISOString(), note: note.trim() }, ...current.handoffs]
      return commit({ ...current, handoffs })
    },

    // —— 页样（含已签页样与未签试排）——

    /** 以当前稿件和指定版心生成一份未签试排页样；取材为当前勾选的图文块。 */
    trial(parameters: Parameters, scenario: string, selected: string[], title: string) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const records = current.items.filter(item => selected.includes(item.id))
      if (!records.length) return '请至少选择一条图文块。'
      const geometric = validateFields(controls, parameters)
      if (geometric) return geometric
      try {
        const proof = makeTrialProof(title.trim() || scenario, scenario, records, parameters)
        return commit({ ...current, proofs: [proof, ...current.proofs] })
      } catch {
        return '试排未完成，请检查当前取材和版心参数。'
      }
    },

    /** 撤销未签试排；已签页样（含失效页样）不可经此路径删除。 */
    discardProof(proofId: string) {
      const target = current.proofs.find(proof => proof.id === proofId)
      if (!target) return '这份页样已经不存在。'
      if (target.status !== 'trial') return '已签页样是付印凭证，只能标记失效，不能撤销或删除。'
      return commit({ ...current, proofs: current.proofs.filter(proof => proof.id !== proofId) })
    },

    /** 封存一份试排页样为已签页样。 */
    signProof(proofId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写页样签发说明。'
      const target = current.proofs.find(proof => proof.id === proofId)
      if (!target) return '这份页样已经不存在。'
      if (target.status !== 'trial') return '只有未签试排页样可以签发。'
      const signed = signProof(target, note)
      return commit({ ...current, proofs: current.proofs.map(proof => proof.id === proofId ? signed : proof) })
    },

    /** 立即对一份页样做失效判定（编辑查看旧页样时的口径），不删除任何页样。 */
    proofStaleness(proof: Proof) {
      return judgeStaleness(proof, current.items)
    },

    /**
     * 演练脚本：照排员改大导语字数（第一条 C-01），随后压一版窄双栏。
     * 仅改动稿件字数，不触碰任何已签页样；改完后由 commit 统一重算失效状态。
     */
    enlargeLead() {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const lead = current.items.find(item => item.id === 'C-01')
      if (!lead) return '导语（C-01）已不在图文顺序簿中，无法演练改大导语。'
      const items = current.items.map(item =>
        item.id === 'C-01' ? { ...item, values: { ...item.values, letters: enlargedLeadLetters } } : item)
      const selected = items.map(item => item.id)
      const error = commit({ ...current, items })
      if (error) return error
      // 紧接压一版窄双栏未签试排，取材为当前全部六条。
      return this.trial(narrowProofParameters, narrowProofScenario, selected, '窄双栏试排 · 导语改大后')
    },
  }
}

export { freshState }
export const workspace = createWorkspace()
