<template>
	<view class="page">
		<view class="hero">
			<view class="hero-title">我要点菜</view>
			<input
				v-model="title"
				class="title-input"
				placeholder="给这桌菜起个名字（选填）"
				placeholder-class="title-placeholder"
				maxlength="100"
			/>
		</view>

		<view class="catalog">
			<scroll-view scroll-y class="menu">
				<view v-if="categories.length === 0 && !loading" class="menu-empty">暂无分类</view>
				<view
					v-for="category in categories"
					:key="category.id"
					class="menu-item"
					:class="{ active: category.id === activeId }"
					@click="selectCategory(category)"
				>
					<view class="menu-name">{{ category.name }}</view>
					<view class="menu-count">{{ category.recipeCount }}</view>
				</view>
			</scroll-view>

			<scroll-view scroll-y class="content">
				<view v-if="loading" class="skeleton-list">
					<view v-for="item in 3" :key="item" class="skeleton-card">
						<u-skeleton :loading="true" :rows="2" title avatar :avatar-size="72"></u-skeleton>
					</view>
				</view>

				<block v-else>
					<view v-if="currentCategory" class="content-head">
						<view class="content-title">{{ currentCategory.name }}</view>
						<view class="content-count">{{ recipes.length }} 道</view>
					</view>

					<view
						v-for="recipe in recipes"
						:key="recipe.id"
						class="recipe-card"
						:class="{ selected: isSelected(recipe.id) }"
						@click="toggleRecipe(recipe)"
					>
						<view class="recipe-image">
							<u--image
								:src="resolveImageUrl(recipe.image) || '/static/placeholder-image.png'"
								width="140rpx"
								height="140rpx"
								radius="16rpx"
								:show-loading="false"
								error-icon="/static/placeholder-image.png"
							/>
						</view>

						<view class="recipe-info">
							<view class="recipe-name">{{ recipe.name }}</view>
							<view class="recipe-meta">{{ recipe.cookTime }} 分钟 · {{ recipe.calories }} kcal</view>
						</view>

						<view class="select-box" :class="{ checked: isSelected(recipe.id) }">
							<u-icon
								v-if="isSelected(recipe.id)"
								name="checkmark"
								size="14"
								color="#ffffff"
							></u-icon>
							<u-icon v-else name="plus" size="14" color="#E8820C"></u-icon>
						</view>
					</view>

					<view v-if="recipes.length === 0" class="empty-wrap">
						<u-empty text="这个分类还没有菜谱" mode="list" marginTop="50"></u-empty>
					</view>
				</block>
			</scroll-view>
		</view>

		<view class="bottom-bar">
			<view class="selected-info" @click="openPicker">
				<view class="selected-count">已选 {{ selectedRecipes.length }} 道</view>
				<view v-if="selectedRecipes.length" class="selected-more">
					<text>查看</text>
					<u-icon name="arrow-right" size="12" color="#E8820C"></u-icon>
				</view>
				<view v-if="selectedRecipes.length" class="clear-btn" @click.stop="clearSelected">清空</view>
			</view>
			<view
				class="submit-btn"
				:class="{ disabled: selectedRecipes.length === 0 || submitting }"
				@click="handleCreate"
			>
				{{ submitting ? '生成中...' : '生成菜单' }}
			</view>
		</view>

		<!-- 已选菜品弹框 -->
		<view v-if="pickerVisible" class="picker-mask" @click="closePicker">
			<view class="picker" @click.stop>
				<view class="picker-head">
					<view class="picker-title">已选菜品</view>
					<text class="picker-count">{{ selectedRecipes.length }} 道</text>
					<view class="picker-close" @click="closePicker">
						<u-icon name="close" size="18" color="#9aa0a8"></u-icon>
					</view>
				</view>

				<scroll-view scroll-y class="picker-list">
					<view v-if="selectedRecipes.length === 0" class="picker-empty">
						还没有选菜，回去点几道吧
					</view>

					<view
						v-for="item in selectedRecipes"
						:key="item.id"
						class="picker-item"
					>
						<view class="picker-image">
							<u--image
								:src="resolveImageUrl(item.image) || '/static/placeholder-image.png'"
								width="88rpx"
								height="88rpx"
								radius="12rpx"
								:show-loading="false"
								error-icon="/static/placeholder-image.png"
							/>
						</view>

						<view class="picker-info">
							<view class="picker-name">{{ item.name }}</view>
							<view class="picker-meta">
								{{ item.cookTime }} 分钟 · {{ item.calories }} kcal
							</view>
						</view>

						<view class="picker-remove" @click="removeSelected(item.id)">
							<u-icon name="minus-circle" size="22" color="#f56c6c"></u-icon>
						</view>
					</view>
				</scroll-view>

				<view class="picker-foot">
					<view class="picker-clear" @click="clearSelected">清空</view>
					<view class="picker-done" @click="closePicker">完成</view>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
	import { isLoggedIn } from '@/common/auth.js'
	import { resolveImageUrl } from '@/common/image.js'

	export default {
		data() {
			return {
				title: '',
				categories: [],
				activeId: null,
				recipes: [],
				// 已选菜谱对象（保持选择顺序），弹框里展示和移除都用它
				selectedRecipes: [],
				pickerVisible: false,
				loading: false,
				submitting: false
			}
		},
		computed: {
			currentCategory() {
				return this.categories.find((item) => item.id === this.activeId) || null
			},
			selectedIds() {
				return this.selectedRecipes.map((item) => item.id)
			}
		},
		onShow() {
			if (!isLoggedIn()) {
				uni.navigateTo({ url: '/pages/login/index' })
				return
			}

			if (this.categories.length === 0) {
				this.loadCategories()
			}
		},
		methods: {
			resolveImageUrl,

			isSelected(id) {
				return this.selectedIds.includes(id)
			},

			toggleRecipe(recipe) {
				if (this.isSelected(recipe.id)) {
					this.selectedRecipes = this.selectedRecipes.filter((item) => item.id !== recipe.id)
				} else {
					if (this.selectedRecipes.length >= 30) {
						uni.showToast({ title: '一桌最多选择 30 道菜', icon: 'none' })
						return
					}
					this.selectedRecipes = [...this.selectedRecipes, recipe]
				}
			},

			removeSelected(id) {
				this.selectedRecipes = this.selectedRecipes.filter((item) => item.id !== id)
			},

			openPicker() {
				if (!this.selectedRecipes.length) return
				this.pickerVisible = true
			},

			closePicker() {
				this.pickerVisible = false
			},

			clearSelected() {
				this.selectedRecipes = []
			},

			async loadCategories() {
				this.loading = true

				try {
					this.categories = (await this.$api.getCategories()) || []

					if (this.categories.length === 0) {
						this.activeId = null
						this.recipes = []
						return
					}

					const exists = this.categories.some((item) => item.id === this.activeId)
					if (!exists) {
						this.activeId = this.categories[0].id
					}

					await this.loadRecipes(true)
				} catch (error) {
					// 错误提示已在请求封装里统一处理
				} finally {
					this.loading = false
				}
			},

			async loadRecipes(silent = false) {
				if (!this.activeId) {
					this.recipes = []
					return
				}

				if (!silent) {
					this.loading = true
				}

				try {
					this.recipes = (await this.$api.getRecipes({ categoryId: this.activeId })) || []
				} catch (error) {
					this.recipes = []
				} finally {
					if (!silent) {
						this.loading = false
					}
				}
			},

			selectCategory(category) {
				if (this.activeId === category.id) return
				this.activeId = category.id
				this.recipes = []
				this.loadRecipes()
			},

			async handleCreate() {
				if (this.selectedRecipes.length === 0 || this.submitting) return

				this.submitting = true

				try {
					const menu = await this.$api.createMenu({
						title: this.title.trim() || undefined,
						items: this.selectedIds
					})
					uni.showToast({ title: '菜单已生成', icon: 'success' })
					setTimeout(() => {
						uni.redirectTo({
							url: `/pages/menus/detail?id=${menu.id}`
						})
					}, 500)
				} catch (error) {
					// 错误提示已在请求封装里统一处理
				} finally {
					this.submitting = false
				}
			}
		}
	}
