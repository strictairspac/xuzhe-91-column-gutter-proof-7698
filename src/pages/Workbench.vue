<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { controls, scenarios } from '../domain/controls'
import { enlargedLeadLetters, narrowProofScenario } from '../domain/proofs'
import { useWorkspace, workspace } from '../store'
import FieldInput from '../components/FieldInput.vue'
import ResultPanel from '../components/ResultPanel.vue'
import ScenarioPicker from '../components/ScenarioPicker.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const narrowIndex = scenarios.findIndex(item => item.name === narrowProofScenario)
const scenarioIndex = ref(0)
const values = ref({ ...scenarios[0].values })
const excluded = ref<string[]>([])
const proofTitle = ref('')
const error = ref('')
const run = computed(() => app.state.runs[0])
const lead = computed(() => app.state.items.find(item => item.id === 'C-01'))

function choose(index: number) {
  scenarioIndex.value = index
  values.value = { ...scenarios[index].values }
  error.value = ''
}
function toggle(id: string) {
  excluded.value = excluded.value.includes(id) ? excluded.value.filter(value => value !== id) : [...excluded.value, id]
}
function selectedIds() {
  return app.state.items.filter(item => !excluded.value.includes(item.id)).map(item => item.id)
}
function submit() {
  const selected = selectedIds()
  error.value = workspace.run(values.value, scenarios[scenarioIndex.value].name, selected)
}
function createTrial() {
  error.value = workspace.trial(values.value, scenarios[scenarioIndex.value].name, selectedIds(), proofTitle.value)
  if (!error.value) proofTitle.value = ''
}
function runNarrowDrill() {
  error.value = workspace.enlargeLead()
  if (!error.value) {
    scenarioIndex.value = narrowIndex
    values.value = { ...scenarios[narrowIndex].values }
  }
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[2]" hint="选择方案与输入记录，演算结论或生成可封存的页样；改大导语后压窄双栏，按块顺序定位最早溢出。" />
    <div class="work-grid">
      <form class="panel" novalidate @submit.prevent="submit">
        <h2>演算方案</h2><ScenarioPicker :active="scenarioIndex" @choose="choose" />
        <div class="form-grid compact">
          <FieldInput v-for="field in controls" :key="field.key" :field="field" :value="values[field.key] ?? ''"
            @change="values[field.key] = $event" />
        </div>
        <fieldset class="checklist"><legend>输入记录（页样取材）</legend>
          <label v-for="item in app.state.items" :key="item.id"><input type="checkbox" :checked="!excluded.includes(item.id)" @change="toggle(item.id)" />{{ item.name }}</label>
        </fieldset>
        <label class="field"><span>页样名称（可选）</span>
          <input v-model="proofTitle" type="text" placeholder="留空则使用方案名" />
        </label>
        <div class="actions">
          <AppButton primary type="submit" :disabled="app.state.role === 'reader'">{{ meta.action }}</AppButton>
          <AppButton :disabled="app.state.role === 'reader'" @click="createTrial">生成未签试排页样</AppButton>
          <RouterLink v-if="app.state.runs.length >= 2" class="app-link" to="/compare">{{ meta.modules[4] }}</RouterLink>
          <RouterLink v-if="run" class="app-link" to="/handoff">转到{{ meta.modules[3] }}</RouterLink>
          <RouterLink class="app-link" to="/proofs">页样台账</RouterLink>
        </div>

        <section class="drill panel-inner">
          <h3>照排员改稿演练</h3>
          <p class="muted">把第一条导语（C-01）字数由 {{ lead?.values.letters ?? '—' }} 改为 {{ enlargedLeadLetters }}，再压一版「{{ narrowProofScenario }}」未签试排。已签页样不会被删除，只按取材口径重算失效。</p>
          <div class="actions">
            <AppButton :disabled="app.state.role === 'reader'" @click="runNarrowDrill">改大导语并压窄双栏</AppButton>
          </div>
        </section>
        <p v-if="error" class="feedback" role="alert">{{ error }}</p>
      </form>
      <ResultPanel v-if="run" :result="run.result" />
      <section v-else class="panel"><h2>等待演算</h2><p>{{ meta.method }}</p></section>
    </div>
  </main>
</template>
