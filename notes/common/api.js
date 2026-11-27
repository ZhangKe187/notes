// 接口统一入口：页面通过 this.$api.xxx() 调用
import request, { uploadFile } from './request'

// 把参数对象拼成 ?a=1&b=2，空值不拼接
function buildQuery(params = {}) {
  const parts = Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== '')
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)

  return parts.length ? `?${parts.join('&')}` : ''
}

// ---------- 登录 ----------
// 微信登录：code 来自 uni.login；visitorId 仅用于后端未配置微信密钥时的演示回退
export function loginByWechat(code, visitorId) {
  return request('/api/client/login', 'POST', { code, visitorId }, { silent: true })
}

export function loginDemo(visitorId) {
  return request('/api/client/login', 'POST', { visitorId, demo: true }, { silent: true })
}

// 获取客户端公开配置（是否允许演示登录等）
export function getAppConfig() {
  return request('/api/client/config', 'GET', {}, { silent: true })
}

export function getMe() {
  return request('/api/client/me', 'GET')
}

// ---------- 待办 ----------
export function getTodos(status) {
  return request(`/api/client/todos${buildQuery({ status })}`, 'GET')
}

export function addTodo(content) {
  return request('/api/client/todos', 'POST', { content })
}

export function updateTodo(id, data) {
  return request(`/api/client/todos/${id}`, 'PUT', data)
}

export function deleteTodo(id) {
  return request(`/api/client/todos/${id}`, 'DELETE')
}

// ---------- 便签 ----------
export function getNotes() {
  return request('/api/client/notes', 'GET')
}

// data: { title, content }
export function addNote(data) {
  return request('/api/client/notes', 'POST', data)
}

// data: { title?, content? }
export function updateNote(id, data) {
  return request(`/api/client/notes/${id}`, 'PUT', data)
}

export function deleteNote(id) {
  return request(`/api/client/notes/${id}`, 'DELETE')
}

// ---------- 菜谱 ----------
export function getCategories() {
  return request('/api/client/categories', 'GET')
}

export function getRecipes(params = {}) {
  return request(`/api/client/recipes${buildQuery(params)}`, 'GET')
}

export function getRecipe(id) {
  return request(`/api/client/recipes/${id}`, 'GET')
}

export function generateShoppingTodos(recipeId) {
  return request(`/api/client/recipes/${recipeId}/shopping-todos`, 'POST')
}

// ---------- 菜单 ----------
export function getMenus() {
  return request('/api/client/menus', 'GET')
}

export function createMenu(data) {
  return request('/api/client/menus', 'POST', data)
}

export function getMenu(id) {
  return request(`/api/client/menus/${id}`, 'GET')
}

export function deleteMenu(id) {
  return request(`/api/client/menus/${id}`, 'DELETE')
}

export function getSharedMenu(token) {
  return request(`/api/client/menus/shared/${token}`, 'GET')
}

export function getMenuShareStatus(id) {
  return request(`/api/client/menus/${id}/share-status`, 'GET')
}

export function recordMenuShare(id, type) {
  return request(`/api/client/menus/${id}/share/record`, 'POST', { type }, { silent: true })
}

// ---------- 版本更新 ----------
export function getVersions() {
  return request('/api/client/versions', 'GET')
}

export function getLatestVersion() {
  return request('/api/client/versions/latest', 'GET', {}, { silent: true })
}

// ---------- 意见反馈 ----------
export function submitFeedback(data) {
  return request('/api/client/feedback', 'POST', data)
}

export function uploadFeedbackFile(filePath) {
  return uploadFile('/api/client/feedback/upload', filePath)
}

// ---------- 收藏 ----------
export function getFavorites() {
  return request('/api/client/favorites', 'GET')
}

export function addFavorite(recipeId) {
  return request(`/api/client/favorites/${recipeId}`, 'POST')
}

export function removeFavorite(recipeId) {
  return request(`/api/client/favorites/${recipeId}`, 'DELETE')
}

// ---------- 个人资料 ----------
export function updateProfile(data) {
  return request('/api/client/profile', 'PUT', data)
}

export function uploadAvatar(filePath) {
  return uploadFile('/api/client/profile/avatar', filePath)
}

// ---------- 埋点 ----------
export function track(event, recipeId) {
  return request(
    '/api/client/track',
    'POST',
    { event, recipeId },
    { silent: true }
  )
}
