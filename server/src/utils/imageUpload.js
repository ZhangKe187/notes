// 图片上传通用配置：后台菜谱图片、小程序头像都复用这里的逻辑。
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')
const multer = require('multer')
const config = require('../config')
const { HttpError } = require('../middleware/error')

fs.mkdirSync(config.uploadDir, { recursive: true })

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp'])

const storage = multer.diskStorage({
  destination(req, file, callback) {
    callback(null, config.uploadDir)
  },
  filename(req, file, callback) {
    // 随机文件名可以避免中文文件名乱码和同名覆盖
    const ext = path.extname(file.originalname || '').toLowerCase()
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.jpg'
    callback(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`)
  }
})

const imageUpload = multer({
  storage,
  limits: { fileSize: config.uploadMaxBytes },
  fileFilter(req, file, callback) {
    const ext = path.extname(file.originalname || '').toLowerCase()
    if (!file.mimetype || !file.mimetype.startsWith('image/') || !ALLOWED_EXTENSIONS.has(ext)) {
      return callback(new HttpError(400, '只支持 jpg、jpeg、png、gif、webp 图片'))
    }
    callback(null, true)
  }
})

// 把 multer 的文件对象转换成前端需要的路径和完整地址
function buildUploadData(file) {
  const relativePath = `/uploads/${file.filename}`
  return {
    path: relativePath,
    url: `${config.publicBaseUrl}${relativePath}`,
    filename: file.filename,
    size: file.size
  }
}

module.exports = {
  imageUpload,
  buildUploadData
}
