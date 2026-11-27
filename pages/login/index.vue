<template>
	<view class="page">
		<view class="decor decor-one"></view>
		<view class="decor decor-two"></view>

		<view class="brand">
			<view class="brand-icon">
				<u-icon name="list" size="42" color="#ffffff"></u-icon>
			</view>
			<view class="brand-name">小张便签</view>
		</view>

		<view class="headline">让每一件小事<br />都有条不紊</view>
		<view class="subline">待办清单与每日菜谱，一个便签就够了</view>

		<view class="login-card">
			<!-- 微信小程序：微信一键登录，不需要手机号 -->
			<!-- #ifdef MP-WEIXIN -->
			<button
				class="primary-btn wechat-btn"
				:disabled="loading"
				@click="handleWechatLogin"
			>
				<u-icon name="weixin-fill" size="20" color="#ffffff"></u-icon>
				<text class="btn-text">{{ loading ? '登录中...' : '微信一键登录' }}</text>
			</button>

			<view v-if="configLoaded && demoEnabled" class="demo-link" @click="handleDemoLogin">
				{{ loading ? '登录中...' : '使用演示账号登录' }}
			</view>
			<!-- #endif -->

			<!-- H5 / App：演示登录开启时可用，否则提示使用微信小程序 -->
			<!-- #ifndef MP-WEIXIN -->
			<view v-if="configLoaded && demoEnabled" class="primary-btn" @click="handleDemoLogin">
				<u-icon name="account-fill" size="20" color="#ffffff"></u-icon>
				<text class="btn-text">{{ loading ? '登录中...' : '一键登录（演示）' }}</text>
			</view>
			<view v-else-if="configLoaded && !demoEnabled" class="primary-btn disabled">
				<text class="btn-text">请在微信小程序内登录</text>
			</view>
			<view v-else class="primary-btn disabled">
				<text class="btn-text">加载中...</text>
			</view>
			<!-- #endif -->

			<view class="skip" @click="goBack">暂不登录，先逛逛</view>
		</view>

		<view class="benefits">
			<view class="benefit-item">同步待办</view>
			<view class="benefit-dot"></view>
			<view class="benefit-item">收藏菜谱</view>
			<view class="benefit-dot"></view>
			<view class="benefit-item">专属头像昵称</view>
		</view>

		<view class="footer">小张便签 · 记录生活的小美好</view>
	</view>
</template>

<script>
	import { getVisitorId, isLoggedIn, setLoginData } from '@/common/auth.js'

	export default {
		data() {
			return {
				loading: false,
				configLoaded: false,
				demoEnabled: false,
				redirect: ''
			}
		},
		onLoad(options) {
			this.redirect = options && options.redirect ? decodeURIComponent(options.redirect) : ''

			// 已经登录时不需要再次登录
			if (isLoggedIn()) {
				this.goBack()
				return
			}

			// 从后端读取是否允许演示登录，生产环境可以关闭
			this.loadAppConfig()
		},
		methods: {
			async loadAppConfig() {
				try {
					const config = await this.$api.getAppConfig()
					this.demoEnabled = Boolean(config && config.demoLoginEnabled)
				} catch (error) {
					// 配置读取失败时默认关闭演示登录，避免生产环境被误用
					this.demoEnabled = false
				} finally {
					this.configLoaded = true
				}
			},

			// 微信登录：只使用 wx.login 的 code，不需要手机号授权
			handleWechatLogin() {
				if (this.loading) return

				this.loading = true
				uni.showLoading({ title: '登录中', mask: true })

				uni.login({
					provider: 'weixin',
					success: async (loginResult) => {
						if (!loginResult.code) {
							uni.hideLoading()
							this.loading = false
							uni.showToast({ title: '微信登录失败，请重试', icon: 'none' })
							return
						}

						try {
							// 同时传 visitorId：如果后端没有配置 AppSecret，可以自动回退到演示登录
							const data = await this.$api.loginByWechat(
								loginResult.code,
								getVisitorId()
							)
							this.finishLogin(data)
						} catch (error) {
							uni.hideLoading()
							this.loading = false
							uni.showModal({
								title: '登录失败',
								content: this.demoEnabled
									? `${error.message || '微信登录失败'}，可以尝试使用演示账号登录。`
									: `${error.message || '微信登录失败'}。`,
								showCancel: false,
								confirmText: '知道了'
							})
						}
					},
					fail: () => {
						uni.hideLoading()
						this.loading = false
						uni.showToast({ title: '微信登录失败，请重试', icon: 'none' })
					}
				})
			},

			// 演示登录：同一个设备会得到同一个演示账号
			async handleDemoLogin() {
				if (this.loading) return

				if (!this.demoEnabled) {
					uni.showToast({ title: '演示登录已关闭', icon: 'none' })
					return
				}

				this.loading = true
				uni.showLoading({ title: '登录中', mask: true })

				try {
					const data = await this.$api.loginDemo(getVisitorId())
					this.finishLogin(data)
				} catch (error) {
					uni.hideLoading()
					this.loading = false
					uni.showToast({ title: error.message || '登录失败', icon: 'none' })
				}
			},

			// 登录成功后的公共处理
			finishLogin(data) {
				setLoginData(data.token, data.user)
				uni.hideLoading()
				this.loading = false

				uni.showToast({ title: '登录成功', icon: 'success' })

				setTimeout(() => {
					if (this.redirect) {
						uni.reLaunch({
							url: this.redirect
						})
						return
					}

					uni.navigateBack({
						fail: () => {
							uni.switchTab({
								url: '/pages/index/index'
							})
						}
					})
				}, 600)
			},

			goBack() {
				uni.navigateBack({
					fail: () => {
						uni.switchTab({
							url: '/pages/index/index'
						})
					}
				})
			}
		}
	}
