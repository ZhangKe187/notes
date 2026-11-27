// 后台菜谱分类管理：列表、新增、编辑、删除。
// 删除分类时，该分类下的菜谱会自动归入“默认”分类。
const express = require('express')
const { query, queryOne, execute } = require('../db')
const { adminAuth } = require('../middleware/auth')
const { HttpError } = require('../middleware/error')
const { mapCategory } = require('../utils/serializers')
const { withTransaction } = require('../utils/transaction')
const { parseId, requiredText } = require('../utils/validation')

const router = express.Router()

router.use(adminAuth)

// GET /api/admin/categories
router.get('/categories', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT c.id, c.name, c.is_default, c.created_at, COUNT(rel.recipe_id) AS recipe_count
       FROM recipe_categories c
       LEFT JOIN recipe_category_relations rel ON rel.category_id = c.id
       GROUP BY c.id, c.name, c.is_default, c.created_at
       ORDER BY c.is_default DESC, c.id ASC`
    )

    res.json({
      code: 0,
      message: 'ok',
      data: rows.map(mapCategory)
    })
  } catch (error) {
    next(error)
  }
})

// POST /api/admin/categories
// 请求体：{ name }
router.post('/categories', async (req, res, next) => {
  try {
    const name = requiredText(req.body && req.body.name, '分类名称', 50)

    const duplicate = await queryOne(
      'SELECT id FROM recipe_categories WHERE name = ? LIMIT 1',
      [name]
    )
    if (duplicate) {
      throw new HttpError(400, '分类名称已存在')
    }

    const result = await execute(
      'INSERT INTO recipe_categories (name, is_default) VALUES (?, 0)',
      [name]
    )

    const category = await queryOne(
      'SELECT id, name, is_default, created_at, 0 AS recipe_count FROM recipe_categories WHERE id = ? LIMIT 1',
      [result.insertId]
    )

    res.status(201).json({
      code: 0,
      message: '新增成功',
      data: mapCategory(category)
    })
  } catch (error) {
    next(error)
  }
})

// PUT /api/admin/categories/:id
// 请求体：{ name }
router.put('/categories/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '分类ID')
    const name = requiredText(req.body && req.body.name, '分类名称', 50)

    const existing = await queryOne('SELECT id FROM recipe_categories WHERE id = ? LIMIT 1', [id])
    if (!existing) {
      throw new HttpError(404, '分类不存在')
    }

    const duplicate = await queryOne(
      'SELECT id FROM recipe_categories WHERE name = ? AND id <> ? LIMIT 1',
      [name, id]
    )
    if (duplicate) {
      throw new HttpError(400, '分类名称已存在')
    }

    await execute('UPDATE recipe_categories SET name = ? WHERE id = ?', [name, id])

    const category = await queryOne(
      `SELECT c.id, c.name, c.is_default, c.created_at, COUNT(rel.recipe_id) AS recipe_count
       FROM recipe_categories c
       LEFT JOIN recipe_category_relations rel ON rel.category_id = c.id
       WHERE c.id = ?
       GROUP BY c.id, c.name, c.is_default, c.created_at
       LIMIT 1`,
      [id]
    )

    res.json({
      code: 0,
      message: '修改成功',
      data: mapCategory(category)
    })
  } catch (error) {
    next(error)
  }
})

// DELETE /api/admin/categories/:id
// 默认分类禁止删除；删除其他分类时，把该分类下的菜谱关联到默认分类。
router.delete('/categories/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '分类ID')

    const category = await queryOne(
      'SELECT id, name, is_default FROM recipe_categories WHERE id = ? LIMIT 1',
      [id]
    )
    if (!category) {
      throw new HttpError(404, '分类不存在')
    }
    if (category.is_default === 1) {
      throw new HttpError(400, '默认分类不能删除')
    }

    const defaultCategory = await queryOne(
      'SELECT id FROM recipe_categories WHERE is_default = 1 ORDER BY id ASC LIMIT 1'
    )
    if (!defaultCategory) {
      throw new HttpError(500, '默认分类不存在，请先初始化数据库')
    }

    const result = await withTransaction(async (connection) => {
      // 先统计受影响的菜谱数量，用于返回提示
      const [countRows] = await connection.execute(
        'SELECT COUNT(*) AS total FROM recipe_category_relations WHERE category_id = ?',
        [id]
      )

      // 把被删分类下的菜谱全部补充关联到默认分类。
      // INSERT IGNORE 可以避免菜谱本来就在默认分类时出现重复主键错误。
      await connection.execute(
        `INSERT IGNORE INTO recipe_category_relations (recipe_id, category_id)
         SELECT recipe_id, ? FROM recipe_category_relations WHERE category_id = ?`,
        [defaultCategory.id, id]
      )

      // 删除旧分类关联，最后删除分类本身
      await connection.execute('DELETE FROM recipe_category_relations WHERE category_id = ?', [id])
      await connection.execute('DELETE FROM recipe_categories WHERE id = ?', [id])

      return { movedCount: Number(countRows[0].total) }
    })

    res.json({
      code: 0,
      message: '删除成功',
      data: {
        id,
        movedCount: result.movedCount,
        defaultCategoryId: defaultCategory.id
      }
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
