<template>
  <div class="feedback-page">
    <div class="page-header">
      <div>
        <h2>意见反馈</h2>
        <p>查看小程序用户提交的意见反馈和图片附件</p>
      </div>
      <el-button :icon="Refresh" :loading="loading" @click="loadFeedback">刷新</el-button>
    </div>

    <el-card shadow="never" class="panel-card">
      <div class="filter-bar">
        <el-input
          v-model="keyword"
          placeholder="搜索反馈内容或用户昵称"
          clearable
          :prefix-icon="Search"
          class="keyword-input"
          @keyup.enter="loadFeedback"
          @clear="loadFeedback"
        />
        <el-button type="primary" :icon="Search" @click="loadFeedback">查询</el-button>
        <el-tag v-if="userId" closable type="warning" @close="clearUserFilter">
          用户 ID：{{ userId }}
        </el-tag>
      </div>

      <el-table v-loading="loading" :data="feedbackList" row-key="id" stripe>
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

        <el-table-column prop="content" label="反馈内容" min-width="300">
          <template #default="{ row }">
            <div class="feedback-content">{{ row.content }}</div>
          </template>
        </el-table-column>

        <el-table-column label="图片" width="210">
          <template #default="{ row }">
            <div v-if="row.attachments.length" class="image-list">
              <el-image
                v-for="(image, index) in row.attachments"
                :key="image"
                :src="resolveImageUrl(image)"
                :preview-src-list="previewList(row.attachments)"
                :initial-index="index"
                preview-teleported
                fit="cover"
                class="feedback-image"
              />
            </div>
            <span v-else class="muted">无图片</span>
          </template>
        </el-table-column>

        <el-table-column label="提交时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>
      </el-table>

      <el-empty v-if="!loading && feedbackList.length === 0" description="暂无意见反馈" />
    </el-card>
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Refresh, Search, UserFilled } from '@element-plus/icons-vue'
import { getFeedback } from '../api'
import { formatDateTime } from '../utils/format'
import { resolveImageUrl } from '../utils/image'

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const keyword = ref('')
const userId = ref('')
const feedbackList = ref([])

function previewList(images) {
  return images.map((image) => resolveImageUrl(image))
}

async function loadFeedback() {
  loading.value = true
  userId.value = route.query.userId ? String(route.query.userId) : ''

  try {
    feedbackList.value = await getFeedback({
      userId: userId.value || undefined,
      keyword: keyword.value.trim() || undefined
    })
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    loading.value = false
  }
}

function clearUserFilter() {
  router.replace('/feedback')
}

watch(
  () => route.query.userId,
  () => loadFeedback()
)

onMounted(loadFeedback)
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

.feedback-content {
  line-height: 1.7;
  color: #475569;
  white-space: pre-wrap;
  word-break: break-word;
}

.image-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.feedback-image {
  width: 52px;
  height: 52px;
  border-radius: 8px;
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
