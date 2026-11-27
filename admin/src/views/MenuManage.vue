<template>
  <div class="menu-page">
    <div class="page-header">
      <div>
        <h2>我的菜单</h2>
        <p>查看小程序用户生成的点菜菜单和菜品明细</p>
      </div>
      <el-button :icon="Refresh" :loading="loading" @click="loadMenus">刷新</el-button>
    </div>

    <el-card shadow="never" class="panel-card">
      <div class="filter-bar">
        <el-input
          v-model="keyword"
          placeholder="搜索菜单标题或用户昵称"
          clearable
          :prefix-icon="Search"
          class="keyword-input"
          @keyup.enter="loadMenus"
          @clear="loadMenus"
        />
        <el-button type="primary" :icon="Search" @click="loadMenus">查询</el-button>
        <el-tag v-if="userId" closable type="warning" @close="clearUserFilter">
          用户 ID：{{ userId }}
        </el-tag>
      </div>

      <el-table v-loading="loading" :data="menus" row-key="id" stripe>
        <el-table-column label="用户" width="180">
          <template #default="{ row }">
            <div class="user-cell">
              <el-avatar :size="34" :src="resolveImageUrl(row.avatar)" :icon="UserFilled" />
              <div class="user-meta">
                <span class="user-name">{{ row.nickname }}</span>
                <span class="user-id">ID {{ row.userId }}</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="title" label="菜单标题" min-width="180">
          <template #default="{ row }">
            <span class="menu-title">{{ row.title || '未命名菜单' }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="preview" label="菜品" min-width="260">
          <template #default="{ row }">
            <span class="menu-preview">{{ row.preview || '暂无菜品' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="数量" width="90" align="center">
          <template #default="{ row }">
            <el-tag type="warning" effect="plain">{{ row.itemCount }} 道</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="创建时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>

        <el-table-column label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" :icon="View" @click="openDetail(row)">详情</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-empty v-if="!loading && menus.length === 0" description="暂无菜单记录" />
    </el-card>

    <el-drawer v-model="detailVisible" title="菜单详情" size="560px">
      <div v-loading="detailLoading" class="detail-body">
        <template v-if="detail">
          <div class="detail-head">
            <h3>{{ detail.title || '未命名菜单' }}</h3>
            <el-tag type="warning" effect="plain">{{ detail.itemCount }} 道菜</el-tag>
          </div>

          <div class="detail-user">
            <el-avatar :size="30" :src="resolveImageUrl(detail.avatar)" :icon="UserFilled" />
            <span class="detail-user-name">{{ detail.nickname }}（ID {{ detail.userId }}）</span>
          </div>

          <div class="detail-meta">
            <span>创建时间：{{ formatDateTime(detail.createdAt) }}</span>
            <span>分享令牌：{{ detail.shareToken }}</span>
          </div>

          <el-divider content-position="left">菜品清单</el-divider>

          <div class="dish-list">
            <div v-for="(item, index) in detail.items" :key="item.id" class="dish-item">
              <span class="dish-index">{{ index + 1 }}</span>
              <el-image
                v-if="item.image"
                :src="resolveImageUrl(item.image)"
                :preview-src-list="[resolveImageUrl(item.image)]"
                preview-teleported
                fit="cover"
                class="dish-image"
              />
              <div v-else class="dish-image dish-image-empty">
                <el-icon><Picture /></el-icon>
              </div>
              <div class="dish-info">
                <span class="dish-name">{{ item.name }}</span>
                <span class="dish-recipe">{{ item.recipeId ? `菜谱 ID ${item.recipeId}` : '菜谱已删除' }}</span>
              </div>
            </div>
          </div>

          <el-empty v-if="detail.items.length === 0" description="暂无菜品" :image-size="70" />
        </template>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Picture, Refresh, Search, UserFilled, View } from '@element-plus/icons-vue'
import { getMenu, getMenus } from '../api'
import { formatDateTime } from '../utils/format'
import { resolveImageUrl } from '../utils/image'

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const detailLoading = ref(false)
const keyword = ref('')
const userId = ref('')
const menus = ref([])
const detailVisible = ref(false)
const detail = ref(null)

async function loadMenus() {
  loading.value = true
  userId.value = route.query.userId ? String(route.query.userId) : ''

  try {
    menus.value = await getMenus({
      userId: userId.value || undefined,
      keyword: keyword.value.trim() || undefined
    })
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    loading.value = false
  }
}

async function openDetail(row) {
  detailVisible.value = true
  detailLoading.value = true
  detail.value = null

  try {
    detail.value = await getMenu(row.id)
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    detailLoading.value = false
  }
}

function clearUserFilter() {
  router.replace('/menus')
}

watch(
  () => route.query.userId,
  () => loadMenus()
)

onMounted(loadMenus)
</script>

<style scoped>
.keyword-input {
  width: 280px;
}

.user-cell {
  display: flex;
  gap: 10px;
  align-items: center;
}

.user-meta {
  display: flex;
  flex-direction: column;
}

.user-name {
  font-weight: 500;
  color: #1e293b;
}

.user-id {
  font-size: 12px;
  color: #94a3b8;
}

.menu-title {
  font-weight: 500;
  color: #1e293b;
}

.menu-preview {
  font-size: 13px;
  color: #64748b;
}

.detail-body {
  min-height: 200px;
}

.detail-head {
  display: flex;
  gap: 12px;
  align-items: center;
}

.detail-head h3 {
  margin: 0;
  font-size: 21px;
  color: #0f172a;
}

.detail-user {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-top: 14px;
}

.detail-user-name {
  font-size: 13px;
  color: #475569;
}

.detail-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 14px;
  font-size: 12px;
  color: #94a3b8;
  word-break: break-all;
}

.dish-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dish-item {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 12px;
  background: #f8fafc;
  border-radius: 10px;
}

.dish-index {
  width: 24px;
  font-size: 12px;
  color: #E8820C;
  text-align: center;
}

.dish-image {
  width: 56px;
  height: 56px;
  border-radius: 8px;
}

.dish-image-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #cbd5e1;
  background: #eef2f7;
}

.dish-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.dish-name {
  font-weight: 500;
  color: #1e293b;
}

.dish-recipe {
  font-size: 12px;
  color: #94a3b8;
}

@media (max-width: 768px) {
  .keyword-input {
    width: 100%;
  }
}
</style>
