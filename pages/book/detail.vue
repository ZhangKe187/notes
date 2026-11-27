<template>
	<view class="page">
		<view v-if="loading" class="skeleton-wrap">
			<view class="skeleton-hero"></view>
			<view class="skeleton-card">
				<u-skeleton :loading="true" :rows="4" title></u-skeleton>
			</view>
		</view>

		<view v-else-if="!detail" class="empty-wrap">
			<u-empty text="菜谱不存在或已被删除" mode="list" marginTop="80"></u-empty>
			<view class="back-btn" @click="goBack">返回菜谱列表</view>
		</view>

		<block v-else>
			<view class="hero-image">
				<u--image
					:src="resolveImageUrl(detail.image) || '/static/placeholder-image.png'"
					width="100%"
					height="500rpx"
					:show-loading="false"
					error-icon="/static/placeholder-image.png"
				/>
			</view>

			<view class="detail-card">
				<view class="card-head">
					<view class="title">{{ detail.name }}</view>

					<view class="head-actions">
						<view
							class="icon-btn"
							:class="{ collected: detail.isFavorite }"
							@click="toggleFavorite"
						>
							<u-icon
								:name="detail.isFavorite ? 'star-fill' : 'star'"
								size="20"
								:color="detail.isFavorite ? '#ffffff' : '#E8820C'"
							></u-icon>
						</view>

						<!-- #ifdef MP-WEIXIN -->
						<button class="icon-btn share-icon" open-type="share">
							<u-icon name="weixin-fill" size="19" color="#E8820C"></u-icon>
						</button>
						<!-- #endif -->

						<!-- #ifndef MP-WEIXIN -->
						<view class="icon-btn share-icon" @click="showShareHint">
							<u-icon name="weixin-fill" size="19" color="#E8820C"></u-icon>
						</view>
						<!-- #endif -->
					</view>
				</view>

				<view class="tags">
					<text
						v-for="category in detail.categories"
						:key="category.id"
						class="tag"
					>
						{{ category.name }}
					</text>
				</view>

				<view class="stats">
					<view class="stat">
						<view class="stat-value">{{ detail.cookTime }}</view>
						<view class="stat-label">制作分钟</view>
					</view>
					<view class="stat-line"></view>
					<view class="stat">
						<view class="stat-value">{{ detail.calories }}</view>
						<view class="stat-label">kcal</view>
					</view>
				</view>

				<view class="section">
					<view class="section-head">
						<view class="section-title">
							<view class="section-bar"></view>
							<text>食材清单</text>
						</view>
						<view
							v-if="detail.ingredients.length"
							class="shopping-btn"
							@click="generateShoppingList"
						>
							<u-icon name="shopping-cart" size="14" color="#E8820C"></u-icon>
							<text class="shopping-text">一键生成今日买菜清单</text>
						</view>
					</view>

					<view v-if="detail.ingredients.length" class="ingredients">
						<view
							v-for="ingredient in detail.ingredients"
							:key="ingredient.id"
							class="ingredient"
						>
							<text class="ingredient-name">{{ ingredient.name }}</text>
							<text class="ingredient-amount">{{ ingredient.amount || '适量' }}</text>
						</view>
					</view>
					<view v-else class="section-empty">暂无食材清单</view>
				</view>

				<view class="section">
					<view class="section-title">
						<view class="section-bar"></view>
						<text>详细图文</text>
					</view>

					<rich-text
						v-if="detail.content"
						class="rich-text"
						:nodes="contentHtml"
					></rich-text>
					<view v-else class="section-empty">暂无详细图文</view>
				</view>
			</view>
		</block>
	</view>
</template>