</script>

<style scoped lang="scss">
	.page {
		display: flex;
		flex-direction: column;
		height: 100vh;
		overflow: hidden;
		background-color: #f5f7fa;
	}

	.hero {
		flex-shrink: 0;
		padding: 30rpx 32rpx;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
	}

	.hero-title {
		font-size: 40rpx;
		font-weight: 700;
		color: #ffffff;
		letter-spacing: 2rpx;
	}

	.title-input {
		height: 72rpx;
		padding: 0 24rpx;
		margin-top: 18rpx;
		font-size: 26rpx;
		color: #1f2d3d;
		background-color: rgba(255, 255, 255, 0.92);
		border-radius: 36rpx;
	}

	.title-placeholder {
		color: #b6bcc6;
	}

	.catalog {
		display: flex;
		flex: 1;
		overflow: hidden;
		padding-bottom: 130rpx;
		box-sizing: border-box;
	}

	.menu {
		flex-shrink: 0;
		width: 188rpx;
		height: 100%;
		padding-top: 14rpx;
		background-color: #eef1f5;
		box-sizing: border-box;
	}

	.menu-empty {
		padding: 40rpx 20rpx;
		font-size: 24rpx;
		color: #9aa0a8;
		text-align: center;
	}

	.menu-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 24rpx 18rpx;
		margin: 8rpx 12rpx;
		font-size: 26rpx;
		color: #606266;
		border-radius: 18rpx;
	}

	.menu-item.active {
		font-weight: 600;
		color: #E8820C;
		background-color: #ffffff;
		box-shadow: 0 8rpx 20rpx rgba(31, 45, 61, 0.06);
	}

	.menu-name {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.menu-count {
		flex-shrink: 0;
		min-width: 32rpx;
		height: 32rpx;
		margin-left: 6rpx;
		font-size: 20rpx;
		line-height: 32rpx;
		color: #9aa0a8;
		text-align: center;
		background-color: #e2e6eb;
		border-radius: 16rpx;
	}

	.menu-item.active .menu-count {
		color: #E8820C;
		background-color: #FFF4E5;
	}

	.content {
		flex: 1;
		height: 100%;
		padding: 24rpx;
		box-sizing: border-box;
	}

	.content-head {
		display: flex;
		align-items: baseline;
		margin-bottom: 20rpx;
	}

	.content-title {
		font-size: 32rpx;
		font-weight: 600;
		color: #1f2d3d;
	}

	.content-count {
		margin-left: 12rpx;
		font-size: 24rpx;
		color: #9aa0a8;
	}

	.skeleton-card {
		padding: 22rpx;
		margin-bottom: 18rpx;
		background-color: #ffffff;
		border-radius: 22rpx;
	}

	.recipe-card {
		display: flex;
		align-items: center;
		padding: 18rpx;
		margin-bottom: 18rpx;
		background-color: #ffffff;
		border: 2rpx solid transparent;
		border-radius: 22rpx;
		box-shadow: 0 8rpx 24rpx rgba(31, 45, 61, 0.05);
		box-sizing: border-box;
	}

	.recipe-card.selected {
		border-color: #FA9C2B;
		background-color: #FFFBF5;
	}

	.recipe-image {
		flex-shrink: 0;
		width: 140rpx;
		height: 140rpx;
		border-radius: 16rpx;
	}

	.recipe-image-empty {
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: #f1f4f8;
	}

	.recipe-info {
		flex: 1;
		min-width: 0;
		padding: 0 16rpx 0 20rpx;
	}

	.recipe-name {
		font-size: 28rpx;
		font-weight: 600;
		color: #1f2d3d;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.recipe-meta {
		margin-top: 10rpx;
		font-size: 21rpx;
		color: #9aa0a8;
	}

	.select-box {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		justify-content: center;
		width: 44rpx;
		height: 44rpx;
		border: 2rpx solid #FA9C2B;
		border-radius: 22rpx;
	}

	.select-box.checked {
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-color: #E8820C;
	}

	.empty-wrap {
		padding-top: 30rpx;
	}

	.bottom-bar {
		position: fixed;
		right: 0;
		bottom: 0;
		left: 0;
		z-index: 10;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 18rpx 28rpx;
		padding-bottom: calc(18rpx + env(safe-area-inset-bottom));
		background-color: #ffffff;
		box-shadow: 0 -8rpx 24rpx rgba(31, 45, 61, 0.08);
	}

	.selected-info {
		display: flex;
		align-items: center;
	}

	.selected-count {
		font-size: 28rpx;
		font-weight: 600;
		color: #1f2d3d;
	}

	.selected-more {
		display: flex;
		align-items: center;
		margin-left: 10rpx;
		font-size: 24rpx;
		color: #E8820C;
	}

	.selected-more text {
		margin-right: 2rpx;
	}

	.clear-btn {
		margin-left: 18rpx;
		font-size: 24rpx;
		color: #9aa0a8;
	}

	/* 已选菜品弹框 */
	.picker-mask {
		position: fixed;
		top: 0;
		right: 0;
		bottom: 0;
		left: 0;
		z-index: 999;
		display: flex;
		align-items: flex-end;
		background-color: rgba(0, 0, 0, 0.45);
	}

	.picker {
		display: flex;
		flex-direction: column;
		width: 100%;
		max-height: 72vh;
		padding-bottom: env(safe-area-inset-bottom);
		background-color: #ffffff;
		border-radius: 28rpx 28rpx 0 0;
		box-sizing: border-box;
	}

	.picker-head {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		padding: 30rpx 28rpx 18rpx;
	}

	.picker-title {
		font-size: 32rpx;
		font-weight: 600;
		color: #1f2d3d;
	}

	.picker-count {
		margin-left: 12rpx;
		font-size: 24rpx;
		color: #E8820C;
	}

	.picker-close {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 56rpx;
		height: 56rpx;
		margin-left: auto;
	}

	.picker-list {
		flex: 1;
		max-height: 46vh;
		padding: 0 28rpx;
		box-sizing: border-box;
	}

	.picker-empty {
		padding: 60rpx 0;
		font-size: 26rpx;
		color: #b6bcc6;
		text-align: center;
	}

	.picker-item {
		display: flex;
		align-items: center;
		padding: 18rpx 0;
		border-bottom: 1rpx solid #f2f4f7;
	}

	.picker-item:last-child {
		border-bottom: none;
	}

	.picker-image {
		flex-shrink: 0;
		width: 88rpx;
		height: 88rpx;
	}

	.picker-info {
		flex: 1;
		min-width: 0;
		padding: 0 20rpx;
	}

	.picker-name {
		font-size: 29rpx;
		font-weight: 500;
		color: #1f2d3d;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.picker-meta {
		margin-top: 8rpx;
		font-size: 23rpx;
		color: #9aa0a8;
	}

	.picker-remove {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		justify-content: center;
		width: 64rpx;
		height: 64rpx;
	}

	.picker-foot {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		padding: 20rpx 28rpx 24rpx;
	}

	.picker-clear {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 200rpx;
		height: 80rpx;
		font-size: 28rpx;
		color: #606266;
		background-color: #f2f4f7;
		border-radius: 40rpx;
	}

	.picker-done {
		display: flex;
		flex: 1;
		align-items: center;
		justify-content: center;
		height: 80rpx;
		margin-left: 20rpx;
		font-size: 28rpx;
		color: #ffffff;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 40rpx;
	}

	.submit-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 240rpx;
		height: 80rpx;
		font-size: 28rpx;
		color: #ffffff;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 40rpx;
	}

	.submit-btn.disabled {
		opacity: 0.5;
	}
</style>
