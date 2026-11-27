<template>
	<view class="page">
		<!-- 顶部个人信息卡片 -->
		<view class="profile-card">
			<view class="avatar-wrap" @click="handleAvatarClick">
				<view class="avatar">
					<u--image
						:src="
							(user && user.avatar ? resolveImageUrl(user.avatar) : '') ||
							'/static/default-avatar.png'
						"
						width="120rpx"
						height="120rpx"
						shape="circle"
						:show-loading="false"
						error-icon="/static/default-avatar.png"
					/>
				</view>
			</view>

			<view class="profile-info" @click="handleProfileClick">
				<view class="nickname">{{ loggedIn ? (user.nickname || '微信用户') : '游客' }}</view>
				<view class="profile-sub">
					{{ loggedIn ? '点击编辑头像和昵称' : '登录后同步待办和收藏' }}
				</view>
			</view>

			<view v-if="!loggedIn" class="login-btn" @click="goLogin">登录</view>
			<view v-else class="edit-btn" @click="goProfile">
				<u-icon name="edit-pen" size="17" color="#ffffff"></u-icon>
			</view>
		</view>

		<!-- 功能菜单 -->
		<view class="menu-card">
			<view v-if="loggedIn" class="menu-item" @click="goFavorites">
				<view class="menu-left">
					<view class="menu-icon star-icon">
						<u-icon name="star-fill" size="20" color="#FA9C2B"></u-icon>
					</view>
					<text class="menu-text">我的收藏</text>
				</view>
				<u-icon name="arrow-right" size="14" color="#c4cad3"></u-icon>
			</view>

			<view v-if="loggedIn" class="menu-item" @click="goMenus">
				<view class="menu-left">
					<view class="menu-icon star-icon">
						<u-icon name="list" size="20" color="#FA9C2B"></u-icon>
					</view>
					<text class="menu-text">我的菜单</text>
				</view>
				<u-icon name="arrow-right" size="14" color="#c4cad3"></u-icon>
			</view>

			<!--<view v-if="loggedIn" class="menu-item" @click="goProfile">
				<view class="menu-left">
					<view class="menu-icon edit-icon">
						<u-icon name="edit-pen" size="20" color="#FA9C2B"></u-icon>
					</view>
					<text class="menu-text">编辑资料</text>
				</view>
				<u-icon name="arrow-right" size="14" color="#c4cad3"></u-icon>
			</view>-->

			<!-- 微信小程序：使用原生客服按钮 -->
			<!-- #ifdef MP-WEIXIN -->
			<button class="menu-item menu-button" open-type="contact">
				<view class="menu-left">
					<view class="menu-icon contact-icon">
						<u-icon name="chat" size="20" color="#E8820C"></u-icon>
					</view>
					<text class="menu-text">联系客服</text>
				</view>
				<u-icon name="arrow-right" size="14" color="#c4cad3"></u-icon>
			</button>
			<!-- #endif -->

			<!-- 其他平台：给出提示 -->
			<!-- #ifndef MP-WEIXIN -->
			<view class="menu-item" @click="showContactHint">
				<view class="menu-left">
					<view class="menu-icon contact-icon">
						<u-icon name="chat" size="20" color="#E8820C"></u-icon>
					</view>
					<text class="menu-text">联系客服</text>
				</view>
				<u-icon name="arrow-right" size="14" color="#c4cad3"></u-icon>
			</view>
			<!-- #endif -->

			<view v-if="loggedIn" class="menu-item" @click="goFeedback">
				<view class="menu-left">
					<view class="menu-icon star-icon">
						<u-icon name="edit-pen" size="20" color="#FA9C2B"></u-icon>
					</view>
					<text class="menu-text">意见反馈</text>
				</view>
				<u-icon name="arrow-right" size="14" color="#c4cad3"></u-icon>
			</view>

			<view class="menu-item" @click="goVersions">
				<view class="menu-left">
					<view class="menu-icon star-icon">
						<u-icon name="info-circle" size="20" color="#FA9C2B"></u-icon>
					</view>
					<text class="menu-text">版本更新</text>
				</view>
				<u-icon name="arrow-right" size="14" color="#c4cad3"></u-icon>
			</view>

			<view v-if="loggedIn" class="menu-item logout-item" @click="confirmLogout">
				<view class="menu-left">
					<view class="menu-icon logout-icon">
						<u-icon name="close-circle" size="20" color="#f56c6c"></u-icon>
					</view>
					<text class="menu-text logout-text">退出登录</text>
				</view>
			</view>
		</view>

		<view v-if="!loggedIn" class="login-tip">
			<view class="login-tip-title">登录后可以做什么？</view>
			<view class="login-tip-item">· 记录和同步你的待办事项</view>
			<view class="login-tip-item">· 收藏喜欢的菜谱，随时查看</view>
			<view class="login-tip-item">· 生成点菜菜单并分享给好友</view>
			<view class="login-tip-item">· 修改专属头像和昵称</view>
		</view>

		<view class="version">{{ appVersion ? `小张便签 v${appVersion}` : '小张便签' }}</view>
	</view>
</template>

