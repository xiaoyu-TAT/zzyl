import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import { parseTime } from '../src/utils/ruoyi.js'

// 只在进程内加载真实组件，不监听端口或读取本地环境配置。
const vite = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  configFile: false,
  envFile: false,
  plugins: [vue()],
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true }
})
after(() => vite.close())
const { default: SensorValues } = await vite.ssrLoadModule('/src/views/nursing/floor/SensorValues.vue')

async function renderSensor(deviceDataVos, alerting = false) {
  const device = { deviceName: '测试设备', physicalLocationType: 2, alerting, deviceDataVos }
  const app = createSSRApp(SensorValues, { device })
  app.config.globalProperties.parseTime = parseTime
  app.component('ElTag', (_, { slots }) => slots.default())
  const html = await renderToString(app)
  // 仅断言用户可读的文字，排除 title 等属性里的时间。
  const text = part => part.replace(/<[^>]+>/g, ' ').trim().replace(/\s+/g, ' ')
  return {
    header: text(html.match(/<header\b.*?<\/header>/s)[0]),
    readings: [...html.matchAll(/<div\b.*?<\/div>/gs)].map(([item]) => text(item))
  }
}

test('同一设备跨日的指标各自显示上海上报时间，设备取最新一项', async () => {
  const { header, readings } = await renderSensor([
    { serviceId: 'a', functionId: 'HeartRate', dataValue: '72', alarmTime: '2026-12-26T00:00:02.1' },
    { serviceId: 'a', functionId: 'BodyTemp', dataValue: '36.5', alarmTime: '2026-12-25T23:59:58.123' }
  ], true)
  assert.match(header, /报警待处理 最后上报 2026-12-26 00:00:02/)
  assert.deepEqual(readings, ['心率 72次/分 上报 2026-12-26 00:00:02', '体温 36.5℃ 上报 2026-12-25 23:59:58'])
})

test('缺失或非法时间不借用其他读数的时间，也不覆盖设备最新时间', async () => {
  const { header, readings } = await renderSensor([
    { functionId: 'BatteryPercentage', dataValue: 0, alarmTime: '2024-02-29T08:00:00' },
    { functionId: 'xueyang', dataValue: null },
    { functionId: 'HeartRate', dataValue: '66', alarmTime: null },
    { functionId: 'BodyTemp', dataValue: '37', alarmTime: '2026-02-29T23:00:00' },
    { functionId: 'SmokeSensorState', dataValue: '0', alarmTime: 'invalid' },
    { functionId: 'CurrentHumidity', dataValue: null, alarmTime: '2023-03-12T02:30:00' }
  ])
  assert.match(header, /最后上报 2024-02-29 08:00:00/)
  assert.deepEqual(readings, [
    '电量 0% 上报 2024-02-29 08:00:00', '血氧 — 上报时间未知', '心率 66次/分 上报时间未知',
    '体温 37℃ 上报时间未知', '烟雾状态 正常 上报时间未知', '湿度 — 上报 2023-03-12 02:30:00'
  ])
})

test('已有读数但时间未知与暂无上报分开显示', async () => {
  const unknown = await renderSensor([{ functionId: 'HeartRate', dataValue: '70', alarmTime: '' }])
  assert.match(unknown.header, /上报时间未知/)
  assert.deepEqual(unknown.readings, ['心率 70次/分 上报时间未知'])

  const { header, readings } = await renderSensor([])
  assert.match(header, /暂无上报/)
  assert.deepEqual(readings, [])
})
