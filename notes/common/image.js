// 图片地址处理：
// 数据库里保存的是 /uploads/xxx.png 相对路径，小程序需要拼接后端完整地址。
import { baseURL } from './config'

export function resolveImageUrl(path) {
  if (!path) return ''

  // 已经是完整地址或本地临时文件，直接返回
  if (/^(https?:)?\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
    return path
  }

  if (path.startsWith('/')) {
    return baseURL + path
  }

  return path
}

// 菜谱图文里的 <img src="/uploads/xxx"> 也要补全域名，
// 否则小程序 rich-text 无法显示图片。
export function fixRichTextImages(html) {
  if (!html) return ''

  let fixed = String(html).replace(
    /(src=)(["'])(\/uploads\/[^"']+)\2/gi,
    (match, prefix, quote, path) => `${prefix}${quote}${baseURL}${path}${quote}`
  )

  // 没有设置样式的图片补上最大宽度，避免在手机上超出屏幕
  fixed = fixed.replace(/<img\b([^>]*)>/gi, (match, attrs) => {
    if (/style\s*=/i.test(attrs)) return match
    return `<img${attrs} style="max-width:100%;height:auto;">`
  })

  return fixed
}
