// 一键发布微信小程序：先编译，再把固定 AppID 写回 manifest 和产物。
// 原因：HBuilderX CLI 每次 publish 都会把 manifest 的 mp-weixin.appid 清成 null，
// 产物 project.config.json 变成 touristappid，所以编译后必须补一次。
//
// 用法：node notes/scripts/publish-mp.js
// 可通过环境变量 HBUILDERX_CLI 指定 HBuilderX cli.exe 路径
const { execFileSync } = require('child_process')
const path = require('path')

const CLI =
  process.env.HBUILDERX_CLI || 'D:/software/HBuilderX/HBuilderX.4.15.2024050802/HBuilderX/cli.exe'
const projectRoot = path.resolve(__dirname, '..')
const repoRoot = path.resolve(projectRoot, '..')

console.log(`[publish] 使用 ${CLI}`)
execFileSync(CLI, ['publish', '--platform', 'mp-weixin', '--project', 'notes'], {
  stdio: 'inherit',
  cwd: repoRoot
})

// 编译完成后写回固定 AppID
require('./fix-mp-appid')
