<template>
  <div class="recipe-edit-page">
    <div class="page-header">
      <div>
        <h2>{{ isEdit ? '编辑菜谱' : '新增菜谱' }}</h2>
        <p>填写菜谱基础信息、食材清单和详细图文</p>
      </div>
      <div class="header-actions">
        <el-button @click="goBack">取消</el-button>
        <el-button type="primary" :icon="Check" :loading="saving" @click="handleSave">
          保存菜谱
        </el-button>
      </div>
    </div>

    <el-card v-loading="loading" shadow="never" class="panel-card">
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        class="recipe-form"
      >
        <el-row :gutter="24">
          <el-col :xs="24" :md="14">
            <el-form-item label="菜谱名称" prop="name">
              <el-input
                v-model="form.name"
                maxlength="150"
                show-word-limit
                placeholder="请输入菜谱名称"
              />
            </el-form-item>

            <el-row :gutter="16">
              <el-col :xs="24" :sm="12">
                <el-form-item label="制作耗时" prop="cookTime">
                  <el-input-number
                    v-model="form.cookTime"
                    :min="0"
                    :max="9999"
                    controls-position="right"
                    class="number-input"
                  />
                  <span class="unit">分钟</span>
                </el-form-item>
              </el-col>

              <el-col :xs="24" :sm="12">
                <el-form-item label="卡路里" prop="calories">
                  <el-input-number
                    v-model="form.calories"
                    :min="0"
                    :max="99999"
                    controls-position="right"
                    class="number-input"
                  />
                  <span class="unit">kcal/100g</span>
                </el-form-item>
              </el-col>
            </el-row>

            <el-form-item label="菜谱分类" prop="categoryIds">
              <el-select
                v-model="form.categoryIds"
                multiple
                collapse-tags
                collapse-tags-tooltip
                placeholder="请选择菜谱分类"
                class="full-width"
              >
                <el-option
                  v-for="category in categories"
                  :key="category.id"
                  :label="category.name"
                  :value="category.id"
                />
              </el-select>
              <div class="form-tip">可以多选；不选择时自动归入“默认”分类</div>
            </el-form-item>
          </el-col>

          <el-col :xs="24" :md="10">
            <el-form-item label="菜品图片">
              <div class="image-uploader">
                <el-image
                  v-if="form.image"
                  :src="resolveImageUrl(form.image)"
                  :preview-src-list="[resolveImageUrl(form.image)]"
                  preview-teleported
                  fit="cover"
                  class="image-preview"
                >
                  <template #error>
                    <div class="image-empty"><el-icon :size="34"><Picture /></el-icon></div>
                  </template>
                </el-image>

                <div v-else class="image-empty image-clickable" @click="triggerUpload">
                  <el-icon :size="34"><Plus /></el-icon>
                  <span>上传菜品图片</span>
                </div>

                <div class="image-actions">
                  <el-button size="small" :loading="uploading" @click="triggerUpload">
                    {{ form.image ? '更换图片' : '上传图片' }}
                  </el-button>
                  <el-button
                    v-if="form.image"
                    size="small"
                    type="danger"
                    plain
                    @click="form.image = ''"
                  >
                    移除
                  </el-button>
                  <span v-if="uploading" class="upload-tip">上传中 {{ uploadPercent }}%</span>
                </div>

                <input
                  ref="fileInputRef"
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  class="hidden-input"
                  @change="handleFileChange"
                />
              </div>
            </el-form-item>
          </el-col>
        </el-row>

        <el-divider content-position="left">食材清单</el-divider>

        <div class="ingredient-list">
          <div
            v-for="(ingredient, index) in form.ingredients"
            :key="index"
            class="ingredient-row"
          >
            <el-input
              v-model="ingredient.name"
              maxlength="100"
              placeholder="食材名称，例如：番茄"
            />
            <el-input
              v-model="ingredient.amount"
              maxlength="100"
              placeholder="用量，例如：2 个"
            />
            <el-button
              link
              type="danger"
              :icon="Delete"
              @click="removeIngredient(index)"
            >
              删除
            </el-button>
          </div>

          <el-button type="primary" plain :icon="Plus" @click="addIngredient">
            添加食材
          </el-button>
          <div class="form-tip">食材名称为空的行不会被保存</div>
        </div>

        <el-divider content-position="left">详细图文</el-divider>

        <div class="editor-wrapper">
          <Toolbar
            class="editor-toolbar"
            :editor="editorRef"
            :default-config="toolbarConfig"
            mode="default"
          />
          <Editor
            v-model="form.content"
            class="editor-content"
            :default-config="editorConfig"
            mode="default"
            @onCreated="handleEditorCreated"
          />
        </div>
      </el-form>

      <div class="form-footer">
        <el-button @click="goBack">取消</el-button>
        <el-button type="primary" :icon="Check" :loading="saving" @click="handleSave">
          保存菜谱
        </el-button>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, reactive, ref, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Check, Delete, Picture, Plus } from '@element-plus/icons-vue'
