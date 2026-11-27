<template>
  <div class="recipe-list-page">
    <div class="page-header">
      <div>
        <h2>菜谱列表</h2>
        <p>管理菜谱名称、图片、分类、耗时、卡路里和图文详情</p>
      </div>
      <el-button type="primary" :icon="Plus" @click="router.push('/recipes/create')">
        新增菜谱
      </el-button>
    </div>

    <el-card shadow="never" class="panel-card">
      <div class="filter-bar">
        <el-select
          v-model="filters.categoryId"
          placeholder="全部分类"
          clearable
          class="category-select"
          @change="loadRecipes"
        >
          <el-option
            v-for="category in categories"
            :key="category.id"
            :label="category.name"
            :value="category.id"
          />
        </el-select>

        <el-input
          v-model="filters.keyword"
          placeholder="搜索菜谱名称"
          clearable
          :prefix-icon="Search"
          class="keyword-input"
          @keyup.enter="loadRecipes"
          @clear="loadRecipes"
        />

        <el-button type="primary" :icon="Search" @click="loadRecipes">查询</el-button>
        <el-button :icon="Refresh" @click="resetFilters">重置</el-button>
      </div>

      <el-table v-loading="loading" :data="recipes" row-key="id" stripe>
        <el-table-column label="图片" width="96">
          <template #default="{ row }">
            <el-image
              v-if="row.image"
              :src="resolveImageUrl(row.image)"
              :preview-src-list="[resolveImageUrl(row.image)]"
              preview-teleported
              fit="cover"
              class="recipe-image"
            >
              <template #error>
                <div class="image-placeholder"><el-icon><Picture /></el-icon></div>
              </template>
            </el-image>
            <div v-else class="image-placeholder"><el-icon><Picture /></el-icon></div>
          </template>
        </el-table-column>

        <el-table-column prop="name" label="菜谱名称" min-width="170">
          <template #default="{ row }">
            <span class="recipe-name">{{ row.name }}</span>
          </template>
        </el-table-column>

        <el-table-column label="分类" min-width="200">
          <template #default="{ row }">
            <el-tag
              v-for="category in row.categories"
              :key="category.id"
              size="small"
              effect="plain"
              class="category-tag"
            >
              {{ category.name }}
            </el-tag>
            <span v-if="!row.categories || row.categories.length === 0" class="muted">未分类</span>
          </template>
        </el-table-column>

        <el-table-column label="制作耗时" width="110" align="center">
          <template #default="{ row }">{{ row.cookTime }} 分钟</template>
        </el-table-column>

        <el-table-column label="卡路里" width="110" align="center">
          <template #default="{ row }">{{ row.calories }} 千卡</template>
        </el-table-column>

        <el-table-column label="更新时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.updatedAt) }}</template>
        </el-table-column>

        <el-table-column label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" :icon="View" @click="openDetail(row)">详情</el-button>
            <el-button link type="primary" :icon="Edit" @click="editRecipe(row)">编辑</el-button>
            <el-button link type="danger" :icon="Delete" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-empty v-if="!loading && recipes.length === 0" description="暂无菜谱" />
    </el-card>

    <el-drawer v-model="detailVisible" title="菜谱详情" :size="drawerSize">
      <div v-loading="detailLoading" class="detail-body">
        <template v-if="detail">
          <el-image
            v-if="detail.image"
            :src="resolveImageUrl(detail.image)"
            :preview-src-list="[resolveImageUrl(detail.image)]"
            preview-teleported
            fit="cover"
            class="detail-image"
          />
          <div v-else class="detail-image detail-image-empty">
            <el-icon :size="40"><Picture /></el-icon>
          </div>

          <h3 class="detail-name">{{ detail.name }}</h3>

          <div class="detail-tags">
            <el-tag
              v-for="category in detail.categories"
              :key="category.id"
              size="small"
              effect="plain"
            >
              {{ category.name }}
            </el-tag>
          </div>

          <div class="detail-meta">
            <span>制作耗时：{{ detail.cookTime }} 分钟</span>
            <span>卡路里：{{ detail.calories }} 千卡</span>
            <span v-if="detail.createdAt">创建时间：{{ formatDateTime(detail.createdAt) }}</span>
          </div>

          <el-divider content-position="left">食材清单</el-divider>

          <el-table v-if="detail.ingredients.length" :data="detail.ingredients" size="small" border>
            <el-table-column type="index" label="#" width="50" align="center" />
            <el-table-column prop="name" label="食材" min-width="140" />
            <el-table-column prop="amount" label="用量" min-width="120" />
          </el-table>
          <el-empty v-else description="暂无食材清单" :image-size="70" />

          <el-divider content-position="left">详细图文</el-divider>

          <div v-if="detail.content" class="rich-content" v-html="detail.content"></div>
          <el-empty v-else description="暂无详细图文" :image-size="70" />
        </template>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Delete, Edit, Picture, Plus, Refresh, Search, View } from '@element-plus/icons-vue'
