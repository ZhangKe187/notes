// 参数校验工具：把常见的校验逻辑集中起来，路由代码会更清爽。
const { HttpError } = require('../middleware/error')

// 解析正整数 ID
function parseId(value, label = 'ID') {
  const number = Number(value)
  if (!Number.isInteger(number) || number <= 0) {
    throw new HttpError(400, `${label}不合法`)
  }
  return number
}

// 解析非负整数（耗时、卡路里等）
function parseNonNegativeInt(value, label, defaultValue = 0) {
  if (value === undefined || value === null || value === '') return defaultValue
  const number = Number(value)
  if (!Number.isInteger(number) || number < 0) {
    throw new HttpError(400, `${label}必须是非负整数`)
  }
  return number
}

// 必填文本：去掉首尾空格，并限制最大长度
function requiredText(value, label, maxLength = 500) {
  const text = String(value || '').trim()
  if (!text) {
    throw new HttpError(400, `${label}不能为空`)
  }
  return text.slice(0, maxLength)
}

// 选填文本
function optionalText(value, maxLength = 500) {
  return String(value || '').trim().slice(0, maxLength)
}

module.exports = {
  parseId,
  parseNonNegativeInt,
  requiredText,
  optionalText
}
