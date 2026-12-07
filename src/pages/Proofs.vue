<script setup lang="ts">
import { computed, ref } from 'vue'
import { exportProof } from '../core/exports'
import { meta } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import ProofPanel from '../components/ProofPanel.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const error = ref('')
const notes = ref<Record<string, string>>({})
const filter = ref<'all' | 'signed' | 'trial'>('all')

const proofs = computed(() => {
  const list = app.state.proofs
  if (filter.value === 'signed') return list.filter(proof => proof.status !== 'trial')
  if (filter.value === 'trial') return list.filter(proof => proof.status === 'trial')
  return list
})
const signedCount = computed(() => app.state.proofs.filter(proof => proof.status !== 'trial').length)
const trialCount = computed(() => app.state.proofs.filter(proof => proof.status === 'trial').length)

function sign(id: string, note: string) {
  error.value = workspace.signProof(id, note)
  if (!error.value) notes.value[id] = ''
}
function discard(id: string) {
  error.value = workspace.discardProof(id)
}
</script>

<template>
  <main>
    <SectionHead title="页样台账" hint="已签页样按当时图文与版心封存，可查看导出；稿件字段变化后按编辑口径判定失效，撤销试排不会误删已签页样。">
      <RouterLink class="app-link" to="/workbench">前往试校生成页样</RouterLink>
    </SectionHead>

    <section class="panel proof-toolbar">
      <div class="actions">
        <button type="button" class="filter-chip" :aria-pressed="filter === 'all'" @click="filter = 'all'">全部（{{ app.state.proofs.length }}）</button>
        <button type="button" class="filter-chip" :aria-pressed="filter === 'signed'" @click="filter = 'signed'">已签 / 失效（{{ signedCount }}）</button>
        <button type="button" class="filter-chip" :aria-pressed="filter === 'trial'" @click="filter = 'trial'">未签试排（{{ trialCount }}）</button>
      </div>
      <p v-if="error" class="feedback" role="alert">{{ error }}</p>
    </section>

    <section v-if="!proofs.length" class="empty">当前筛选下没有页样。</section>
    <div v-else class="proof-grid">
      <ProofPanel v-for="proof in proofs" :key="proof.id" :proof="proof" :role="app.state.role"
        v-model:note="notes[proof.id]" @sign="sign" @discard="discard" @export="exportProof" />
    </div>

    <section class="panel proof-rules">
      <h2>页样生效与失效口径</h2>
      <ul class="inline-list">
        <li>已签页样封存签发当时的图文块快照与版心参数，之后改稿不会改动其内容，只用于按当时口径查看和导出。</li>
        <li>仅当取材内图文块的版面字段（顺序、类型、字数、跨栏数、净图高）变化时，相关已签页样标记失效；名称、分组、备注及取材外稿件不影响。</li>
        <li>导语是第一条且仅在双栏全样取材内，故改大导语只令双栏全样失效；只取后三条的三栏短样仍然有效。</li>
        <li>「撤销试排」仅删除未签试排；已签页样（含失效页样）始终保留，不会被误删。</li>
      </ul>
      <p class="muted">当前模块：{{ meta.modules.join(' · ') }}</p>
    </section>
  </main>
</template>
