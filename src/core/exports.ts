import type { Handoff, Proof, Snapshot } from './types'
import { meta } from './workspace'

function downloadJson(file: string, payload: unknown) {
  const text = JSON.stringify(payload, null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = Object.assign(document.createElement('a'), { href: url, download: file })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportHandoff(run: Snapshot, handoff?: Handoff) {
  downloadJson(meta.slug + '-' + run.id.slice(0, 8) + '.json', { workspace: meta.title, run, handoff: handoff ?? null })
}

/**
 * 导出页样：始终以封存的快照为准（当时的图文内容与版心参数），
 * 不读取当前可能已改动的稿件，保证旧页样按当时口径查看和导出。
 */
export function exportProof(proof: Proof) {
  downloadJson(meta.slug + '-proof-' + proof.id.slice(0, 8) + '.json', {
    workspace: meta.title,
    proof: {
      id: proof.id,
      title: proof.title,
      scenario: proof.scenario,
      status: proof.status,
      at: proof.at,
      signedAt: proof.signedAt ?? null,
      signedNote: proof.signedNote ?? null,
      staleReason: proof.staleReason ?? null,
      parameters: proof.parameters,
      firstOverflowItemId: proof.firstOverflowItemId ?? null,
      records: proof.records,
      findings: proof.findings,
      result: proof.result,
    },
  })
}
