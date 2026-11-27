// 后台统计接口：近 7 天待办/便签/菜谱/菜单活跃用户、全部时间菜谱访问排行、基础总数。
const express = require('express')
const { query } = require('../db')
const { adminAuth } = require('../middleware/auth')

const router = express.Router()

router.use(adminAuth)

function pad(value) {
  return String(value).padStart(2, '0')
}

function formatDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// 生成最近 N 天的日期列表（包含今天），用于把没有数据的日期补 0
function recentDates(days) {
  const dates = []
  const today = new Date()

  for (let offset = days - 1; offset >= 0; offset--) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset)
    dates.push(formatDate(date))
  }

  return dates
}

// 计算统计区间：从 6 天前 00:00 到明天 00:00
function buildTimeRange(days = 7) {
  const dates = recentDates(days)
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)

  return {
    dates,
    start: `${dates[0]} 00:00:00`,
    end: `${formatDate(tomorrow)} 00:00:00`
  }
}

// 活跃用户数：登录用户按 user_id 去重，游客按 visitor_id 去重
async function getActiveSeries(eventType, days = 7) {
  const { dates, start, end } = buildTimeRange(days)

  const rows = await query(
    `SELECT
       DATE_FORMAT(created_at, '%Y-%m-%d') AS date,
       COUNT(DISTINCT CASE
         WHEN user_id IS NOT NULL THEN CONCAT('u:', user_id)
         ELSE CONCAT('v:', visitor_id)
       END) AS count
     FROM analytics_events
     WHERE event_type = ? AND created_at >= ? AND created_at < ?
     GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')`,
    [eventType, start, end]
  )

  const countMap = new Map(rows.map((row) => [row.date, Number(row.count || 0)]))
  return dates.map((date) => ({
    date,
    count: countMap.get(date) || 0
  }))
}

// 菜谱访问排行 Top10：days <= 0 表示统计全部时间
async function getRecipeTop(days = 7) {
  const params = []
  let where = "e.event_type = 'recipe_view'"

  if (days > 0) {
    const { start, end } = buildTimeRange(days)
    where += ' AND e.created_at >= ? AND e.created_at < ?'
    params.push(start, end)
  }

  const rows = await query(
    `SELECT r.id, r.name, r.image, COUNT(*) AS count
     FROM analytics_events e
     JOIN recipes r ON r.id = e.recipe_id
     WHERE ${where}
     GROUP BY r.id, r.name, r.image
     ORDER BY count DESC, r.id ASC
     LIMIT 10`,
    params
  )

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    image: row.image || '',
    count: Number(row.count || 0)
  }))
}

// 首页顶部的基础总数
async function getTotals() {
  const rows = await query(
    `SELECT
       (SELECT COUNT(*) FROM users) AS user_total,
       (SELECT COUNT(*) FROM todos) AS todo_total,
       (SELECT COUNT(*) FROM notes) AS note_total,
       (SELECT COUNT(*) FROM recipes) AS recipe_total,
       (SELECT COUNT(*) FROM menus) AS menu_total,
       (SELECT COUNT(*) FROM user_favorites) AS favorite_total`
  )
  const row = rows[0] || {}

  return {
    users: Number(row.user_total || 0),
    todos: Number(row.todo_total || 0),
    notes: Number(row.note_total || 0),
    recipes: Number(row.recipe_total || 0),
    menus: Number(row.menu_total || 0),
    favorites: Number(row.favorite_total || 0)
  }
}

// GET /api/admin/stats/dashboard
router.get('/stats/dashboard', async (req, res, next) => {
  try {
    const [todoActive, noteActive, recipeActive, menuActive, recipeTop, totals] = await Promise.all([
      getActiveSeries('todo_use'),
      getActiveSeries('note_use'),
      getActiveSeries('recipe_view'),
      getActiveSeries('menu_use'),
      getRecipeTop(0),
      getTotals()
    ])

    res.json({
      code: 0,
      message: 'ok',
      data: {
        todoActive,
        noteActive,
        recipeActive,
        menuActive,
        recipeTop,
        totals
      }
    })
  } catch (error) {
    next(error)
  }
})

// GET /api/admin/stats/todo-active
router.get('/stats/todo-active', async (req, res, next) => {
  try {
    const data = await getActiveSeries('todo_use')
    res.json({ code: 0, message: 'ok', data })
  } catch (error) {
    next(error)
  }
})

// GET /api/admin/stats/note-active
router.get('/stats/note-active', async (req, res, next) => {
  try {
    const data = await getActiveSeries('note_use')
    res.json({ code: 0, message: 'ok', data })
  } catch (error) {
    next(error)
  }
})

// GET /api/admin/stats/menu-active
router.get('/stats/menu-active', async (req, res, next) => {
  try {
    const data = await getActiveSeries('menu_use')
    res.json({ code: 0, message: 'ok', data })
  } catch (error) {
    next(error)
  }
})

// GET /api/admin/stats/recipe-active
router.get('/stats/recipe-active', async (req, res, next) => {
  try {
    const data = await getActiveSeries('recipe_view')
    res.json({ code: 0, message: 'ok', data })
  } catch (error) {
    next(error)
  }
})

// GET /api/admin/stats/recipe-top
router.get('/stats/recipe-top', async (req, res, next) => {
  try {
    const data = await getRecipeTop(0)
    res.json({ code: 0, message: 'ok', data })
  } catch (error) {
    next(error)
  }
})

module.exports = router