<script>
	import { isLoggedIn } from '@/common/auth.js'
	import { addFavorite, removeFavorite } from '@/common/api.js'
	import { resolveImageUrl, fixRichTextImages } from '@/common/image.js'

	export default {
		data() {
			return {
				recipeId: null,
				detail: null,
				loading: true,
				favoriting: false,
				generating: false,
				fromShare: false,
				shouldFavoriteAfterLogin: false,
				shouldShoppingAfterLogin: false
			}
		},
		computed: {
			contentHtml() {
				return fixRichTextImages(this.detail ? this.detail.content : '')
			}
		},
		onLoad(options) {
			this.recipeId = options && options.id ? Number(options.id) : null
			this.fromShare = Boolean(options && String(options.fromShare) === '1')

			if (!this.recipeId) {
				this.loading = false
				return
			}

			if (this.fromShare && !isLoggedIn()) {
				this.loading = false
				uni.showModal({
					title: '提示',
					content: '登录后才能查看好友分享的菜谱',
					confirmText: '去登录',
					cancelText: '返回',
					success: (res) => {
						if (res.confirm) {
							const redirect = `/pages/book/detail?id=${this.recipeId}&fromShare=1`
							uni.navigateTo({
								url: `/pages/login/index?redirect=${encodeURIComponent(redirect)}`
							})
						} else {
							this.goBack()
						}
					}
				})
				return
			}

			this.loadDetail()
		},
		onShow() {
			if (this.fromShare && !this.detail && !this.loading && isLoggedIn()) {
				this.loadDetail()
			}

			// 从登录页返回后，如果之前是想收藏，自动帮用户完成收藏
			if (this.shouldFavoriteAfterLogin) {
				if (isLoggedIn()) {
					this.shouldFavoriteAfterLogin = false
					this.favoriteAfterLogin()
				} else {
					this.shouldFavoriteAfterLogin = false
				}
			}

			if (this.shouldShoppingAfterLogin) {
				if (isLoggedIn()) {
					this.shouldShoppingAfterLogin = false
					this.doGenerateShoppingList()
				} else {
					this.shouldShoppingAfterLogin = false
				}
			}
		},
		onShareAppMessage() {
			const image = this.detail && this.detail.image

			return {
				title: this.detail ? this.detail.name : '小张便签菜谱',
				path: `/pages/book/detail?id=${this.recipeId}`,
				imageUrl: image ? resolveImageUrl(image) : undefined
			}
		},
		onShareTimeline() {
			return {
				title: this.detail ? this.detail.name : '小张便签菜谱',
				query: `id=${this.recipeId}`
			}
		},
		methods: {
			resolveImageUrl,

			async loadDetail() {
				this.loading = true

				try {
					this.detail = await this.$api.getRecipe(this.recipeId)

					if (this.detail && this.detail.name) {
						uni.setNavigationBarTitle({ title: this.detail.name })
					}
				} catch (error) {
					this.detail = null
				} finally {
					this.loading = false
				}
			},

			async toggleFavorite() {
				if (this.favoriting || !this.detail) return

				if (!isLoggedIn()) {
					uni.showModal({
						title: '提示',
						content: '登录后才能收藏菜谱',
						confirmText: '去登录',
						cancelText: '再看看',
						success: (res) => {
							if (res.confirm) {
								this.shouldFavoriteAfterLogin = true
								uni.navigateTo({
									url: '/pages/login/index'
								})
							}
						}
					})
					return
				}

				this.favoriting = true

				try {
					if (this.detail.isFavorite) {
						await removeFavorite(this.detail.id)
						this.detail.isFavorite = false
						uni.showToast({ title: '已取消收藏', icon: 'none' })
					} else {
						await addFavorite(this.detail.id)
						this.detail.isFavorite = true
						uni.showToast({ title: '收藏成功', icon: 'success' })
					}
				} catch (error) {
					// 错误提示已在请求封装里统一处理
				} finally {
					this.favoriting = false
				}
			},

			async favoriteAfterLogin() {
				if (!this.detail || this.detail.isFavorite) return

				try {
					await addFavorite(this.detail.id)
					this.detail.isFavorite = true
					uni.showToast({ title: '收藏成功', icon: 'success' })
				} catch (error) {
					// 错误提示已在请求封装里统一处理
				}
			},

			generateShoppingList() {
				if (this.generating || !this.detail) return

				if (!isLoggedIn()) {
					uni.showModal({
						title: '提示',
						content: '登录后才能把买菜清单加入待办',
						confirmText: '去登录',
						cancelText: '再看看',
						success: (res) => {
							if (res.confirm) {
								this.shouldShoppingAfterLogin = true
								uni.navigateTo({ url: '/pages/login/index' })
							}
						}
					})
					return
				}

				this.doGenerateShoppingList()
			},

			async doGenerateShoppingList() {
				if (this.generating || !this.detail) return

				this.generating = true

				try {
					const data = await this.$api.generateShoppingTodos(this.detail.id)
					uni.showModal({
						title: '已加入待办',
						content: `已生成 ${data.createdCount} 条买菜待办，是否去查看？`,
						confirmText: '去查看',
						cancelText: '继续逛',
						success: (res) => {
							if (res.confirm) {
								uni.switchTab({ url: '/pages/index/index' })
							}
						}
					})
				} catch (error) {
					// 错误提示已在请求封装里统一处理
				} finally {
					this.generating = false
				}
			},

			showShareHint() {
				uni.showToast({ title: '请在微信小程序内分享菜谱', icon: 'none' })
			},

			goBack() {
				uni.navigateBack({
					fail: () => {
						uni.switchTab({
							url: '/pages/book/index'
						})
					}
				})
			}
		}
	}
