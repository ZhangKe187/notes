// 小程序个人资料接口：修改昵称、上传头像。
const express = require('express')
const { queryOne, execute } = require('../db')
const { clientAuth } = require('../middleware/auth')
const { HttpError } = require('../middleware/error')
const { publicUser } = require('../utils/serializers')
const { imageUpload, buildUploadData } = require('../utils/imageUpload')
const { requiredText, optionalText } = require('../utils/validation')

const router = express.Router()

// PUT /api/client/profile
// 请求体：{ nickname?, avatar? }
router.put('/profile', clientAuth, async (req, res, next) => {
  try {
    const body = req.body || {}
    const fields = []
    const params = []

    if (body.nickname !== undefined) {
      fields.push('nickname = ?')
      params.push(requiredText(body.nickname, '昵称', 30))
    }

    if (body.avatar !== undefined) {
      fields.push('avatar = ?')
      params.push(optionalText(body.avatar, 500))
    }

    if (fields.length === 0) {
      throw new HttpError(400, '没有需要修改的资料')
    }

    params.push(req.user.uid)
    await execute(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params)

    const user = await queryOne('SELECT * FROM users WHERE id = ? LIMIT 1', [req.user.uid])
    res.json({
      code: 0,
      message: '资料已更新',
      data: publicUser(user)
    })
  } catch (error) {
    next(error)
  }
})

// POST /api/client/profile/avatar
// 表单字段名：file
router.post('/profile/avatar', clientAuth, imageUpload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      throw new HttpError(400, '请选择要上传的头像')
    }

    const uploadData = buildUploadData(req.file)
    await execute('UPDATE users SET avatar = ? WHERE id = ?', [
      uploadData.path,
      req.user.uid
    ])

    const user = await queryOne('SELECT * FROM users WHERE id = ? LIMIT 1', [req.user.uid])

    res.json({
      code: 0,
      message: '头像已更新',
      data: {
        ...uploadData,
        user: publicUser(user)
      }
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