import { Editor, Toolbar } from '@wangeditor/editor-for-vue'
import '@wangeditor/editor/dist/css/style.css'
import {
  createRecipe,
  getCategories,
  getRecipe,
  updateRecipe,
  uploadImage
} from '../api'
import { getToken } from '../utils/auth'
import { resolveImageUrl } from '../utils/image'

const route = useRoute()
const router = useRouter()

const isEdit = ref(Boolean(route.params.id))
const recipeId = route.params.id ? Number(route.params.id) : null

const loading = ref(false)
const saving = ref(false)
const uploading = ref(false)
const uploadPercent = ref(0)
const categories = ref([])
const formRef = ref(null)
const fileInputRef = ref(null)
const editorRef = shallowRef(null)

const form = reactive({
  name: '',
  image: '',
  cookTime: 15,
  calories: 0,
  categoryIds: [],
  ingredients: [{ name: '', amount: '' }],
  content: ''
})

const rules = {
  name: [
    { required: true, message: '请输入菜谱名称', trigger: 'blur' },
    { max: 150, message: '菜谱名称不能超过 150 个字符', trigger: 'blur' }
  ]
}

// 富文本工具栏：去掉视频相关功能，只保留图文编辑
const toolbarConfig = {
  excludeKeys: ['group-video']
}

const editorConfig = {
  placeholder: '请输入菜谱的详细图文，例如准备过程、制作步骤、小贴士……',
  MENU_CONF: {
    uploadImage: {
      server: '/api/admin/upload',
      fieldName: 'file',
      headers: {
        Authorization: `Bearer ${getToken()}`
      },
      maxFileSize: 5 * 1024 * 1024,
      allowedFileTypes: ['image/*'],
      customInsert(response, insertFn) {
        if (response && response.code === 0 && response.data) {
          insertFn(response.data.path || response.data.url, '', '')
        } else {
          ElMessage.error((response && response.message) || '编辑器图片上传失败')
        }
      },
      onError(file, error, response) {
        ElMessage.error((response && response.data && response.data.message) || '编辑器图片上传失败')
      }
    }
  }
}

function addIngredient() {
  form.ingredients.push({ name: '', amount: '' })
}

function removeIngredient(index) {
  form.ingredients.splice(index, 1)
}

function triggerUpload() {
  if (uploading.value) return
  if (fileInputRef.value) fileInputRef.value.click()
}

async function handleFileChange(event) {
  const file = event.target.files && event.target.files[0]
  event.target.value = ''

  if (!file) return

  if (!/^image\/(jpeg|png|gif|webp)$/.test(file.type)) {
    ElMessage.error('只支持 jpg、jpeg、png、gif、webp 图片')
    return
  }

  if (file.size > 5 * 1024 * 1024) {
    ElMessage.error('图片不能超过 5MB')
    return
  }

  uploading.value = true
  uploadPercent.value = 0

  try {
    const data = await uploadImage(file, (percent) => {
      uploadPercent.value = percent
    })
    form.image = data.path
    ElMessage.success('图片上传成功')
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    uploading.value = false
  }
}