</script>

<style scoped lang="scss">
	.page {
		position: relative;
		min-height: 100vh;
		padding: 90rpx 48rpx 60rpx;
		overflow: hidden;
		background: linear-gradient(160deg, #FFF8EF 0%, #f5f7fa 55%, #FFF3E0 100%);
		box-sizing: border-box;
	}

	.decor {
		position: absolute;
		border-radius: 50%;
	}

	.decor-one {
		top: -160rpx;
		right: -140rpx;
		width: 460rpx;
		height: 460rpx;
		background: radial-gradient(circle, rgba(250, 156, 43, 0.24), transparent 68%);
	}

	.decor-two {
		bottom: 80rpx;
		left: -180rpx;
		width: 420rpx;
		height: 420rpx;
		background: radial-gradient(circle, rgba(251, 191, 36, 0.18), transparent 68%);
	}

	.brand {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
	}

	.brand-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 96rpx;
		height: 96rpx;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 28rpx;
		box-shadow: 0 14rpx 30rpx rgba(250, 156, 43, 0.28);
	}

	.brand-name {
		margin-left: 20rpx;
		font-size: 38rpx;
		font-weight: 700;
		color: #1f2d3d;
		letter-spacing: 2rpx;
	}

	.headline {
		position: relative;
		z-index: 1;
		margin-top: 76rpx;
		font-size: 54rpx;
		font-weight: 700;
		line-height: 1.35;
		color: #1f2d3d;
		letter-spacing: 2rpx;
	}

	.subline {
		position: relative;
		z-index: 1;
		margin-top: 20rpx;
		font-size: 26rpx;
		color: #8a8f99;
	}

	.login-card {
		position: relative;
		z-index: 1;
		padding: 40rpx 30rpx 26rpx;
		margin-top: 70rpx;
		background-color: rgba(255, 255, 255, 0.92);
		border-radius: 30rpx;
		box-shadow: 0 18rpx 50rpx rgba(31, 45, 61, 0.1);
	}

	.primary-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		height: 92rpx;
		color: #ffffff;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border: none;
		border-radius: 46rpx;
		box-shadow: 0 14rpx 28rpx rgba(250, 156, 43, 0.28);
	}

	.primary-btn.disabled {
		opacity: 0.65;
		box-shadow: none;
	}

	.wechat-btn {
		padding: 0;
		margin: 0;
		font-size: 30rpx;
		line-height: normal;
	}

	.btn-text {
		margin-left: 12rpx;
		font-size: 30rpx;
		font-weight: 500;
	}

	.demo-link {
		padding: 30rpx 0 18rpx;
		font-size: 26rpx;
		color: #E8820C;
		text-align: center;
	}

	.skip {
		padding: 14rpx 0 6rpx;
		font-size: 26rpx;
		color: #9aa0a8;
		text-align: center;
	}

	.benefits {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		margin-top: 50rpx;
	}

	.benefit-item {
		font-size: 23rpx;
		color: #9aa0a8;
	}

	.benefit-dot {
		width: 6rpx;
		height: 6rpx;
		margin: 0 18rpx;
		background-color: #c4cad3;
		border-radius: 50%;
	}

	.footer {
		position: relative;
		z-index: 1;
		margin-top: 100rpx;
		font-size: 22rpx;
		color: #b6bcc6;
		text-align: center;
		letter-spacing: 2rpx;
	}
</style>
