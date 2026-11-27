// 修改后台管理员密码
// 使用方式：npm run set-admin-password -- 新密码 [账号]
// 账号不填时使用 .env 中的 ADMIN_USERNAME
const bcrypt = require('bcryptjs')
const config = require('../src/config')
const { initPool, execute, closePool } = require('../src/db')

async function main() {
  const password = process.argv[2]
  const username = process.argv[3] || config.admin.username

  if (!password) {
    console.error('用法：npm run set-admin-password -- 新密码 [账号]')
    console.error('示例：npm run set-admin-password -- NewPassword123')
    process.exit(1)
  }

  if (password.length < 8) {
    console.error('密码长度至少 8 位')
    process.exit(1)
  }

  try {
    await initPool()

    const passwordHash = await bcrypt.hash(password, 10)
    const result = await execute(
      'UPDATE admin_users SET password_hash = ? WHERE username = ?',
      [passwordHash, username]
    )

    if (result.affectedRows === 0) {
      console.error(`管理员不存在：${username}`)
      process.exitCode = 1
      return
    }

    console.log(`管理员 ${username} 的密码已更新`)
  } finally {
    await closePool()
  }
}

main().catch((error) => {
  console.error('[修改密码] 失败：', error.message)
  process.exit(1)
})
