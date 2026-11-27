// 后台接口统一入口，页面里只调用这里的函数，不直接写 URL
import http from './http'

// ---------- 登录 ----------
export function login(data) {
  return http.post('/admin/login', data)
}

export function getAdminMe() {
  return http.get('/admin/me')
}

// ---------- 首页统计 ----------
export function getDashboard() {
  return http.get('/admin/stats/dashboard')
}

// ---------- 菜谱分类 ----------
export function getCategories() {
  return http.get('/admin/categories')
}

export function createCategory(data) {
  return http.post('/admin/categories', data)
}

export function updateCategory(id, data) {
  return http.put(`/admin/categories/${id}`, data)
}

export function deleteCategory(id) {
  return http.delete(`/admin/categories/${id}`)
}

// ---------- 菜谱 ----------
export function getRecipes(params) {
  return http.get('/admin/recipes', { params })
}

export function getRecipe(id) {
  return http.get(`/admin/recipes/${id}`)
}

export function createRecipe(data) {
  return http.post('/admin/recipes', data)
}

export function updateRecipe(id, data) {
  return http.put(`/admin/recipes/${id}`, data)
}

export function deleteRecipe(id) {
  return http.delete(`/admin/recipes/${id}`)
}

// ---------- 用户 ----------
export function getUsers(params) {
  return http.get('/admin/users', { params })
}

// ---------- 意见反馈 ----------
export function getFeedback(params) {
  return http.get('/admin/feedback', { params })
}

// ---------- 我的菜单 ----------
export function getMenus(params) {
  return http.get('/admin/menus', { params })
}

export function getMenu(id) {
  return http.get(`/admin/menus/${id}`)
}

// ---------- 版本更新 ----------
export function getVersions() {
  return http.get('/admin/versions')
}

export function getVersion(id) {
  return http.get(`/admin/versions/${id}`)
}

export function createVersion(data) {
  return http.post('/admin/versions', data)
}

export function updateVersion(id, data) {
  return http.put(`/admin/versions/${id}`, data)
}

export function deleteVersion(id) {
  return http.delete(`/admin/versions/${id}`)
}

// ---------- 图片上传 ----------
// file 是浏览器 File 对象；onProgress 是上传进度回调
export function uploadImage(file, onProgress) {
  const formData = new FormData()
  formData.append('file', file)

  return http.post('/admin/upload', formData, {
    timeout: 60000,
    onUploadProgress(event) {
      if (onProgress && event.total) {
        onProgress(Math.round((event.loaded / event.total) * 100))
      }
    }
  })
}
