// 后端地址
// 本机局域网 IP：手机（同一 WiFi）和微信开发者工具都能访问
// 换网络后 IP 变了要同步修改，可参考 server/.env 里的 PUBLIC_BASE_URL
// 正式上线时需要换成已配置到小程序后台的 HTTPS 域名。
export const baseURL = 'https://api.corezhang.com'
// export const baseURL = 'http://192.168.1.10:3000'

// 注意：客户端版本号不再写死在这里，页面统一读取接口 /api/client/versions/latest

export const AD_UNITS = {
  rewarded: 'adunit-5ce57b02033b5a50',
  interstitial: 'adunit-cf25bc9b7a812de4'
}
