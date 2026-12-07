<script setup lang="ts">
import { computed } from 'vue'
import type { Proof } from '../core/types'
import { rowTime } from '../core/workspace'
import PlotPanel from './PlotPanel.vue'

const props = defineProps<{ proof: Proof; role: string }>()
const emit = defineEmits<{
  sign: [id: string, note: string]
  discard: [id: string]
  export: [proof: Proof]
}>()

const note = defineModel<string>('note', { default: '' })
const isTrial = computed(() => props.proof.status === 'trial')
const isStale = computed(() => props.proof.status === 'stale')
const overflow = computed(() => props.proof.findings.find(item => item.itemId === props.proof.firstOverflowItemId))
const canSign = computed(() => isTrial.value && props.role === 'reviewer')

const statusLabel: Record<Proof['status'], string> = {
  signed: '已签页样',
  stale: '已失效（封存保留）',
  trial: '未签试排',
}
const statusTone = { signed: 'good', stale: 'warn', trial: 'neutral' } as const

function submitSign() {
  emit('sign', props.proof.id, note.value)
}
</script>

<template>
  <article class="proof-card" :data-status="proof.status" data-testid="proof-card">
    <header class="proof-head">
      <div>
        <h3>{{ proof.title }}</h3>
        <small>{{ proof.scenario }} · {{ rowTime(proof.at) }} · 取材 {{ proof.records.length }} 块</small>
      </div>
      <StatusPill :tone="statusTone[proof.status]">{{ statusLabel[proof.status] }}</StatusPill>
    </header>

    <p v-if="isStale" class="proof-stale" role="alert">
      失效原因：{{ proof.staleReason || '稿件版面字段已变更，需按新版心重算。' }}
      本页样仍按签发当时的图文与版心封存，可查看与导出，但结论不再代表当前稿件。
    </p>
    <p v-if="proof.signedNote" class="signed-note">{{ proof.signedNote }}<br /><small v-if="proof.signedAt">{{ rowTime(proof.signedAt) }} 签发</small></p>

    <PlotPanel :plot="proof.result.plot" />

    <div class="overflow-callout" :data-tone="overflow ? 'warn' : 'good'" data-testid="overflow-callout">
      <template v-if="overflow">
        按图文顺序，最早超出版心的一块：
        <strong>第 {{ overflow.order }} 块 · {{ overflow.name }}（{{ overflow.itemId }}）</strong>
        <small>超出 {{ overflow.remaining }} 行未能排入此页样版心，应最先改稿或调整版心。</small>
      </template>
      <template v-else>取材各块均能排入当前版心，暂无超出版心的图文块。</template>
    </div>

    <ol class="proof-order" data-testid="proof-findings">
      <li v-for="finding in proof.findings" :key="finding.itemId"
        class="proof-line" :class="{ 'is-overflow': finding.overflow, 'is-orphan': finding.orphan }">
        <span class="proof-order-no">{{ finding.order }}</span>
        <div class="proof-line-body">
          <strong>{{ finding.name }} <small>{{ finding.itemId }}</small></strong>
          <small>{{ finding.placed.join('，') || '无可容纳位置' }}<template v-if="finding.remaining"> · 未排 {{ finding.remaining }} 行</template></small>
        </div>
        <StatusPill v-if="finding.overflow" tone="warn">需改稿</StatusPill>
        <StatusPill v-else-if="finding.orphan" tone="warn">孤行</StatusPill>
        <StatusPill v-else tone="good">已排入</StatusPill>
      </li>
    </ol>

    <footer class="proof-actions">
      <template v-if="isTrial">
        <label class="field proof-note"><span>签发说明</span>
          <textarea v-model="note" rows="2" :disabled="role !== 'reviewer'" placeholder="复核员封存页样时填写" />
        </label>
        <div class="actions action-row">
          <AppButton primary :disabled="!canSign" @click="submitSign">封存为已签页样</AppButton>
          <AppButton @click="emit('discard', proof.id)">撤销试排</AppButton>
          <AppButton @click="emit('export', proof)">导出页样 JSON</AppButton>
        </div>
        <p v-if="role !== 'reviewer'" class="muted">切换到复核员身份可签发；撤销仅作用于这份未签试排，不影响任何已签页样。</p>
      </template>
      <div v-else class="actions action-row">
        <AppButton @click="emit('export', proof)">按封存内容导出页样 JSON</AppButton>
        <span class="muted">已签页样不可删除或撤销；失效只做标记并保留凭证。</span>
      </div>
    </footer>
  </article>
</template>
