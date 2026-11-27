// 小程序待办接口：查询、新增、修改内容/状态、删除。
// 每条待办都属于当前登录用户，不能操作别人的数据。
const express = require('express')
const { query, queryOne, execute } = require('../db')
const { clientAuth } = require('../middleware/auth')
const { HttpError } = require('../middleware/error')
const { mapTodo } = require('../utils/serializers')
const { trackEventSafe } = require('../utils/analytics')
const { parseId, requiredText } = require('../utils/validation')

const router = express.Router()

// 这些接口都必须先登录
// 注意：鉴权放在每个路由上，而不是 router.use，避免拦截其他无需登录的客户端接口。

// GET /api/client/todos?status=active|done
router.get('/todos', clientAuth, async (req, res, next) => {
  try {
    const { status } = req.query
    const params = [req.user.uid]
    let where = 'user_id = ?'

    if (status !== undefined && status !== '') {
      if (status !== 'active' && status !== 'done') {
        throw new HttpError(400, 'status 只能是 active 或 done')
      }
      where += ' AND status = ?'
      params.push(status)
    }

    const rows = await query(
      `SELECT id, content, status, created_at, updated_at
       FROM todos
       WHERE ${where}
       ORDER BY id DESC`,
      params
    )

    res.json({
      code: 0,
      message: 'ok',
      data: rows.map(mapTodo)
    })
  } catch (error) {
    next(error)
  }
})

// POST /api/client/todos
// 请求体：{ content }
router.post('/todos', clientAuth, async (req, res, next) => {
  try {
    const content = requiredText(req.body && req.body.content, '待办内容', 500)

    const result = await execute(
      `INSERT INTO todos (user_id, content, status)
       VALUES (?, ?, 'active')`,
      [req.user.uid, content]
    )

    await trackEventSafe({
      userId: req.user.uid,
      eventType: 'todo_use'
    })

    const todo = await queryOne(
      'SELECT id, content, status, created_at, updated_at FROM todos WHERE id = ? LIMIT 1',
      [result.insertId]
    )

    res.status(201).json({
      code: 0,
      message: '添加成功',
      data: mapTodo(todo)
    })
  } catch (error) {
    next(error)
  }
})

// PUT /api/client/todos/:id
// 请求体：{ content?, status? }
router.put('/todos/:id', clientAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '待办ID')
    const body = req.body || {}

    const existing = await queryOne(
      'SELECT * FROM todos WHERE id = ? AND user_id = ? LIMIT 1',
      [id, req.user.uid]
    )
    if (!existing) {
      throw new HttpError(404, '待办不存在')
    }

    const fields = []
    const params = []

    if (body.content !== undefined) {
      fields.push('content = ?')
      params.push(requiredText(body.content, '待办内容', 500))
    }

    if (body.status !== undefined) {
      if (body.status !== 'active' && body.status !== 'done') {
        throw new HttpError(400, 'status 只能是 active 或 done')
      }
      fields.push('status = ?')
      params.push(body.status)
    }

    if (fields.length === 0) {
      throw new HttpError(400, '没有需要修改的内容')
    }

    params.push(id, req.user.uid)
    await execute(
      `UPDATE todos SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`,
      params
    )

    await trackEventSafe({
      userId: req.user.uid,
      eventType: 'todo_use'
    })

    const todo = await queryOne(
      'SELECT id, content, status, created_at, updated_at FROM todos WHERE id = ? LIMIT 1',
      [id]
    )

    res.json({
      code: 0,
      message: '修改成功',
      data: mapTodo(todo)
    })
  } catch (error) {
    next(error)
  }
})

// DELETE /api/client/todos/:id
router.delete('/todos/:id', clientAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '待办ID')

    const result = await execute(
      'DELETE FROM todos WHERE id = ? AND user_id = ?',
      [id, req.user.uid]
    )

    if (result.affectedRows === 0) {
      throw new HttpError(404, '待办不存在')
    }

    await trackEventSafe({
      userId: req.user.uid,
      eventType: 'todo_use'
    })

    res.json({
      code: 0,
      message: '删除成功',
      data: { id }
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
