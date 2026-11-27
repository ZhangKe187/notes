// 小程序菜谱浏览接口：分类、菜谱列表、菜谱详情。
// 游客也可以浏览；只有收藏、待办等操作需要登录。
const express = require('express')
const { query, queryOne, execute } = require('../db')
const { clientAuth, optionalClientAuth } = require('../middleware/auth')
const { HttpError } = require('../middleware/error')
const { trackEventSafe } = require('../utils/analytics')
const {
  attachCategories,
  getRecipeDetail,
  getIngredients,
  mapCategoryRows,
  mapRecipeRows
} = require('../utils/recipeService')
const { mapTodo } = require('../utils/serializers')
const { parseId } = require('../utils/validation')

const router = express.Router()

// GET /api/client/categories
// 只返回“有菜谱”的分类，空分类不在客户端展示
router.get('/categories', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT c.id, c.name, c.is_default, c.created_at, COUNT(rel.recipe_id) AS recipe_count
       FROM recipe_categories c
       LEFT JOIN recipe_category_relations rel ON rel.category_id = c.id
       GROUP BY c.id, c.name, c.is_default, c.created_at
       HAVING COUNT(rel.recipe_id) > 0
       ORDER BY c.is_default DESC, c.id ASC`
    )

    res.json({
      code: 0,
      message: 'ok',
      data: mapCategoryRows(rows)
    })
  } catch (error) {
    next(error)
  }
})

// GET /api/client/recipes?categoryId=&keyword=
router.get('/recipes', async (req, res, next) => {
  try {
    const { categoryId, keyword } = req.query
    const params = []
    let sql = 'SELECT DISTINCT r.* FROM recipes r'

    if (categoryId !== undefined && categoryId !== '') {
      const id = parseId(categoryId, '分类ID')
      sql += ' JOIN recipe_category_relations rel ON rel.recipe_id = r.id'
      params.push(id)
    }

    sql += ' WHERE 1 = 1'
    if (categoryId !== undefined && categoryId !== '') {
      sql += ' AND rel.category_id = ?'
    }

    if (keyword !== undefined && String(keyword).trim()) {
      sql += ' AND r.name LIKE ?'
      params.push(`%${String(keyword).trim().slice(0, 100)}%`)
    }

    sql += ' ORDER BY r.id DESC'

    const rows = await query(sql, params)
    const withCategories = await attachCategories(rows)

    res.json({
      code: 0,
      message: 'ok',
      data: mapRecipeRows(withCategories)
    })
  } catch (error) {
    next(error)
  }
})

// GET /api/client/recipes/:id
// 菜谱详情访问会自动记录 recipe_view 埋点
router.get('/recipes/:id', optionalClientAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '菜谱ID')
    const userId = req.user ? req.user.uid : null
    const detail = await getRecipeDetail(id, userId)

    if (!detail) {
      throw new HttpError(404, '菜谱不存在')
    }

    // 游客标识由小程序端生成后放在请求头 X-Visitor-Id 中
    const visitorId = String(
      req.headers['x-visitor-id'] || req.query.visitorId || ''
    ).trim()

    await trackEventSafe({
      userId,
      visitorId,
      eventType: 'recipe_view',
      recipeId: id
    })

    res.json({
      code: 0,
      message: 'ok',
      data: detail
    })
  } catch (error) {
    next(error)
  }
})

// POST /api/client/recipes/:id/shopping-todos
router.post('/recipes/:id/shopping-todos', clientAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '菜谱ID')
    const recipe = await queryOne('SELECT id, name FROM recipes WHERE id = ? LIMIT 1', [id])
    if (!recipe) {
      throw new HttpError(404, '菜谱不存在')
    }

    const ingredients = await getIngredients(id)
    if (ingredients.length === 0) {
      throw new HttpError(400, '该菜谱暂无食材清单')
    }

    const todos = []
    for (const ingredient of ingredients) {
      const suffix = ingredient.amount ? ` ${ingredient.amount}` : ''
      const content = `买菜：${ingredient.name}${suffix}`.slice(0, 500)
      const result = await execute(
        `INSERT INTO todos (user_id, content, status)
         VALUES (?, ?, 'active')`,
        [req.user.uid, content]
      )

      const todo = await queryOne(
        'SELECT id, content, status, created_at, updated_at FROM todos WHERE id = ? LIMIT 1',
        [result.insertId]
      )
      todos.push(mapTodo(todo))
    }

    await trackEventSafe({
      userId: req.user.uid,
      eventType: 'todo_use'
    })

    res.status(201).json({
      code: 0,
      message: '已生成买菜清单',
      data: {
        recipeId: id,
        recipeName: recipe.name,
        createdCount: todos.length,
        todos
      }
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