import { deleteRecipe, getCategories, getRecipe, getRecipes } from '../api'
import { formatDateTime } from '../utils/format'
import { resolveImageUrl } from '../utils/image'

const router = useRouter()

const loading = ref(false)
const recipes = ref([])
const categories = ref([])
const detailVisible = ref(false)
const detailLoading = ref(false)
const detail = ref(null)
const drawerSize = ref('620px')

const filters = reactive({
  categoryId: '',
  keyword: ''
})

async function loadCategories() {
  try {
    categories.value = await getCategories()
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  }
}

async function loadRecipes() {
  loading.value = true

  try {
    recipes.value = await getRecipes({
      categoryId: filters.categoryId || undefined,
      keyword: filters.keyword.trim() || undefined
    })
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    loading.value = false
  }
}

function resetFilters() {
  filters.categoryId = ''
  filters.keyword = ''
  loadRecipes()
}

async function openDetail(row) {
  detailVisible.value = true
  detailLoading.value = true
  detail.value = null

  try {
    detail.value = await getRecipe(row.id)
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    detailLoading.value = false
  }
}

function editRecipe(row) {
  router.push(`/recipes/edit/${row.id}`)
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(`确定删除菜谱“${row.name}”吗？删除后不可恢复。`, '删除菜谱', {
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
      type: 'warning'
    })

    await deleteRecipe(row.id)
    ElMessage.success('菜谱已删除')
    await loadRecipes()
  } catch (error) {
    // 用户取消或接口报错，不做额外处理
  }
}

onMounted(() => {
  if (window.innerWidth < 768) {
    drawerSize.value = '92%'
  }

  loadCategories()
  loadRecipes()
})
</script>

<style scoped>
.category-select {
  width: 180px;
}

.keyword-input {
  width: 240px;
}

.recipe-image {
  width: 60px;
  height: 60px;
  border-radius: 8px;
}

.image-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
  color: #cbd5e1;
  background: #f1f5f9;
  border-radius: 8px;
}

.recipe-name {
  font-weight: 500;
  color: #1e293b;
}

.category-tag {
  margin: 2px 4px 2px 0;
}

.muted {
  font-size: 12px;
  color: #94a3b8;
}

.detail-body {
  min-height: 200px;
}

.detail-image {
  width: 100%;
  height: 260px;
  border-radius: 12px;
}

.detail-image-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #cbd5e1;
  background: #f1f5f9;
}

.detail-name {
  margin: 18px 0 10px;
  font-size: 22px;
  color: #0f172a;
}

.detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}

.detail-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  font-size: 13px;
  color: #64748b;
}

.rich-content {
  font-size: 14px;
  line-height: 1.9;
  color: #475569;
}

.rich-content :deep(h1),
.rich-content :deep(h2),
.rich-content :deep(h3) {
  margin: 16px 0 8px;
  font-size: 16px;
  color: #1e293b;
}

.rich-content :deep(p) {
  margin: 8px 0;
}

.rich-content :deep(ol),
.rich-content :deep(ul) {
  padding-left: 22px;
}

.rich-content :deep(img) {
  max-width: 100%;
  border-radius: 8px;
}

.rich-content :deep(table) {
  width: 100%;
  border-collapse: collapse;
}

.rich-content :deep(td),
.rich-content :deep(th) {
  padding: 6px 10px;
  border: 1px solid #e2e8f0;
}

@media (max-width: 768px) {
  .category-select,
  .keyword-input {
    width: 100%;
  }
}
</style>
