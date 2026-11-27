<template>
  <div class="category-page">
    <div class="page-header">
      <div>
        <h2>菜谱分类</h2>
        <p>客户端只展示有菜谱的分类，默认分类不可删除</p>
      </div>
      <el-button type="primary" :icon="Plus" @click="openCreate">新增分类</el-button>
    </div>

    <el-alert
      class="category-tip"
      type="info"
      show-icon
      :closable="false"
      title="删除分类后，该分类下的菜谱会自动归入“默认”分类；默认分类不可删除。"
    />

    <el-card shadow="never" class="panel-card">
      <el-table v-loading="loading" :data="categories" row-key="id" stripe>
        <el-table-column prop="name" label="分类名称" min-width="200">
          <template #default="{ row }">
            <span class="category-name">{{ row.name }}</span>
            <el-tag v-if="row.isDefault" type="warning" size="small" class="ml8">默认</el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="recipeCount" label="菜谱数量" width="120" align="center">
          <template #default="{ row }">
            <el-tag type="info" effect="plain">{{ row.recipeCount }} 道</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="创建时间" width="180">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>

        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" :icon="Edit" @click="openEdit(row)">编辑</el-button>
            <el-tooltip :disabled="!row.isDefault" content="默认分类不能删除" placement="top">
              <span class="delete-wrapper">
                <el-button
                  link
                  type="danger"
                  :icon="Delete"
                  :disabled="row.isDefault"
                  @click="handleDelete(row)"
                >
                  删除
                </el-button>
              </span>
            </el-tooltip>
          </template>
        </el-table-column>
      </el-table>

      <el-empty v-if="!loading && categories.length === 0" description="暂无分类" />
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? '编辑分类' : '新增分类'"
      width="420px"
      destroy-on-close
      @closed="resetDialog"
    >
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="80px"
        @keyup.enter="handleSubmit"
      >
        <el-form-item label="分类名称" prop="name">
          <el-input
            v-model="form.name"
            maxlength="50"
            show-word-limit
            placeholder="例如：家常菜、减脂餐"
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Delete, Edit, Plus } from '@element-plus/icons-vue'
import { createCategory, deleteCategory, getCategories, updateCategory } from '../api'
import { formatDateTime } from '../utils/format'

const loading = ref(false)
const submitting = ref(false)
const categories = ref([])
const dialogVisible = ref(false)
const editingId = ref(null)
const formRef = ref(null)

const form = reactive({
  name: ''
})

const rules = {
  name: [
    { required: true, message: '请输入分类名称', trigger: 'blur' },
    { min: 1, max: 50, message: '分类名称不能超过 50 个字符', trigger: 'blur' }
  ]
}

async function loadCategories() {
  loading.value = true

  try {
    categories.value = await getCategories()
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    loading.value = false
  }
}

function resetDialog() {
  editingId.value = null
  form.name = ''

  if (formRef.value) {
    formRef.value.clearValidate()
  }
}

function openCreate() {
  resetDialog()
  dialogVisible.value = true
}

function openEdit(row) {
  editingId.value = row.id
  form.name = row.name
  dialogVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value || submitting.value) return

  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true

  try {
    const data = { name: form.name.trim() }

    if (editingId.value) {
      await updateCategory(editingId.value, data)
      ElMessage.success('分类修改成功')
    } else {
      await createCategory(data)
      ElMessage.success('分类新增成功')
    }

    dialogVisible.value = false
    await loadCategories()
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    submitting.value = false
  }
}

async function handleDelete(row) {
  if (row.isDefault) return

  try {
    await ElMessageBox.confirm(
      `确定删除分类“${row.name}”吗？该分类下的 ${row.recipeCount} 道菜谱会自动归入“默认”分类。`,
      '删除分类',
      {
        confirmButtonText: '确定删除',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    const data = await deleteCategory(row.id)
    ElMessage.success(
      data.movedCount > 0
        ? `分类已删除，${data.movedCount} 道菜谱已归入默认分类`
        : '分类已删除'
    )
    await loadCategories()
  } catch (error) {
    // 用户取消或接口报错，不做额外处理
  }
}

onMounted(loadCategories)
</script>

<style scoped>
.category-tip {
  margin-bottom: 16px;
  border-radius: 10px;
}

.category-name {
  font-weight: 500;
  color: #1e293b;
}

.ml8 {
  margin-left: 8px;
}

.delete-wrapper {
  display: inline-block;
}
</style>
