// 后台图片上传接口：只有登录后台的管理员才能调用。
// 上传后的图片保存在 server/uploads 目录，通过 /uploads/xxx.png 访问。
const express = require('express')
const { adminAuth } = require('../middleware/auth')
const { HttpError } = require('../middleware/error')
const { imageUpload, buildUploadData } = require('../utils/imageUpload')

const router = express.Router()

// POST /api/admin/upload
// 表单字段名：file
router.post('/upload', adminAuth, imageUpload.single('file'), (req, res, next) => {
  try {
    if (!req.file) {
      throw new HttpError(400, '请选择要上传的图片')
    }

    res.json({
      code: 0,
      message: '上传成功',
      data: buildUploadData(req.file)
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
