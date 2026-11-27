<template>
  <div v-loading="loading" class="dashboard">
    <div class="page-head">
      <div>
        <h2>数据概览</h2>
        <p>数据全部来自用户真实使用，活跃趋势展示近 7 天，菜谱排行为全部时间</p>
      </div>
      <el-button :icon="Refresh" :loading="loading" @click="loadDashboard">刷新数据</el-button>
    </div>

    <div class="stat-grid">
      <el-card v-for="item in statCards" :key="item.label" shadow="never" class="stat-card">
        <div class="stat-icon" :style="{ background: item.bg, color: item.color }">
          <el-icon :size="24"><component :is="item.icon" /></el-icon>
        </div>
        <div class="stat-info">
          <div class="stat-label">{{ item.label }}</div>
          <div class="stat-value">{{ formatNumber(item.value) }}</div>
        </div>
      </el-card>
    </div>

    <div class="chart-grid">
      <el-card shadow="never" class="chart-card">
        <template #header>
          <div class="card-head">
            <span>便签活跃用户</span>
            <span class="card-sub">近 7 天</span>
          </div>
        </template>
        <div ref="noteChartRef" class="chart"></div>
      </el-card>

      <el-card shadow="never" class="chart-card">
        <template #header>
          <div class="card-head">
            <span>待办活跃用户</span>
            <span class="card-sub">近 7 天</span>
          </div>
        </template>
        <div ref="todoChartRef" class="chart"></div>
      </el-card>

      <el-card shadow="never" class="chart-card">
        <template #header>
          <div class="card-head">
            <span>菜谱活跃用户</span>
            <span class="card-sub">近 7 天</span>
          </div>
        </template>
        <div ref="recipeChartRef" class="chart"></div>
      </el-card>

      <el-card shadow="never" class="chart-card">
        <template #header>
          <div class="card-head">
            <span>菜单活跃用户</span>
            <span class="card-sub">近 7 天</span>
          </div>
        </template>
        <div ref="menuChartRef" class="chart"></div>
      </el-card>
    </div>

    <el-card shadow="never" class="chart-card top-card">
      <template #header>
        <div class="card-head">
          <span>菜谱访问排行 Top10</span>
          <span class="card-sub">全部时间</span>
        </div>
      </template>

      <div v-show="data.recipeTop.length > 0" ref="topChartRef" class="top-chart"></div>
      <el-empty v-if="data.recipeTop.length === 0" description="暂无菜谱访问数据" :image-size="90" />
    </el-card>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import * as echarts from 'echarts'
import { Dish, Food, List, Notebook, Refresh, Star, User } from '@element-plus/icons-vue'
import { getDashboard } from '../api'

const loading = ref(false)
const todoChartRef = ref(null)
const recipeChartRef = ref(null)
const noteChartRef = ref(null)
const menuChartRef = ref(null)
const topChartRef = ref(null)

let todoChart = null
let recipeChart = null
let noteChart = null
let menuChart = null
let topChart = null
let resizeObserver = null

const data = ref({
  todoActive: [],
  noteActive: [],
  recipeActive: [],
  menuActive: [],
  recipeTop: [],
  totals: {
    users: 0,
    todos: 0,
    notes: 0,
    recipes: 0,
    menus: 0,
    favorites: 0
  }
})

const statCards = computed(() => [
  {
    label: '用户总数',
    value: data.value.totals.users,
    icon: User,
    bg: '#FFF4E5',
    color: '#FA9C2B'
  },
  {
    label: '便签总数',
    value: data.value.totals.notes,
    icon: Notebook,
    bg: '#ECFDF5',
    color: '#10B981'
  },
  {
    label: '待办总数',
    value: data.value.totals.todos,
    icon: List,
    bg: '#FFF7ED',
    color: '#EA580C'
  },
  {
    label: '菜谱总数',
    value: data.value.totals.recipes,
    icon: Food,
    bg: '#FFFBEB',
    color: '#F59E0B'
  },
  {
    label: '菜单总数',
    value: data.value.totals.menus,
    icon: Dish,
    bg: '#EEF2FF',
    color: '#6366F1'
  },
  {
    label: '收藏总数',
    value: data.value.totals.favorites,
    icon: Star,
    bg: '#fef2f2',
    color: '#dc2626'
  }
])

function formatNumber(value) {
  return Number(value || 0).toLocaleString('zh-CN')
}

// 把十六进制颜色转成带透明度的 rgba，用于折线图渐变
function hexToRgba(hex, alpha) {
  const value = hex.replace('#', '')
  const red = parseInt(value.slice(0, 2), 16)
  const green = parseInt(value.slice(2, 4), 16)
  const blue = parseInt(value.slice(4, 6), 16)
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

function buildLineOption(rows, color, name) {
  const dates = rows.map((item) => item.date.slice(5))
  const values = rows.map((item) => Number(item.count || 0))

  return {
    tooltip: {
      trigger: 'axis',
      valueFormatter: (value) => `${value} 人`
    },
    grid: {
      top: 24,
      right: 24,
      bottom: 12,
      left: 12,
      containLabel: true
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: dates,
      axisLine: {
        lineStyle: { color: '#e2e8f0' }
      },
      axisTick: { show: false },
      axisLabel: {
        color: '#94a3b8',
        fontSize: 12
      }
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: {
        color: '#94a3b8',
        fontSize: 12
      },
      splitLine: {
        lineStyle: {
          color: '#eef2f7',
          type: 'dashed'
        }
      }
    },
    series: [
      {
        name,
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 7,
        data: values,
        lineStyle: {
          width: 3,
          color
        },
        itemStyle: {
          color,
          borderColor: '#fff',
          borderWidth: 2
        },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: hexToRgba(color, 0.28) },
            { offset: 1, color: hexToRgba(color, 0.02) }
          ])
        }
      }
    ]
  }
}

