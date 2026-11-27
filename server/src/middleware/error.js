// 统一错误处理：让接口始终返回 { code, message } 格式，前端好处理
const multer = require('multer')

// 404 处理
function notFound(req, res) {
  res.status(404).json({
    code: 404,
    message: `接口不存在：${req.method} ${req.originalUrl}`
  })
}

// 带状态码的业务错误，路由里可以直接 throw new HttpError(400, '提示')
class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// 全局错误处理中间件
function errorHandler(err, req, res, next) {
  // multer 的上传错误单独给出中文提示
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? '图片太大，请上传更小的图片' : `上传失败：${err.message}`
    return res.status(400).json({ code: 400, message })
  }

  // JSON 请求体格式错误
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ code: 400, message: '请求数据格式错误' })
  }

  const status = err.status || 500
  const message = err.message || '服务器内部错误'

  // 500 错误打印完整堆栈，方便开发时排查
  if (status >= 500) {
    console.error('[服务器错误]', err)
  }

  res.status(status).json({ code: status, message })
}

module.exports = {
  notFound,
  errorHandler,
  HttpError
}
