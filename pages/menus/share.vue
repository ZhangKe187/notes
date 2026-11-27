<template>
	<view class="page">
		<view v-if="needLogin" class="login-card">
			<view class="login-icon">
				<u-icon name="lock" size="44" color="#E8820C"></u-icon>
			</view>
			<view class="login-title">登录后查看好友菜单</view>
			<view class="login-desc">登录后即可查看菜单和菜谱详情</view>
			<view class="login-btn" @click="goLogin">去登录</view>
		</view>

		<view v-else-if="loading" class="skeleton-wrap">
			<view class="skeleton-card">
				<u-skeleton :loading="true" :rows="4" title avatar :avatar-size="80"></u-skeleton>
			</view>
		</view>

		<view v-else-if="!detail" class="empty-wrap">
			<u-empty text="菜单不存在或分享链接已失效" mode="list" marginTop="80"></u-empty>
		</view>

		<block v-else>
			<view class="menu-hero">
				<view class="menu-from">{{ detail.nickname || '好友' }} 分享的菜单</view>
				<view class="menu-title">{{ detail.title || '今日点菜' }}</view>
				<view class="menu-sub">{{ detail.itemCount }} 道菜</view>
			</view>

			<view class="menu-list">
				<view
					v-for="(item, index) in detail.items"
					:key="item.id"
					class="dish-card"
					@click="goRecipe(item)"
				>
					<view class="dish-index">{{ index + 1 }}</view>
					<view class="dish-image">
						<u--image
							:src="resolveImageUrl(item.image) || '/static/placeholder-image.png'"
							width="110rpx"
							height="110rpx"
							radius="16rpx"
							:show-loading="false"
							error-icon="/static/placeholder-image.png"
						/>
					</view>
					<view class="dish-name">{{ item.name }}</view>
					<u-icon name="arrow-right" size="14" color="#c4cad3"></u-icon>
				</view>
			</view>

			<view class="create-btn" @click="goCreate">
				<u-icon name="plus-circle" size="18" color="#ffffff"></u-icon>
				<text class="create-text">我也要点菜</text>
			</view>
		</block>
	</view>
</template>

<script>
	import { isLoggedIn } from '@/common/auth.js'
	import { resolveImageUrl } from '@/common/image.js'
	import { AD_UNITS } from '@/common/config.js'

	export default {
		data() {
			return {
				token: '',
				detail: null,
				loading: false,
				needLogin: false,
				adShown: false
			}
		},
		onLoad(options) {
			this.token = options && options.token ? String(options.token) : ''

			if (!isLoggedIn()) {
				this.needLogin = true
				return
			}

			this.loadSharedMenu()
		},
		onShow() {
			if (!this.token) {
				if (isLoggedIn()) {
					this.needLogin = false
				}
				return
			}

			if (isLoggedIn() && this.needLogin) {
				this.needLogin = false
				this.loadSharedMenu()
				return
			}

			if (isLoggedIn() && !this.detail && !this.loading) {
				this.loadSharedMenu()
			}
		},
		methods: {
			resolveImageUrl,

			goLogin() {
				const redirect = `/pages/menus/share?token=${this.token}`
				uni.navigateTo({
					url: `/pages/login/index?redirect=${encodeURIComponent(redirect)}`
				})
			},

			async loadSharedMenu() {
				if (!this.token || this.loading) return

				this.loading = true

				try {
					this.detail = await this.$api.getSharedMenu(this.token)
					this.showInterstitialAd()
				} catch (error) {
					this.detail = null
					if (error.statusCode === 401) {
						this.needLogin = true
					}
				} finally {
					this.loading = false
				}
			},

			showInterstitialAd() {
				// #ifdef MP-WEIXIN
				if (this.adShown) return
				this.adShown = true

				if (wx.createInterstitialAd) {
					const ad = wx.createInterstitialAd({ adUnitId: AD_UNITS.interstitial })
					ad.onError(() => {})
					ad.show().catch(() => {})
				}
				// #endif
			},

			goRecipe(item) {
				if (!item.recipeId) {
					uni.showToast({ title: '该菜谱已删除', icon: 'none' })
					return
				}

				uni.navigateTo({
					url: `/pages/book/detail?id=${item.recipeId}&fromShare=1`
				})
			},

			goCreate() {
				uni.navigateTo({ url: '/pages/menus/create' })
			}
		}
	}
