<template>
  <div class="version-page">
    <div class="page-header">
      <div>
        <h2>版本更新</h2>
        <p>维护客户端首页通知和版本更新列表</p>
      </div>
      <div class="header-actions">
        <el-button :icon="Refresh" :loading="loading" @click="loadVersions">刷新</el-button>
        <el-button type="primary" :icon="Plus" @click="openCreate">添加版本</el-button>
      </div>
    </div>

    <el-card shadow="never" class="panel-card">
      <el-table v-loading="loading" :data="versions" row-key="id" stripe>
        <el-table-column label="版本号" width="160">
          <template #default="{ row }">
            <el-tag type="warning" effect="plain">v{{ row.version }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="content" label="版本文本" min-width="360">
          <template #default="{ row }">
            <span class="version-content">{{ row.content }}</span>
          </template>
        </el-table-column>

        <el-table-column label="更新时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.updatedAt) }}</template>
        </el-table-column>

        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" :icon="View" @click="openDetail(row)">详情</el-button>
            <el-button link type="primary" :icon="Edit" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" :icon="Delete" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-empty v-if="!loading && versions.length === 0" description="暂无版本更新记录" />
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? '编辑版本' : '添加版本'"
      width="560px"
      destroy-on-close
      @closed="resetForm"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="版本号" prop="version">
          <el-input v-model="form.version" maxlength="30" placeholder="例如：1.0.2" />
        </el-form-item>
        <el-form-item label="版本文本" prop="content">
          <el-input
            v-model="form.content"
            type="textarea"
            :rows="7"
            maxlength="20000"
            show-word-limit
            placeholder="请输入本次版本更新内容"
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailVisible" title="版本详情" size="460px">
      <div v-loading="detailLoading" class="detail-body">
        <template v-if="detail">
          <h3 class="detail-version">v{{ detail.version }}</h3>
          <div class="detail-meta">
            <span>创建时间：{{ formatDateTime(detail.createdAt) }}</span>
            <span>更新时间：{{ formatDateTime(detail.updatedAt) }}</span>
          </div>
          <el-divider content-position="left">更新内容</el-divider>
          <div class="detail-content">{{ detail.content }}</div>
        </template>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Delete, Edit, Plus, Refresh, View } from '@element-plus/icons-vue'
import { createVersion, deleteVersion, getVersion, getVersions, updateVersion } from '../api'
import { formatDateTime } from '../utils/format'

const loading = ref(false)
const submitting = ref(false)
const detailLoading = ref(false)
const versions = ref([])
const dialogVisible = ref(false)
const detailVisible = ref(false)
const detail = ref(null)
const formRef = ref(null)
// 为空表示新增，有值表示正在编辑该条版本
const editingId = ref(null)

const form = reactive({
  version: '',
  content: ''
})

const rules = {
  version: [{ required: true, message: '请输入版本号', trigger: 'blur' }],
  content: [{ required: true, message: '请输入版本文本', trigger: 'blur' }]
}

async function loadVersions() {
  loading.value = true

  try {
    versions.value = await getVersions()
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    loading.value = false
  }
}

function resetForm() {
  editingId.value = null
  form.version = ''
  form.content = ''
  if (formRef.value) {
    formRef.value.clearValidate()
  }
}

function openCreate() {
  resetForm()
  dialogVisible.value = true
}

function openEdit(row) {
  editingId.value = row.id
  form.version = row.version
  form.content = row.content
  dialogVisible.value = true

  // 列表里只保证了列表字段，这里再取一次最新的详情，避免版本文本被截断
  getVersion(row.id)
    .then((data) => {
      if (!data || editingId.value !== row.id) return
      form.version = data.version
      form.content = data.content
      if (formRef.value) {
        formRef.value.clearValidate()
      }
    })
    .catch(() => {
      // 错误提示由 axios 拦截器统一处理
    })
}

async function handleSubmit() {
  if (!formRef.value || submitting.value) return

  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true

  try {
    const payload = {
      version: form.version.trim(),
      content: form.content.trim()
    }

    if (editingId.value) {
      await updateVersion(editingId.value, payload)
      ElMessage.success('版本已修改')
    } else {
      await createVersion(payload)
      ElMessage.success('版本已添加')
    }

    dialogVisible.value = false
    await loadVersions()
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    submitting.value = false
  }
}

async function openDetail(row) {
  detailVisible.value = true
  detailLoading.value = true
  detail.value = null

  try {
    detail.value = await getVersion(row.id)
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    detailLoading.value = false
  }
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(`确定删除版本 v${row.version} 吗？`, '删除版本', {
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
      type: 'warning'
    })
    await deleteVersion(row.id)
    ElMessage.success('版本已删除')
    await loadVersions()
  } catch (error) {
    // 用户取消或接口报错，不做额外处理
  }
}

onMounted(loadVersions)
</script>

<style scoped>
.header-actions {
  display: flex;
  gap: 10px;
}

.version-content {
  display: -webkit-box;
  overflow: hidden;
  line-height: 1.6;
  color: #475569;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.detail-body {
  min-height: 160px;
}

.detail-version {
  margin: 0;
  font-size: 24px;
  color: #0f172a;
}

.detail-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 12px;
  font-size: 12px;
  color: #94a3b8;
}

.detail-content {
  font-size: 14px;
  line-height: 1.9;
  color: #475569;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
