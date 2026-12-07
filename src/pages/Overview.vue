<script setup lang="ts">
import { computed } from 'vue'
import { meta } from '../core/workspace'
import { evaluate } from '../domain/analysis'
import { scenarios } from '../domain/controls'
import { useWorkspace } from '../store'
import PlotPanel from '../components/PlotPanel.vue'

const app = useWorkspace()
const current = computed(() => app.state.runs[0]?.result ?? evaluate(app.state.items, scenarios[0].values))
const staleProofs = computed(() => app.state.proofs.filter(proof => proof.status === 'stale'))
const trialProofs = computed(() => app.state.proofs.filter(proof => proof.status === 'trial'))
</script>

<template>
  <main>
    <section class="hero">
      <div class="hero-copy">
        <span class="hero-kicker">{{ meta.direction }}</span>
        <h1>{{ meta.title.split('·').at(-1) }}</h1><p>{{ meta.intro }}</p>
        <div class="actions"><RouterLink class="app-link" to="/workbench">{{ meta.modules[2] }} →</RouterLink><RouterLink to="/records">{{ meta.modules[1] }}</RouterLink><RouterLink to="/proofs">页样台账</RouterLink></div>
      </div>
      <div class="hero-figure"><PlotPanel :plot="current.plot" /></div>
    </section>
    <div class="overview-grid">
      <section class="panel"><h2>今日工作</h2><p>{{ meta.scenario }}</p><ol class="inline-list"><li v-for="step in meta.playbook.slice(0, 3)" :key="step">{{ step }}</li></ol></section>
      <section class="panel"><h2>工作区进度</h2>
        <p>{{ app.state.items.length }} 条{{ meta.unit }} · {{ app.state.runs.length }} 份演算 · {{ app.state.handoffs.length }} 份签发凭证</p>
        <p>{{ app.state.proofs.length }} 份页样（{{ trialProofs.length }} 份未签试排 · {{ staleProofs.length }} 份失效封存）</p>
        <p v-if="staleProofs.length" class="feedback" role="alert">有 {{ staleProofs.length }} 份已签页样因稿件版面字段变化而失效，仍按原内容封存，可在台账查看与导出。</p>
        <RouterLink class="app-link" to="/proofs">查看页样台账</RouterLink>
      </section>
    </div>
  </main>
</template>
