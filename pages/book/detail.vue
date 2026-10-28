<template>
	<view class="page">
		<view v-if="loading" class="loading">加载中...</view>

		<view v-else-if="!detail" class="empty-wrap">
			<u-empty text="菜谱不存在或已被删除" mode="list" marginTop="80"></u-empty>
			<view class="back-btn" @click="goBack">返回菜谱列表</view>
		</view>

		<block v-else>
			<image
				v-if="detail.image"
				class="hero-image"
				:src="resolveImageUrl(detail.image)"
				mode="aspectFill"
			/>
			<view v-else class="hero-image hero-image-empty">
				<u-icon name="photo" size="58" color="#c4cad3"></u-icon>
			</view>

			<view class="detail-card">
				<view class="title">{{ detail.name }}</view>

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
						<view class="stat-label">千卡</view>
					</view>
				</view>

				<view class="section">
					<view class="section-title">
						<view class="section-bar"></view>
						<text>食材清单</text>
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

			<view class="bottom-bar">
				<view
					class="favorite-btn"
					:class="{ collected: detail.isFavorite }"
					@click="toggleFavorite"
				>
					<u-icon
						:name="detail.isFavorite ? 'star-fill' : 'star'"
						size="20"
						:color="detail.isFavorite ? '#ffffff' : '#E8820C'"
					></u-icon>
					<text class="favorite-text">
						{{ detail.isFavorite ? '已收藏' : '收藏菜谱' }}
					</text>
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
				shouldFavoriteAfterLogin: false
			}
		},
		computed: {
			contentHtml() {
				return fixRichTextImages(this.detail ? this.detail.content : '')
			}
		},
		onLoad(options) {
			this.recipeId = options && options.id ? Number(options.id) : null

			if (!this.recipeId) {
				this.loading = false
				return
			}

			this.loadDetail()
		},
		onShow() {
			// 从登录页返回后，如果之前是想收藏，自动帮用户完成收藏
			if (this.shouldFavoriteAfterLogin) {
				if (isLoggedIn()) {
					this.shouldFavoriteAfterLogin = false
					this.favoriteAfterLogin()
				} else {
					this.shouldFavoriteAfterLogin = false
				}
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
		padding-bottom: calc(150rpx + env(safe-area-inset-bottom));
		background-color: #f5f7fa;
	}

	.loading {
		padding: 120rpx 0;
		font-size: 26rpx;
		color: #9aa0a8;
		text-align: center;
	}

	.hero-image {
		display: block;
		width: 100%;
		height: 460rpx;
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

	.title {
		font-size: 42rpx;
		font-weight: 700;
		line-height: 1.35;
		color: #1f2d3d;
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

	.bottom-bar {
		position: fixed;
		right: 0;
		bottom: 0;
		left: 0;
		display: flex;
		align-items: center;
		padding: 20rpx 30rpx;
		padding-bottom: calc(20rpx + env(safe-area-inset-bottom));
		background-color: #ffffff;
		box-shadow: 0 -8rpx 24rpx rgba(31, 45, 61, 0.06);
	}

	.favorite-btn {
		display: flex;
		flex: 1;
		align-items: center;
		justify-content: center;
		height: 88rpx;
		color: #E8820C;
		background-color: #ffffff;
		border: 2rpx solid #E8820C;
		border-radius: 44rpx;
		box-sizing: border-box;
	}

	.favorite-btn.collected {
		color: #ffffff;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-color: #E8820C;
	}

	.favorite-text {
		margin-left: 10rpx;
		font-size: 30rpx;
		font-weight: 500;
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
