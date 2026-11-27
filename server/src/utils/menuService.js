const { query } = require('../db')

function parseAttachments(value) {
  if (!value) return []
  try {
    const list = JSON.parse(value)
    return Array.isArray(list) ? list.filter((item) => typeof item === 'string') : []
  } catch (error) {
    return []
  }
}

function mapMenuItem(row) {
  return {
    id: row.id,
    recipeId: row.recipe_id || null,
    name: row.recipe_name,
    image: row.recipe_image || '',
    sort: Number(row.sort || 0)
  }
}

function mapMenuSummary(row) {
  return {
    id: row.id,
    title: row.title || '',
    shareToken: row.share_token,
    itemCount: Number(row.item_count || 0),
    preview: row.preview || '',
    userId: row.user_id,
    nickname: row.nickname || '',
    avatar: row.avatar || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

function mapMenuDetail(row, items) {
  return {
    ...mapMenuSummary(row),
    items: (items || []).map(mapMenuItem)
  }
}

async function getMenuItems(menuId) {
  return query(
    `SELECT id, recipe_id, recipe_name, recipe_image, sort
     FROM menu_items
     WHERE menu_id = ?
     ORDER BY sort ASC, id ASC`,
    [menuId]
  )
}

async function getMenuDetail(menuId, userId) {
  const params = [menuId]
  let where = 'm.id = ?'

  if (userId) {
    where += ' AND m.user_id = ?'
    params.push(userId)
  }

  const rows = await query(
    `SELECT m.*, u.nickname, u.avatar,
       (SELECT COUNT(*) FROM menu_items mi WHERE mi.menu_id = m.id) AS item_count
     FROM menus m
     JOIN users u ON u.id = m.user_id
     WHERE ${where}
     LIMIT 1`,
    params
  )

  if (rows.length === 0) return null

  const items = await getMenuItems(menuId)
  return mapMenuDetail(rows[0], items)
}

async function getSharedMenuDetail(token) {
  const rows = await query(
    `SELECT m.*, u.nickname, u.avatar,
       (SELECT COUNT(*) FROM menu_items mi WHERE mi.menu_id = m.id) AS item_count
     FROM menus m
     JOIN users u ON u.id = m.user_id
     WHERE m.share_token = ?
     LIMIT 1`,
    [token]
  )

  if (rows.length === 0) return null

  const items = await getMenuItems(rows[0].id)
  return mapMenuDetail(rows[0], items)
}

module.exports = {
  parseAttachments,
  mapMenuItem,
  mapMenuSummary,
  mapMenuDetail,
  getMenuItems,
  getMenuDetail,
  getSharedMenuDetail
}