<script>
	import { isLoggedIn, getUser, setUser, clearAuth } from '@/common/auth.js'
	import { resolveImageUrl } from '@/common/image.js'

	export default {
		data() {
			return {
				loggedIn: false,
				user: null,
				// 版本号来自接口 /api/client/versions/latest
				appVersion: ''
			}
		},
		onShow() {
			this.refreshLocalUser()
			this.loadVersion()

			if (this.loggedIn) {
				this.refreshRemoteUser()
			}
		},
		methods: {
			resolveImageUrl,

			async loadVersion() {
				try {
					const latest = await this.$api.getLatestVersion()
					this.appVersion = latest ? String(latest.version || '') : ''
				} catch (error) {
					this.appVersion = ''
				}
			},

			refreshLocalUser() {
				this.loggedIn = isLoggedIn()
				this.user = getUser()
			},

			async refreshRemoteUser() {
				try {
					const user = await this.$api.getMe()
					this.user = user
					setUser(user)
				} catch (error) {
					if (error.statusCode === 401) {
						this.loggedIn = false
						this.user = null
					}
				}
			},

			handleAvatarClick() {
				this.handleProfileClick()
			},

			handleProfileClick() {
				if (!this.loggedIn) {
					this.goLogin()
					return
				}

				this.goProfile()
			},

			goLogin() {
				uni.navigateTo({
					url: '/pages/login/index'
				})
			},

			goProfile() {
				uni.navigateTo({
					url: '/pages/mine/profile'
				})
			},

			goFavorites() {
				uni.navigateTo({
					url: '/pages/mine/favorites'
				})
			},

			goMenus() {
				uni.navigateTo({
					url: '/pages/menus/index'
				})
			},

			goFeedback() {
				uni.navigateTo({
					url: '/pages/feedback/index'
				})
			},

			goVersions() {
				uni.navigateTo({
					url: '/pages/mine/versions'
				})
			},

			showContactHint() {
				uni.showModal({
					title: '联系客服',
					content: '请使用微信小程序打开“小张便签”，点击“联系客服”即可与客服沟通。',
					showCancel: false,
					confirmText: '知道了'
				})
			},

			confirmLogout() {
				uni.showModal({
					title: '退出登录',
					content: '退出后将无法同步待办和收藏，确定退出吗？',
					confirmColor: '#f56c6c',
					success: (res) => {
						if (!res.confirm) return

						clearAuth()
						this.loggedIn = false
						this.user = null
						uni.showToast({ title: '已退出登录', icon: 'none' })
					}
				})
			}
		}
	}
</script>

<style scoped lang="scss">
	.page {
		min-height: 100vh;
		padding: 30rpx 24rpx 50rpx;
		box-sizing: border-box;
		background-color: #f5f7fa;
	}

	.profile-card {
		display: flex;
		align-items: center;
		padding: 40rpx 30rpx;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 30rpx;
		box-shadow: 0 16rpx 36rpx rgba(250, 156, 43, 0.28);
	}

	.avatar-wrap {
		flex-shrink: 0;
	}

	.avatar {
		width: 120rpx;
		height: 120rpx;
		border: 4rpx solid rgba(255, 255, 255, 0.7);
		border-radius: 50%;
	}

	.profile-info {
		flex: 1;
		min-width: 0;
		padding: 0 20rpx;
	}

	.nickname {
		font-size: 36rpx;
		font-weight: 600;
		color: #ffffff;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.profile-sub {
		margin-top: 10rpx;
		font-size: 23rpx;
		color: rgba(255, 255, 255, 0.78);
	}

	.login-btn {
		flex-shrink: 0;
		padding: 14rpx 32rpx;
		font-size: 26rpx;
		color: #ffffff;
		background-color: rgba(255, 255, 255, 0.2);
		border: 1rpx solid rgba(255, 255, 255, 0.55);
		border-radius: 30rpx;
	}

	.edit-btn {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		justify-content: center;
		width: 62rpx;
		height: 62rpx;
		background-color: rgba(255, 255, 255, 0.2);
		border-radius: 50%;
	}

	.menu-card {
		overflow: hidden;
		margin-top: 26rpx;
		background-color: #ffffff;
		border-radius: 26rpx;
		box-shadow: 0 8rpx 24rpx rgba(31, 45, 61, 0.05);
	}

	.menu-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 30rpx;
		border-bottom: 1rpx solid #f2f4f7;
	}

	.menu-item:last-child {
		border-bottom: none;
	}

	/* 原生客服按钮样式重置 */
	.menu-button {
		width: 100%;
		margin: 0;
		font-size: inherit;
		line-height: normal;
		color: inherit;
		text-align: left;
		background-color: transparent;
		border-radius: 0;
	}

	.menu-left {
		display: flex;
		align-items: center;
	}

	.menu-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 64rpx;
		height: 64rpx;
		margin-right: 20rpx;
		border-radius: 18rpx;
	}

	.star-icon {
		background-color: #FFF4E5;
	}

	.edit-icon {
		background-color: #FFF4E5;
	}

	.contact-icon {
		background-color: #FFF4E5;
	}

	.logout-icon {
		background-color: #fef0f0;
	}

	.menu-text {
		font-size: 30rpx;
		color: #1f2d3d;
	}

	.logout-text {
		color: #f56c6c;
	}

	.login-tip {
		padding: 30rpx;
		margin-top: 26rpx;
		background-color: #ffffff;
		border-radius: 26rpx;
	}

	.login-tip-title {
		margin-bottom: 16rpx;
		font-size: 28rpx;
		font-weight: 600;
		color: #1f2d3d;
	}

	.login-tip-item {
		margin-top: 8rpx;
		font-size: 25rpx;
		color: #8a8f99;
	}

	.version {
		margin-top: 50rpx;
		font-size: 22rpx;
		color: #b6bcc6;
		text-align: center;
	}
</style>
