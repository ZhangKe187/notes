<template>
  <div class="user-page">
    <div class="page-header">
      <div>
        <h2>用户管理</h2>
        <p>查看登录过小程序的用户信息和使用情况</p>
      </div>
      <el-button :icon="Refresh" :loading="loading" @click="loadUsers">刷新</el-button>
    </div>

    <el-card shadow="never" class="panel-card">
      <div class="filter-bar">
        <el-input
          v-model="keyword"
          placeholder="搜索昵称或手机号"
          clearable
          :prefix-icon="Search"
          class="keyword-input"
          @keyup.enter="loadUsers"
          @clear="loadUsers"
        />
        <el-button type="primary" :icon="Search" @click="loadUsers">查询</el-button>
        <el-button @click="resetKeyword">重置</el-button>
      </div>

      <el-table v-loading="loading" :data="users" row-key="id" stripe>
        <el-table-column label="头像" width="90">
          <template #default="{ row }">
            <el-avatar
              :size="42"
              :src="resolveImageUrl(row.avatar)"
              :icon="UserFilled"
              class="user-avatar"
            />
          </template>
        </el-table-column>

        <el-table-column prop="nickname" label="昵称" min-width="160">
          <template #default="{ row }">
            <span class="user-name">{{ row.nickname }}</span>
          </template>
        </el-table-column>

        <el-table-column label="手机号" width="150">
          <template #default="{ row }">
            <span :class="{ muted: !row.phone }">{{ row.phone || '未绑定' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="待办数量" width="110" align="center">
          <template #default="{ row }">
            <el-tag type="info" effect="plain">{{ row.todoCount }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="收藏数量" width="110" align="center">
          <template #default="{ row }">
            <el-tag type="warning" effect="plain">{{ row.favoriteCount }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="注册时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>

        <el-table-column label="最后登录" width="170">
          <template #default="{ row }">{{ formatDateTime(row.lastLoginAt) }}</template>
        </el-table-column>

        <el-table-column label="操作" width="230" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="goFeedback(row)">
              意见反馈{{ row.feedbackCount ? `(${row.feedbackCount})` : '' }}
            </el-button>
            <el-button link type="primary" @click="goMenus(row)">
              我的菜单{{ row.menuCount ? `(${row.menuCount})` : '' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-empty v-if="!loading && users.length === 0" description="暂无用户" />
    </el-card>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Refresh, Search, UserFilled } from '@element-plus/icons-vue'
import { getUsers } from '../api'
import { formatDateTime } from '../utils/format'
import { resolveImageUrl } from '../utils/image'

const router = useRouter()
const loading = ref(false)
const users = ref([])
const keyword = ref('')

async function loadUsers() {
  loading.value = true

  try {
    users.value = await getUsers({
      keyword: keyword.value.trim() || undefined
    })
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    loading.value = false
  }
}

function resetKeyword() {
  keyword.value = ''
  loadUsers()
}

function goFeedback(row) {
  router.push({ path: '/feedback', query: { userId: row.id } })
}

function goMenus(row) {
  router.push({ path: '/menus', query: { userId: row.id } })
}

onMounted(loadUsers)
</script>

<style scoped>
.keyword-input {
  width: 240px;
}

.user-avatar {
  color: #fff;
  background: linear-gradient(135deg, #FA9C2B, #E8820C);
}

.user-name {
  font-weight: 500;
  color: #1e293b;
}

.muted {
  font-size: 12px;
  color: #94a3b8;
}

@media (max-width: 768px) {
  .keyword-input {
    width: 100%;
  }
}
</style>
