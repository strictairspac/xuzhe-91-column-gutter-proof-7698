import { workspace } from '../store'

/**
 * 仅供 headless 冒烟使用的测试钩子：仅当 URL 带 ?e2e=<场景> 时执行，
 * 复用与界面按钮完全相同的 workspace 方法，并把断言读数写入
 * document 上的 data-e2e-* 属性，供 --dump-dom 读取。正常访问不会触发。
 */
export async function runE2eHook() {
  const params = new URLSearchParams(window.location.search)
  const scene = params.get('e2e')
  if (!scene) return

  const write = (payload: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(payload)) {
      document.documentElement.dataset['e2e' + key[0].toUpperCase() + key.slice(1)] =
        typeof value === 'string' ? value : JSON.stringify(value)
    }
  }

  if (scene === 'drill') {
    const before = workspace.state().proofs.map(proof => ({ id: proof.id, status: proof.status }))
    const error = workspace.enlargeLead()
    const state = workspace.state()
    const narrow = state.proofs.find(proof => proof.scenario === '窄双栏压版' && proof.status === 'trial')
    write({
      error,
      before,
      lead: state.items.find(item => item.id === 'C-01')?.values.letters,
      proofCount: state.proofs.length,
      narrowStatus: narrow?.status ?? null,
      firstOverflow: narrow?.firstOverflowItemId ?? null,
      overflowOrder: narrow ? narrow.findings.map(f => ({ id: f.itemId, overflow: f.overflow })) : [],
      aStatus: state.proofs.find(p => p.title.includes('A'))?.status,
      bStatus: state.proofs.find(p => p.title.includes('B'))?.status,
    })
  }

  if (scene === 'discard') {
    // 先制造一份试排，再撤销，验证已签页样数量不变。
    const ids = workspace.state().items.map(item => item.id)
    const params2 = { width: 150, height: 170, columns: 2, gutter: 6, char: 4, line: 5, fragment: 2, pages: 1 }
    workspace.trial(params2, '窄双栏压版', ids, '可撤销试排')
    const afterTrial = workspace.state().proofs.length
    const trial = workspace.state().proofs.find(proof => proof.status === 'trial')
    const discardError = trial ? workspace.discardProof(trial.id) : 'no-trial'
    const state = workspace.state()
    write({
      afterTrial,
      discardError,
      remaining: state.proofs.length,
      anyTrial: state.proofs.some(proof => proof.status === 'trial'),
      signedKept: state.proofs.filter(proof => proof.status !== 'trial').length,
    })
  }
}
