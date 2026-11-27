// 小程序便签接口：查询、新增、修改、删除。
// 便签包含标题（title）和正文：content 是纯文本（列表预览/搜索用），
// content_html 是富文本 HTML（详情页保留选中文字的加粗和颜色）。
// 每条便签都属于当前登录用户。
const express = require('express')
const { query, queryOne, execute } = require('../db')
const { clientAuth } = require('../middleware/auth')
const { HttpError } = require('../middleware/error')
const { mapNote } = require('../utils/serializers')
const { parseId, optionalText } = require('../utils/validation')
const { trackEventSafe } = require('../utils/analytics')
const { htmlToText, textToHtml } = require('../utils/html')

const router = express.Router()

const TITLE_MAX = 200
const CONTENT_MAX = 2000
const HTML_MAX = 20000
const ALLOWED_COLORS = new Set(['black', 'gray', 'red', 'green', 'blue', 'orange'])

// 颜色只能是约定的几种，未传时用默认值
function normalizeColor(value, fallback = 'black') {
  if (value === undefined || value === null || value === '') return fallback

  const color = String(value).trim()
  if (!ALLOWED_COLORS.has(color)) {
    throw new HttpError(400, '便签颜色不支持')
  }
  return color
}

// 加粗统一存成 1 / 0
function normalizeBold(value, fallback = 0) {
  if (value === undefined || value === null || value === '') return fallback
  return value === true || value === 1 || value === '1' ? 1 : 0
}

function normalizeHtml(value) {
  if (value === undefined || value === null) return null
  return String(value).slice(0, HTML_MAX).trim()
}

const NOTE_COLUMNS = 'id, title, content, content_html, color, bold, created_at, updated_at'

// 这些接口都必须先登录
// 注意：鉴权放在每个路由上，而不是 router.use，避免拦截其他无需登录的客户端接口。

// GET /api/client/notes
router.get('/notes', clientAuth, async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT ${NOTE_COLUMNS}
       FROM notes
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC`,
      [req.user.uid]
    )

    res.json({
      code: 0,
      message: 'ok',
      data: rows.map(mapNote)
    })
  } catch (error) {
    next(error)
  }
})

// POST /api/client/notes
// 请求体：{ title, contentHtml, content?, color?, bold? }
router.post('/notes', clientAuth, async (req, res, next) => {
  try {
    const body = req.body || {}
    const title = optionalText(body.title, TITLE_MAX)
    const color = normalizeColor(body.color)
    const bold = normalizeBold(body.bold)

    // 富文本优先；只传纯文本时（老客户端）转成 HTML 存一份
    const rawHtml = normalizeHtml(body.contentHtml)
    const contentHtml =
      rawHtml !== null
        ? rawHtml
        : body.content !== undefined
        ? textToHtml(optionalText(body.content, CONTENT_MAX))
        : ''
    const content = htmlToText(contentHtml).slice(0, CONTENT_MAX)

    // 标题和正文都为空时没有可保存的内容
    if (!title && !content) {
      throw new HttpError(400, '便签内容不能为空')
    }

    const result = await execute(
      'INSERT INTO notes (user_id, title, content, content_html, color, bold) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.uid, title, content, contentHtml, color, bold]
    )

    const note = await queryOne(`SELECT ${NOTE_COLUMNS} FROM notes WHERE id = ? LIMIT 1`, [
      result.insertId
    ])

    res.status(201).json({
      code: 0,
      message: '添加成功',
      data: mapNote(note)
    })

    await trackEventSafe({ userId: req.user.uid, eventType: 'note_use' })
  } catch (error) {
    next(error)
  }
})

// PUT /api/client/notes/:id
// 请求体：{ title?, contentHtml?, color?, bold? }，只传需要改的字段
router.put('/notes/:id', clientAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '便签ID')
    const body = req.body || {}

    const existing = await queryOne(
      `SELECT ${NOTE_COLUMNS} FROM notes WHERE id = ? AND user_id = ? LIMIT 1`,
      [id, req.user.uid]
    )
    if (!existing) {
      throw new HttpError(404, '便签不存在')
    }

    const hasField = ['title', 'content', 'contentHtml', 'color', 'bold'].some(
      (key) => body[key] !== undefined
    )
    if (!hasField) {
      throw new HttpError(400, '没有需要修改的内容')
    }

    const title =
      body.title === undefined ? existing.title : optionalText(body.title, TITLE_MAX)
    const color = normalizeColor(body.color, existing.color || 'black')
    const bold = normalizeBold(body.bold, existing.bold || 0)

    let contentHtml = existing.content_html || ''
    if (body.contentHtml !== undefined) {
      contentHtml = normalizeHtml(body.contentHtml) || ''
    } else if (body.content !== undefined) {
      contentHtml = textToHtml(optionalText(body.content, CONTENT_MAX))
    }

    const content =
      body.contentHtml !== undefined || body.content !== undefined
        ? htmlToText(contentHtml).slice(0, CONTENT_MAX)
        : existing.content

    if (!title && !content) {
      throw new HttpError(400, '便签内容不能为空')
    }

    await execute(
      `UPDATE notes
       SET title = ?, content = ?, content_html = ?, color = ?, bold = ?
       WHERE id = ? AND user_id = ?`,
      [title, content, contentHtml, color, bold, id, req.user.uid]
    )

    const note = await queryOne(`SELECT ${NOTE_COLUMNS} FROM notes WHERE id = ? LIMIT 1`, [id])

    res.json({
      code: 0,
      message: '修改成功',
      data: mapNote(note)
    })

    await trackEventSafe({ userId: req.user.uid, eventType: 'note_use' })
  } catch (error) {
    next(error)
  }
})

// DELETE /api/client/notes/:id
router.delete('/notes/:id', clientAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '便签ID')

    const result = await execute(
      'DELETE FROM notes WHERE id = ? AND user_id = ?',
      [id, req.user.uid]
    )

    if (result.affectedRows === 0) {
      throw new HttpError(404, '便签不存在')
    }

    res.json({
      code: 0,
      message: '删除成功',
      data: { id }
    })

    await trackEventSafe({ userId: req.user.uid, eventType: 'note_use' })
  } catch (error) {
    next(error)
  }
})

module.exports = router
