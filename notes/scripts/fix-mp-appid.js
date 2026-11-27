// 固定微信小程序 AppID 的工具脚本。
//
// 背景：HBuilderX CLI 执行 publish --platform mp-weixin 时，会把 manifest.json 中
// mp-weixin.appid 清成 null，导致产物 project.config.json 里变成 touristappid（游客模式）。
// 这个脚本负责把固定 AppID 写回去：
//   1) manifest.json 的 mp-weixin.appid
//   2) unpackage/dist/{build,dev}/mp-weixin/project.config.json
//
// 用法：node notes/scripts/fix-mp-appid.js（每次发布小程序后执行一次即可）
const fs = require('fs')
const path = require('path')

// 小程序固定 AppID，任何时候都不要再改
const APPID = 'wx3aaf4a5a6289b796'

const projectRoot = path.resolve(__dirname, '..')
const manifestPath = path.join(projectRoot, 'manifest.json')

let changed = []

// 1. 修 manifest.json（这个文件带注释，用正则只替换 mp-weixin 块里的 appid）
if (fs.existsSync(manifestPath)) {
  const source = fs.readFileSync(manifestPath, 'utf8')
  const blockRegex = /("mp-weixin"\s*:\s*\{[\s\S]*?)"appid"\s*:\s*(?:null|"[^"]*")/
  const match = source.match(blockRegex)

  if (match) {
    const fixed = source.replace(blockRegex, (all, head) => `${head}"appid" : "${APPID}"`)
    if (fixed !== source) {
      fs.writeFileSync(manifestPath, fixed)
      changed.push('manifest.json')
    }
  } else {
    console.log('[appid] manifest.json 里没找到 mp-weixin.appid 字段，请检查文件结构')
  }
}

// 2. 修构建产物里的 project.config.json
const distDirs = ['unpackage/dist/build/mp-weixin', 'unpackage/dist/dev/mp-weixin']

for (const dir of distDirs) {
  const configPath = path.join(projectRoot, dir, 'project.config.json')
  if (!fs.existsSync(configPath)) continue

  try {
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'))
    if (config.appid !== APPID) {
      config.appid = APPID
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2))
      changed.push(path.join(dir, 'project.config.json'))
    }
  } catch (error) {
    console.log(`[appid] ${configPath} 解析失败：${error.message}`)
  }
}

if (changed.length) {
  console.log(`[appid] 已写回 ${APPID}：${changed.join('、')}`)
} else {
  console.log(`[appid] 已经是 ${APPID}，无需修改`)
}
