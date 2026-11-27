const express = require('express')
const { query } = require('../db')

const router = express.Router()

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

router.get('/versions/latest', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT id, version, content, created_at, updated_at
       FROM app_versions
       ORDER BY id DESC
       LIMIT 1`
    )

    res.json({
      code: 0,
      message: 'ok',
      data: rows.length ? mapVersion(rows[0]) : null
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