function handleEditorCreated(editor) {
  editorRef.value = editor
}

async function loadCategories() {
  try {
    categories.value = await getCategories()
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  }
}

async function loadRecipe() {
  if (!isEdit.value || !recipeId) return

  loading.value = true

  try {
    const detail = await getRecipe(recipeId)

    form.name = detail.name
    form.image = detail.image || ''
    form.cookTime = detail.cookTime
    form.calories = detail.calories
    form.categoryIds = (detail.categories || []).map((item) => item.id)
    form.ingredients = detail.ingredients.length
      ? detail.ingredients.map((item) => ({ name: item.name, amount: item.amount }))
      : [{ name: '', amount: '' }]
    // v-model 会把内容同步给编辑器，不需要再手动调用 setHtml
    form.content = detail.content || ''
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    loading.value = false
  }
}

async function handleSave() {
  if (!formRef.value || saving.value) return

  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  const ingredients = form.ingredients
    .map((item) => ({
      name: item.name.trim(),
      amount: item.amount.trim()
    }))
    .filter((item) => item.name)

  saving.value = true

  try {
    const payload = {
      name: form.name.trim(),
      image: form.image,
      cookTime: form.cookTime || 0,
      calories: form.calories || 0,
      categoryIds: form.categoryIds,
      ingredients,
      content: form.content || ''
    }

    if (isEdit.value && recipeId) {
      await updateRecipe(recipeId, payload)
      ElMessage.success('菜谱修改成功')
    } else {
      await createRecipe(payload)
      ElMessage.success('菜谱新增成功')
    }

    router.push('/recipes/list')
  } catch (error) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    saving.value = false
  }
}

function goBack() {
  router.push('/recipes/list')
}

onMounted(() => {
  loadCategories()
  loadRecipe()
})

onBeforeUnmount(() => {
  // 销毁富文本编辑器，释放资源
  if (editorRef.value) {
    editorRef.value.destroy()
    editorRef.value = null
  }
})
</script>

<style scoped>
.header-actions {
  display: flex;
  gap: 10px;
}

.recipe-form {
  padding-bottom: 4px;
}

.full-width {
  width: 100%;
}

.number-input {
  width: 160px;
}

.unit {
  margin-left: 8px;
  font-size: 13px;
  color: #64748b;
}

.form-tip {
  width: 100%;
  margin-top: 6px;
  font-size: 12px;
  color: #94a3b8;
}

.image-uploader {
  width: 100%;
}

.image-preview,
.image-empty {
  width: 100%;
  height: 180px;
  border-radius: 12px;
}

.image-preview {
  background: #f8fafc;
}

.image-empty {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  justify-content: center;
  color: #94a3b8;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
}

.image-clickable {
  cursor: pointer;
}

.image-clickable:hover {
  color: #E8820C;
  border-color: #FA9C2B;
}

.image-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  margin-top: 10px;
}

.upload-tip {
  font-size: 12px;
  color: #E8820C;
}

.hidden-input {
  display: none;
}

.ingredient-list {
  margin-bottom: 6px;
}

.ingredient-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  margin-bottom: 10px;
}

.editor-wrapper {
  overflow: hidden;
  background: #fff;
  border: 1px solid #dcdfe6;
  border-radius: 10px;
}

.editor-toolbar {
  border-bottom: 1px solid #f1f5f9;
}

.editor-content {
  height: 420px;
  overflow-y: auto;
}

.form-footer {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  padding-top: 20px;
  margin-top: 24px;
  border-top: 1px solid #f1f5f9;
}

:deep(.el-form-item__label) {
  font-weight: 500;
  color: #475569;
}

:deep(.w-e-text-container) {
  background: #fff;
}

@media (max-width: 768px) {
  .number-input {
    width: 100%;
  }

  .ingredient-row {
    grid-template-columns: 1fr;
  }

  .header-actions .el-button {
    padding-right: 12px;
    padding-left: 12px;
  }
}
</style>
