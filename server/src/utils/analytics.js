// 埋点写入工具。
// 埋点失败不应该影响正常业务，所以这里会吞掉异常，只打印日志。
const { execute } = require('../db')

async function trackEventSafe({ userId, visitorId, eventType, recipeId }) {
  try {
    const uid = userId ? Number(userId) : null
    const vid = visitorId ? String(visitorId).trim().slice(0, 100) : null

    // 既没有登录用户也没有游客标识时，无法统计，直接跳过
    if (!uid && !vid) return

    await execute(
      `INSERT INTO analytics_events (user_id, visitor_id, event_type, recipe_id)
       VALUES (?, ?, ?, ?)`,
      [uid, vid, eventType, recipeId ? Number(recipeId) : null]
    )
  } catch (error) {
    console.error('[埋点] 写入失败：', error.message)
  }
}

module.exports = { trackEventSafe }