</script>

<style scoped lang="scss">
	.page {
		min-height: 100vh;
		padding: 24rpx 24rpx 60rpx;
		box-sizing: border-box;
		background-color: #f5f7fa;
	}

	.login-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 90rpx 40rpx;
		margin-top: 80rpx;
		background-color: #ffffff;
		border-radius: 28rpx;
		box-shadow: 0 10rpx 30rpx rgba(31, 45, 61, 0.07);
	}

	.login-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 150rpx;
		height: 150rpx;
		background-color: #FFF4E5;
		border-radius: 50%;
	}

	.login-title {
		margin-top: 32rpx;
		font-size: 34rpx;
		font-weight: 600;
		color: #1f2d3d;
	}

	.login-desc {
		margin-top: 14rpx;
		font-size: 25rpx;
		color: #8a8f99;
		text-align: center;
	}

	.login-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 360rpx;
		height: 88rpx;
		margin-top: 44rpx;
		font-size: 30rpx;
		color: #ffffff;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 44rpx;
		box-shadow: 0 12rpx 28rpx rgba(250, 156, 43, 0.28);
	}

	.skeleton-card {
		padding: 30rpx;
		background-color: #ffffff;
		border-radius: 24rpx;
	}

	.menu-hero {
		padding: 38rpx 30rpx;
		margin-bottom: 24rpx;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 28rpx;
		box-shadow: 0 14rpx 32rpx rgba(250, 156, 43, 0.24);
	}

	.menu-from {
		font-size: 23rpx;
		color: rgba(255, 255, 255, 0.82);
	}

	.menu-title {
		margin-top: 10rpx;
		font-size: 40rpx;
		font-weight: 700;
		color: #ffffff;
	}

	.menu-sub {
		margin-top: 10rpx;
		font-size: 23rpx;
		color: rgba(255, 255, 255, 0.82);
	}

	.menu-list {
		overflow: hidden;
		background-color: #ffffff;
		border-radius: 26rpx;
		box-shadow: 0 8rpx 24rpx rgba(31, 45, 61, 0.05);
	}

	.dish-card {
		display: flex;
		align-items: center;
		padding: 22rpx 24rpx;
		border-bottom: 1rpx solid #f2f4f7;
	}

	.dish-card:last-child {
		border-bottom: none;
	}

	.dish-index {
		flex-shrink: 0;
		width: 42rpx;
		height: 42rpx;
		margin-right: 16rpx;
		font-size: 22rpx;
		font-weight: 600;
		line-height: 42rpx;
		color: #E8820C;
		text-align: center;
		background-color: #FFF4E5;
		border-radius: 50%;
	}

	.dish-image {
		flex-shrink: 0;
		width: 110rpx;
		height: 110rpx;
		border-radius: 16rpx;
	}

	.dish-image-empty {
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: #f1f4f8;
	}

	.dish-name {
		flex: 1;
		min-width: 0;
		padding: 0 18rpx;
		font-size: 29rpx;
		font-weight: 500;
		color: #1f2d3d;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.create-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 88rpx;
		margin-top: 26rpx;
		color: #ffffff;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 44rpx;
		box-shadow: 0 12rpx 26rpx rgba(250, 156, 43, 0.28);
	}

	.create-text {
		margin-left: 10rpx;
		font-size: 30rpx;
		font-weight: 500;
	}

	.empty-wrap {
		padding-top: 40rpx;
	}
</style>
