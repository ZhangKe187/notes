// 登录状态保存在 localStorage 中，刷新页面后仍然有效
const TOKEN_KEY = 'xiaozhang_admin_token'
const NAME_KEY = 'xiaozhang_admin_name'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function getAdminName() {
  return localStorage.getItem(NAME_KEY) || ''
}

export function setAdminName(name) {
  localStorage.setItem(NAME_KEY, name || '')
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(NAME_KEY)
}