</script>

<style scoped lang="scss">
	.page {
		min-height: 100vh;
		padding-bottom: calc(40rpx + env(safe-area-inset-bottom));
		background-color: #f5f7fa;
	}

	.loading {
		padding: 120rpx 0;
		font-size: 26rpx;
		color: #9aa0a8;
		text-align: center;
	}

	.skeleton-hero {
		width: 100%;
		height: 500rpx;
		background-color: #e9edf2;
	}

	.skeleton-card {
		padding: 34rpx 30rpx;
		margin-top: -36rpx;
		background-color: #ffffff;
		border-radius: 36rpx 36rpx 0 0;
	}

	.hero-image {
		display: block;
		width: 100%;
		height: 500rpx;
		background-color: #e9edf2;
	}

	.hero-image-empty {
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.detail-card {
		position: relative;
		padding: 34rpx 30rpx 40rpx;
		margin-top: -36rpx;
		background-color: #ffffff;
		border-radius: 36rpx 36rpx 0 0;
	}

	.card-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
	}

	.title {
		flex: 1;
		min-width: 0;
		font-size: 42rpx;
		font-weight: 700;
		line-height: 1.35;
		color: #1f2d3d;
	}

	/* 收藏、分享按钮：标题右侧的圆形图标按钮 */
	.head-actions {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		padding-top: 4rpx;
	}

	.icon-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 72rpx;
		height: 72rpx;
		padding: 0;
		margin: 0 0 0 16rpx;
		line-height: 1;
		background-color: #FFF4E5;
		border: none;
		border-radius: 50%;
		box-sizing: border-box;
	}

	.icon-btn.collected {
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
	}

	.icon-btn::after {
		border: none;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		margin-top: 16rpx;
	}

	.tag {
		padding: 6rpx 16rpx;
		margin: 0 12rpx 10rpx 0;
		font-size: 22rpx;
		color: #E8820C;
		background-color: #FFF4E5;
		border-radius: 10rpx;
	}

	.stats {
		display: flex;
		align-items: center;
		padding: 26rpx 0;
		margin-top: 20rpx;
		border-top: 1rpx solid #f2f4f7;
		border-bottom: 1rpx solid #f2f4f7;
	}

	.stat {
		flex: 1;
		text-align: center;
	}

	.stat-value {
		font-size: 38rpx;
		font-weight: 700;
		color: #E8820C;
	}

	.stat-label {
		margin-top: 6rpx;
		font-size: 22rpx;
		color: #9aa0a8;
	}

	.stat-line {
		width: 1rpx;
		height: 60rpx;
		background-color: #eef0f3;
	}

	.section {
		margin-top: 36rpx;
	}

	.section-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 22rpx;
	}

	.section-head .section-title {
		margin-bottom: 0;
	}

	.shopping-btn {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		padding: 10rpx 18rpx;
		margin-left: 14rpx;
		background-color: #FFF4E5;
		border-radius: 26rpx;
	}

	.shopping-text {
		margin-left: 6rpx;
		font-size: 21rpx;
		color: #E8820C;
	}

	.section-title {
		display: flex;
		align-items: center;
		margin-bottom: 22rpx;
		font-size: 32rpx;
		font-weight: 600;
		color: #1f2d3d;
	}

	.section-bar {
		width: 8rpx;
		height: 30rpx;
		margin-right: 14rpx;
		background: linear-gradient(180deg, #FA9C2B, #E8820C);
		border-radius: 4rpx;
	}

	.ingredients {
		padding: 8rpx 24rpx;
		background-color: #f8fafb;
		border-radius: 20rpx;
	}

	.ingredient {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 22rpx 0;
		border-bottom: 1rpx dashed #e5e9ee;
	}

	.ingredient:last-child {
		border-bottom: none;
	}

	.ingredient-name {
		font-size: 28rpx;
		color: #3b4553;
	}

	.ingredient-amount {
		font-size: 26rpx;
		color: #E8820C;
	}

	.rich-text {
		font-size: 28rpx;
		line-height: 1.85;
		color: #4b5563;
		word-break: break-word;
	}

	.section-empty {
		padding: 30rpx 0;
		font-size: 26rpx;
		color: #b6bcc6;
		text-align: center;
	}

	.empty-wrap {
		padding-top: 100rpx;
	}

	.back-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 320rpx;
		height: 84rpx;
		margin: 40rpx auto 0;
		font-size: 28rpx;
		color: #ffffff;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 42rpx;
	}
</style>
