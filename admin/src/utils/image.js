// 图片地址处理：
// 数据库里保存的是 /uploads/xxx.png 这种相对路径，开发环境由 Vite 代理到后端。
// 如果以后前后端分开部署，可以设置 VITE_API_ORIGIN，例如 https://api.example.com
const API_ORIGIN = (import.meta.env.VITE_API_ORIGIN || '').replace(/\/+$/, '')

export function resolveImageUrl(path) {
  if (!path) return ''
  if (/^(https?:)?\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
    return path
  }
  if (path.startsWith('/')) {
    return `${API_ORIGIN}${path}`
  }
  return path
}
