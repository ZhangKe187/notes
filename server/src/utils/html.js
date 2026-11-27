// 富文本处理：编辑页存 HTML，列表/字数需要纯文本。
// 只做最小转换，不引入依赖。

const ENTITY_MAP = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'"
}

function decodeEntities(text) {
  return String(text || '').replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (all) => ENTITY_MAP[all] || all)
}

// HTML 转纯文本：块级标签和 <br> 还原成换行
function htmlToText(html) {
  if (!html) return ''

  let text = String(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, '')

  text = decodeEntities(text)
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return text
}

// 纯文本转 HTML：转义后把换行变 <br>
function textToHtml(text) {
  if (!text) return ''

  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/\r\n?/g, '\n')
    .replace(/\n/g, '<br>')
}

module.exports = { htmlToText, textToHtml }
