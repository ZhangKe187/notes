// 数据库事务工具。
// 事务的作用：一组 SQL 要么全部成功，要么全部失败，避免出现改了一半的脏数据。
const { getPool } = require('../db')

async function withTransaction(callback) {
  const connection = await getPool().getConnection()

  try {
    await connection.beginTransaction()
    const result = await callback(connection)
    await connection.commit()
    return result
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    // 无论成功失败都要把连接还给连接池
    connection.release()
  }
}

module.exports = { withTransaction }
