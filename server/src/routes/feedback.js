const express = require('express')
const { queryOne, execute } = require('../db')
const { clientAuth } = require('../middleware/auth')
const { HttpError } = require('../middleware/error')
const { imageUpload, buildUploadData } = require('../utils/imageUpload')
const { requiredText } = require('../utils/validation')

const router = express.Router()

function normalizeAttachments(input) {
  if (!Array.isArray(input)) return []
  return input
    .map((item) => String(item || '').trim())
    .filter((item) => item.startsWith('/uploads/'))
    .slice(0, 3)
}

router.post(
  '/feedback/upload',
  clientAuth,
  imageUpload.single('file'),
  async (req, res, next) => {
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
  }
)

router.post('/feedback', clientAuth, async (req, res, next) => {
  try {
    const body = req.body || {}
    const content = requiredText(body.content, '反馈内容', 2000)
    const attachments = normalizeAttachments(body.attachments)

    const result = await execute(
      `INSERT INTO user_feedback (user_id, content, attachments)
       VALUES (?, ?, ?)`,
      [req.user.uid, content, attachments.length ? JSON.stringify(attachments) : null]
    )

    const feedback = await queryOne(
      'SELECT id, content, attachments, created_at FROM user_feedback WHERE id = ? LIMIT 1',
      [result.insertId]
    )

    res.status(201).json({
      code: 0,
      message: '反馈已提交',
      data: {
        id: feedback.id,
        content: feedback.content,
        attachments,
        createdAt: feedback.created_at
      }
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
