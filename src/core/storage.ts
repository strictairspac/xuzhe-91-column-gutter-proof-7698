import { meta } from './workspace'
import { seedSignedProofs } from '../domain/proofs'
import type { State } from './types'

const key = meta.slug + ':workspace:v2'
const legacyKey = meta.slug + ':workspace:v1'

function normalize(data: unknown): State | undefined {
  if (!data || typeof data !== 'object') return
  const candidate = data as Partial<State>
  if (!Array.isArray(candidate.items) || !Array.isArray(candidate.runs) || !Array.isArray(candidate.handoffs)) return
  const role = candidate.role
  if (role !== 'operator' && role !== 'reviewer' && role !== 'reader') return
  // 旧版本（v1）没有页样数组：首次进入新版时补入两份已签页样，既有演算与签发凭证保留。
  const proofs = Array.isArray(candidate.proofs) ? candidate.proofs : seedSignedProofs()
  return {
    items: candidate.items,
    runs: candidate.runs,
    handoffs: candidate.handoffs,
    proofs,
    role,
  }
}

export function readState(): State | undefined {
  try {
    const current = normalize(JSON.parse(localStorage.getItem(key) ?? 'null'))
    if (current) return current
    // 兼容首次升级：读取 v1 数据并补齐页样，成功后迁移到 v2 键。
    const legacy = normalize(JSON.parse(localStorage.getItem(legacyKey) ?? 'null'))
    if (legacy) {
      localStorage.setItem(key, JSON.stringify(legacy))
      return legacy
    }
    return
  } catch {
    return
  }
}

export function writeState(state: State) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}