function buildTopOption(rows) {
  const sorted = [...rows].reverse()
  const names = sorted.map((item) => item.name)
  const values = sorted.map((item) => Number(item.count || 0))

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      valueFormatter: (value) => `${value} 次`
    },
    grid: {
      top: 20,
      right: 36,
      bottom: 12,
      left: 12,
      containLabel: true
    },
    xAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: {
        color: '#94a3b8',
        fontSize: 12
      },
      splitLine: {
        lineStyle: {
          color: '#eef2f7',
          type: 'dashed'
        }
      }
    },
    yAxis: {
      type: 'category',
      data: names,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: '#475569',
        fontSize: 12,
        width: 120,
        overflow: 'truncate'
      }
    },
    series: [
      {
        name: '访问次数',
        type: 'bar',
        data: values,
        barWidth: 16,
        itemStyle: {
          borderRadius: [0, 8, 8, 0],
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: '#FA9C2B' },
            { offset: 1, color: '#E8820C' }
          ])
        }
      }
    ]
  }
}

function renderCharts() {
  if (todoChartRef.value) {
    todoChart = todoChart || echarts.init(todoChartRef.value)
    todoChart.setOption(buildLineOption(data.value.todoActive, '#FA9C2B', '待办活跃用户'), true)
  }

  if (recipeChartRef.value) {
    recipeChart = recipeChart || echarts.init(recipeChartRef.value)
    recipeChart.setOption(
      buildLineOption(data.value.recipeActive, '#EA580C', '菜谱活跃用户'),
      true
    )
  }

  if (noteChartRef.value) {
    noteChart = noteChart || echarts.init(noteChartRef.value)
    noteChart.setOption(buildLineOption(data.value.noteActive, '#10B981', '便签活跃用户'), true)
  }

  if (menuChartRef.value) {
    menuChart = menuChart || echarts.init(menuChartRef.value)
    menuChart.setOption(buildLineOption(data.value.menuActive, '#6366F1', '菜单活跃用户'), true)
  }

  if (topChartRef.value && data.value.recipeTop.length > 0) {
    topChart = topChart || echarts.init(topChartRef.value)
    topChart.setOption(buildTopOption(data.value.recipeTop), true)
    topChart.resize()
  }
}

function resizeCharts() {
  if (todoChart) todoChart.resize()
  if (recipeChart) recipeChart.resize()
  if (noteChart) noteChart.resize()
  if (menuChart) menuChart.resize()
  if (topChart) topChart.resize()
}

async function loadDashboard() {
  if (loading.value) return

  loading.value = true

  try {
    data.value = await getDashboard()
    await nextTick()
    renderCharts()
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadDashboard()
  window.addEventListener('resize', resizeCharts)

  // 侧边栏收起/展开时图表容器宽度会变化，用 ResizeObserver 自动重绘
  if (window.ResizeObserver) {
    resizeObserver = new ResizeObserver(() => resizeCharts())
    if (todoChartRef.value) resizeObserver.observe(todoChartRef.value)
    if (recipeChartRef.value) resizeObserver.observe(recipeChartRef.value)
    if (noteChartRef.value) resizeObserver.observe(noteChartRef.value)
    if (menuChartRef.value) resizeObserver.observe(menuChartRef.value)
    if (topChartRef.value) resizeObserver.observe(topChartRef.value)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', resizeCharts)

  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }

  if (todoChart) todoChart.dispose()
  if (recipeChart) recipeChart.dispose()
  if (noteChart) noteChart.dispose()
  if (menuChart) menuChart.dispose()
  if (topChart) topChart.dispose()

  todoChart = null
  recipeChart = null
  noteChart = null
  menuChart = null
  topChart = null
})
</script>

<style scoped>
.dashboard {
  min-height: 100%;
}

.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18px;
}

.page-head h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: #0f172a;
}

.page-head p {
  margin: 6px 0 0;
  font-size: 13px;
  color: #94a3b8;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.stat-card {
  border: 1px solid #eef1f6;
  border-radius: 14px;
}

.stat-card :deep(.el-card__body) {
  display: flex;
  gap: 16px;
  align-items: center;
  padding: 20px;
}

.stat-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 14px;
}

.stat-label {
  font-size: 13px;
  color: #94a3b8;
}

.stat-value {
  margin-top: 6px;
  font-size: 26px;
  font-weight: 700;
  line-height: 1;
  color: #0f172a;
}

.chart-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-top: 16px;
}

.chart-card {
  border: 1px solid #eef1f6;
  border-radius: 14px;
}

.chart-card :deep(.el-card__header) {
  padding: 16px 20px;
  border-bottom: 1px solid #f1f5f9;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 15px;
  font-weight: 600;
  color: #1e293b;
}

.card-sub {
  font-size: 12px;
  font-weight: 400;
  color: #94a3b8;
}

.chart {
  width: 100%;
  height: 300px;
  padding: 4px 8px 8px;
}

.top-card {
  margin-top: 16px;
}

.top-chart {
  width: 100%;
  height: 380px;
  padding: 4px 8px 8px;
}

@media (max-width: 1200px) {
  .stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .chart-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .stat-grid {
    grid-template-columns: 1fr;
  }

  .page-head {
    align-items: flex-start;
  }
}
</style>
