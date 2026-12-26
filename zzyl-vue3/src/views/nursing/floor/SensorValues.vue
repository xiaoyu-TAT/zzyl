<template>
  <section class="sensor" :class="{ alerting: device.alerting }">
    <header>
      <el-tag size="small" :type="device.locationType ? 'info' : 'success'">{{ scope }}</el-tag>
      <strong>{{ device.deviceName }}</strong>
      <el-tag v-if="device.alerting" type="danger" size="small">报警待处理</el-tag>
      <span v-if="lastTime">最后上报 {{ lastTime }}</span>
      <span v-else>{{ readings.length ? '上报时间未知' : '暂无上报' }}</span>
    </header>
    <dl v-if="readings.length">
      <div v-for="item in readings" :key="item.serviceId + ':' + item.functionId">
        <dt>{{ readingLabel(item.functionId) }}</dt>
        <dd>
          {{ displayValue({ functionId: item.functionId, value: item.dataValue }) }}
          <small v-if="item.reportTime">上报 <time>{{ item.reportTime }}</time></small>
          <small v-else>上报时间未知</small>
        </dd>
      </div>
    </dl>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { readingLabel, displayValue } from '../iot/readings'

const props = defineProps({ device: { type: Object, required: true } })
const scope = computed(() => ['随身', '楼层', '房间', '床位'][props.device.physicalLocationType + 1])
const readings = computed(() => props.device.deviceDataVos.map(item => ({
  ...item, reportTime: formatReportTime(item.alarmTime)
})))
const lastTime = computed(() => readings.value.map(item => item.reportTime).sort().at(-1))

function formatReportTime(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?$/.test(value)) return ''
  // 接口已是上海时间。仅用 UTC 校验日期是否发生进位，避免浏览器时区改变读数时间。
  const time = value.slice(0, 19)
  const date = new Date(time + 'Z')
  if (Number.isNaN(date.getTime()) || !date.toISOString().startsWith(time)) return ''
  return time.replace('T', ' ')
}
</script>

<style scoped>
.sensor { margin: 8px; padding: 10px; border-radius: 6px; }
.sensor.alerting { background: var(--el-color-danger-light-9); }
.sensor.alerting strong { color: var(--el-color-danger); }
.sensor header { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; font-size: 14px; }
.sensor header strong { font-weight: 500; overflow-wrap: anywhere; }
.sensor header > span:last-child { color: var(--el-text-color-secondary); margin-left: auto; font-size: 12px; }
dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 124px), 1fr)); gap: 10px; margin: 12px 0 0; }
dl div { background: var(--el-fill-color-lighter); padding: 12px; border-radius: 8px; }
dt { color: var(--el-text-color-regular); font-size: 13px; }
dd { margin: 6px 0 0; color: var(--el-text-color-primary); font-size: 18px; font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
dd small { display: block; margin-top: 4px; color: var(--el-text-color-regular); font-size: 12px; font-weight: 400; }
@media (max-width: 560px) {
  dl { grid-template-columns: repeat(auto-fit, minmax(min(100%, 114px), 1fr)); gap: 6px; }
  dl div { padding: 9px 7px; }
  dd { font-size: 15px; }
}
</style>
