<template>
	<view class="page">
		<view v-if="loading" class="skeleton-wrap">
			<view class="skeleton-card">
				<u-skeleton :loading="true" :rows="4" title avatar :avatar-size="80"></u-skeleton>
			</view>
		</view>

		<view v-else-if="!detail" class="empty-wrap">
			<u-empty text="菜单不存在或已删除" mode="list" marginTop="80"></u-empty>
		</view>

		<block v-else>
			<view class="menu-hero">
				<view class="menu-title">{{ detail.title || '我的菜单' }}</view>
				<view class="menu-sub">{{ detail.itemCount }} 道菜 · {{ formatDateTime(detail.createdAt) }}</view>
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

			<view class="share-card">
				<!-- #ifdef MP-WEIXIN -->
				<button v-if="canShare" class="share-btn" open-type="share">
					<u-icon name="weixin-fill" size="19" color="#ffffff"></u-icon>
					<text class="share-text">分享给微信好友</text>
				</button>
				<view v-else class="share-btn ad-btn" @click="watchRewardAd">
					<u-icon name="play-circle" size="19" color="#ffffff"></u-icon>
					<text class="share-text">看激励视频后分享</text>
				</view>
				<view class="share-tip">
					{{ canShare ? '每日首次分享免费' : '今日免费分享次数已用完，观看广告后可继续分享' }}
				</view>
				<!-- #endif -->

				<!-- #ifndef MP-WEIXIN -->
				<view class="share-btn ad-btn" @click="showShareHint">
					<u-icon name="weixin-fill" size="19" color="#ffffff"></u-icon>
					<text class="share-text">分享给微信好友</text>
				</view>
				<view class="share-tip">请在微信小程序内分享菜单</view>
				<!-- #endif -->
			</view>

			<view class="delete-btn" @click="confirmDelete">删除菜单</view>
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
				menuId: null,
				detail: null,
				loading: true,
				shareStatus: { freeAvailable: true, needAd: false },
				adWatched: false,
				adLoading: false,
				rewardedAd: null
			}
		},
		computed: {
			canShare() {
				return this.shareStatus.freeAvailable || this.adWatched
			}
		},
		onLoad(options) {
			this.menuId = options && options.id ? Number(options.id) : null

			if (!this.menuId) {
				this.loading = false
				return
			}

			if (!isLoggedIn()) {
				this.loading = false
				uni.navigateTo({ url: '/pages/login/index' })
				return
			}

			this.loadDetail()
			this.loadShareStatus()
		},
		onShow() {
			if (this.menuId && isLoggedIn() && !this.detail && !this.loading) {
				this.loadDetail()
				this.loadShareStatus()
			}
		},
		onShareAppMessage() {
			const type = this.shareStatus.freeAvailable ? 'free' : 'ad'
			const image = this.detail && this.detail.items && this.detail.items[0]
				? this.detail.items[0].image
				: ''

			this.$api.recordMenuShare(this.menuId, type).catch(() => {})
			setTimeout(() => {
				this.adWatched = false
				this.loadShareStatus()
			}, 800)

			return {
				title: this.detail ? this.detail.title || '我的点菜菜单' : '我的点菜菜单',
				path: `/pages/menus/share?token=${this.detail ? this.detail.shareToken : ''}`,
				imageUrl: image ? resolveImageUrl(image) : undefined
			}
		},
		methods: {
			resolveImageUrl,

			async loadDetail() {
				this.loading = true

				try {
					this.detail = await this.$api.getMenu(this.menuId)
				} catch (error) {
					this.detail = null
					if (error.statusCode === 401) {
						uni.navigateTo({ url: '/pages/login/index' })
					}
				} finally {
					this.loading = false
				}
			},

			async loadShareStatus() {
				try {
					const status = await this.$api.getMenuShareStatus(this.menuId)
					this.shareStatus = status || { freeAvailable: true, needAd: false }
				} catch (error) {
					this.shareStatus = { freeAvailable: true, needAd: false }
				}
			},

			watchRewardAd() {
				// #ifdef MP-WEIXIN
				if (this.adLoading) return
				if (!wx.createRewardedVideoAd) {
					uni.showToast({ title: '当前微信版本不支持激励视频', icon: 'none' })
					return
				}
				this.adLoading = true

				if (!this.rewardedAd) {
					this.rewardedAd = wx.createRewardedVideoAd({ adUnitId: AD_UNITS.rewarded })
					this.rewardedAd.onClose((res) => {
						this.adLoading = false
						if (res && res.isEnded) {
							this.adWatched = true
							uni.showToast({ title: '已解锁，点击分享', icon: 'none' })
						} else {
							uni.showToast({ title: '完整观看广告后才能分享', icon: 'none' })
						}
					})
					this.rewardedAd.onError(() => {
						this.adLoading = false
					})
				}

				this.rewardedAd
					.show()
					.catch(() => this.rewardedAd.load().then(() => this.rewardedAd.show()))
					.catch(() => {
						this.adLoading = false
						uni.showToast({ title: '广告加载失败，请稍后再试', icon: 'none' })
					})
				// #endif
			},

			showShareHint() {
				uni.showToast({ title: '请在微信小程序内分享菜单', icon: 'none' })
			},

			goRecipe(item) {
				if (!item.recipeId) {
					uni.showToast({ title: '该菜谱已删除', icon: 'none' })
					return
				}

				uni.navigateTo({
					url: `/pages/book/detail?id=${item.recipeId}`
				})
			},

			confirmDelete() {
				uni.showModal({
					title: '删除菜单',
					content: '删除后分享链接也将失效，确定删除吗？',
					confirmColor: '#f56c6c',
					success: async (res) => {
						if (!res.confirm) return

						try {
							await this.$api.deleteMenu(this.menuId)
							uni.showToast({ title: '已删除', icon: 'success' })
							setTimeout(() => {
								uni.redirectTo({ url: '/pages/menus/index' })
							}, 500)
						} catch (error) {
							// 错误提示已在请求封装里统一处理
						}
					}
				})
			},

			formatDateTime(value) {
				if (!value) return ''
				const date = new Date(value)
				if (Number.isNaN(date.getTime())) return ''
				const pad = (num) => String(num).padStart(2, '0')
				return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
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

	.menu-title {
		font-size: 40rpx;
		font-weight: 700;
		color: #ffffff;
	}

	.menu-sub {
		margin-top: 12rpx;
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

	.share-card {
		padding: 30rpx;
		margin-top: 26rpx;
		background-color: #ffffff;
		border-radius: 26rpx;
		box-shadow: 0 8rpx 24rpx rgba(31, 45, 61, 0.05);
	}

	.share-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		height: 88rpx;
		padding: 0;
		margin: 0;
		font-size: 30rpx;
		line-height: normal;
		color: #ffffff;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border: none;
		border-radius: 44rpx;
		box-shadow: 0 12rpx 26rpx rgba(250, 156, 43, 0.28);
	}

	.share-text {
		margin-left: 10rpx;
		font-size: 30rpx;
		font-weight: 500;
	}

	.share-tip {
		margin-top: 16rpx;
		font-size: 23rpx;
		color: #9aa0a8;
		text-align: center;
	}

	.delete-btn {
		padding: 28rpx 0;
		margin-top: 26rpx;
		font-size: 27rpx;
		color: #f56c6c;
		text-align: center;
		background-color: #ffffff;
		border-radius: 26rpx;
	}

	.empty-wrap {
		padding-top: 40rpx;
	}
</style>
