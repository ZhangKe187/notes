const express = require('express')
const { query, queryOne, execute } = require('../db')
const { adminAuth } = require('../middleware/auth')
const { HttpError } = require('../middleware/error')
const { parseId, requiredText } = require('../utils/validation')

const router = express.Router()

router.use(adminAuth)

function mapVersion(row) {
  return {
    id: row.id,
    version: row.version,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

router.get('/versions', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT id, version, content, created_at, updated_at
       FROM app_versions
       ORDER BY id DESC`
    )

    res.json({
      code: 0,
      message: 'ok',
      data: rows.map(mapVersion)
    })
  } catch (error) {
    next(error)
  }
})

router.get('/versions/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '版本ID')
    const row = await queryOne(
      'SELECT id, version, content, created_at, updated_at FROM app_versions WHERE id = ? LIMIT 1',
      [id]
    )
    if (!row) {
      throw new HttpError(404, '版本记录不存在')
    }

    res.json({ code: 0, message: 'ok', data: mapVersion(row) })
  } catch (error) {
    next(error)
  }
})

router.post('/versions', async (req, res, next) => {
  try {
    const body = req.body || {}
    const version = requiredText(body.version, '版本号', 30)
    const content = requiredText(body.content, '版本文本', 20000)

    const duplicate = await queryOne(
      'SELECT id FROM app_versions WHERE version = ? LIMIT 1',
      [version]
    )
    if (duplicate) {
      throw new HttpError(400, '版本号已存在')
    }

    const result = await execute(
      'INSERT INTO app_versions (version, content) VALUES (?, ?)',
      [version, content]
    )

    const row = await queryOne(
      'SELECT id, version, content, created_at, updated_at FROM app_versions WHERE id = ? LIMIT 1',
      [result.insertId]
    )

    res.status(201).json({
      code: 0,
      message: '版本已添加',
      data: mapVersion(row)
    })
  } catch (error) {
    next(error)
  }
})

router.put('/versions/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '版本ID')
    const body = req.body || {}
    const existing = await queryOne('SELECT * FROM app_versions WHERE id = ? LIMIT 1', [id])
    if (!existing) {
      throw new HttpError(404, '版本记录不存在')
    }

    const version =
      body.version === undefined
        ? existing.version
        : requiredText(body.version, '版本号', 30)
    const content =
      body.content === undefined
        ? existing.content
        : requiredText(body.content, '版本文本', 20000)

    const duplicate = await queryOne(
      'SELECT id FROM app_versions WHERE version = ? AND id <> ? LIMIT 1',
      [version, id]
    )
    if (duplicate) {
      throw new HttpError(400, '版本号已存在')
    }

    await execute(
      'UPDATE app_versions SET version = ?, content = ? WHERE id = ?',
      [version, content, id]
    )

    const row = await queryOne(
      'SELECT id, version, content, created_at, updated_at FROM app_versions WHERE id = ? LIMIT 1',
      [id]
    )

    res.json({ code: 0, message: '修改成功', data: mapVersion(row) })
  } catch (error) {
    next(error)
  }
})

router.delete('/versions/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '版本ID')
    const result = await execute('DELETE FROM app_versions WHERE id = ?', [id])
    if (result.affectedRows === 0) {
      throw new HttpError(404, '版本记录不存在')
    }

    res.json({ code: 0, message: '删除成功', data: { id } })
  } catch (error) {
    next(error)
  }
})

module.exports = router
