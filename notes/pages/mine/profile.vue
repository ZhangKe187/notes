<template>
	<view class="page">
		<view class="avatar-section">
			<!-- 微信小程序：使用微信头像选择能力 -->
			<!-- #ifdef MP-WEIXIN -->
			<button
				class="avatar-button"
				open-type="chooseAvatar"
				@chooseavatar="handleChooseAvatar"
			>
				<view class="avatar">
					<u--image
						:src="avatarSrc || '/static/default-avatar.png'"
						width="170rpx"
						height="170rpx"
						shape="circle"
						:show-loading="false"
						error-icon="/static/default-avatar.png"
					/>
				</view>
				<view class="avatar-tip">点击更换头像</view>
			</button>
			<!-- #endif -->

			<!-- H5 / App：使用相册或相机选择图片 -->
			<!-- #ifndef MP-WEIXIN -->
			<view class="avatar-button" @click="chooseImage">
				<view class="avatar">
					<u--image
						:src="avatarSrc || '/static/default-avatar.png'"
						width="170rpx"
						height="170rpx"
						shape="circle"
						:show-loading="false"
						error-icon="/static/default-avatar.png"
					/>
				</view>
				<view class="avatar-tip">点击更换头像</view>
			</view>
			<!-- #endif -->
		</view>

		<view class="form-card">
			<view class="form-label-row">
				<view class="form-label">昵称</view>

				<!-- 微信小程序：官方昵称填写能力，可在键盘上方直接选择微信昵称 -->
				<!-- #ifdef MP-WEIXIN -->
				<view class="wechat-nickname-btn" @click="useWechatNickname">
					<u-icon name="weixin-fill" size="14" color="#E8820C"></u-icon>
					<text class="wechat-nickname-text">使用微信昵称</text>
				</view>
				<!-- #endif -->
			</view>

			<!-- 微信小程序：type="nickname" 会调起微信昵称填写 -->
			<!-- #ifdef MP-WEIXIN -->
			<input
				v-model="nickname"
				class="nickname-input"
				type="nickname"
				maxlength="30"
				confirm-type="done"
				placeholder="点击输入框选择微信昵称"
				placeholder-class="input-placeholder"
				:focus="nicknameFocus"
				@blur="handleNicknameBlur"
			/>
			<!-- #endif -->

			<!-- H5 / App：普通文本输入 -->
			<!-- #ifndef MP-WEIXIN -->
			<input
				v-model="nickname"
				class="nickname-input"
				type="text"
				maxlength="30"
				placeholder="请输入昵称"
				placeholder-class="input-placeholder"
			/>
			<!-- #endif -->

			<view class="form-tip">
				<!-- #ifdef MP-WEIXIN -->
				点击输入框或“使用微信昵称”，在键盘上方选择微信昵称
				<!-- #endif -->
				<!-- #ifndef MP-WEIXIN -->
				昵称最多 30 个字符
				<!-- #endif -->
			</view>

			<view class="save-btn" :class="{ disabled: saving }" @click="saveProfile">
				{{ saving ? '保存中...' : '保存资料' }}
			</view>
		</view>
	</view>
</template>

<script>
	import { isLoggedIn, getUser, setUser } from '@/common/auth.js'
	import { resolveImageUrl } from '@/common/image.js'

	export default {
		data() {
			return {
				user: null,
				nickname: '',
				avatarSrc: '/static/default-avatar.png',
				saving: false,
				uploading: false,
				nicknameFocus: false
			}
		},
		onLoad() {
			if (!isLoggedIn()) {
				uni.navigateTo({
					url: '/pages/login/index'
				})
				return
			}

			this.loadUser()
		},
		methods: {
			async loadUser() {
				let user = getUser()

				// 本地没有用户信息时，从后端重新获取
				if (!user) {
					try {
						user = await this.$api.getMe()
						setUser(user)
					} catch (error) {
						return
					}
				}

				this.user = user
				this.nickname = user.nickname || ''
				this.avatarSrc = user.avatar
					? resolveImageUrl(user.avatar)
					: '/static/default-avatar.png'
			},

			// 微信选择头像
			handleChooseAvatar(event) {
				const avatarUrl = event.detail && event.detail.avatarUrl
				if (avatarUrl) {
					this.uploadAvatarFile(avatarUrl)
				}
			},

			// 微信小程序：聚焦昵称输入框，调起微信昵称填写
			useWechatNickname() {
				this.nicknameFocus = false

				this.$nextTick(() => {
					this.nicknameFocus = true
					uni.showToast({
						title: '请在键盘上方选择微信昵称',
						icon: 'none'
					})
				})
			},

			// 输入框失焦后重置 focus，方便用户再次点击“使用微信昵称”
			handleNicknameBlur() {
				this.nicknameFocus = false
			},

			// H5 / App 选择图片
			chooseImage() {
				uni.chooseImage({
					count: 1,
					sizeType: ['compressed'],
					sourceType: ['album', 'camera'],
					success: (res) => {
						const filePath = res.tempFilePaths && res.tempFilePaths[0]
						if (filePath) {
							this.uploadAvatarFile(filePath)
						}
					}
				})
			},

			async uploadAvatarFile(filePath) {
				if (this.uploading) return

				this.uploading = true
				const oldAvatar = this.avatarSrc

				// 先本地预览，上传失败再恢复原头像
				this.avatarSrc = filePath
				uni.showLoading({ title: '上传中', mask: true })

				try {
					const data = await this.$api.uploadAvatar(filePath)
					const user = data.user
					this.user = user
					setUser(user)
					this.avatarSrc = resolveImageUrl(user.avatar)
					uni.hideLoading()
					uni.showToast({ title: '头像已更新', icon: 'success' })
				} catch (error) {
					uni.hideLoading()
					this.avatarSrc = oldAvatar
				} finally {
					this.uploading = false
				}
			},

			async saveProfile() {
				if (this.saving) return

				const nickname = this.nickname.trim()

				if (!nickname) {
					uni.showToast({ title: '昵称不能为空', icon: 'none' })
					return
				}

				this.saving = true

				try {
					const user = await this.$api.updateProfile({ nickname })
					this.user = user
					setUser(user)
					uni.showToast({ title: '资料已保存', icon: 'success' })

					setTimeout(() => {
						uni.navigateBack()
					}, 500)
				} catch (error) {
					// 错误提示已在请求封装里统一处理
				} finally {
					this.saving = false
				}
			}
		}
	}
</script>

<style scoped lang="scss">
	.page {
		min-height: 100vh;
		padding: 40rpx 30rpx;
		box-sizing: border-box;
		background-color: #f5f7fa;
	}

	.avatar-section {
		display: flex;
		justify-content: center;
	}

	.avatar-button {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0;
		margin: 0;
		line-height: normal;
		background-color: transparent;
		border: none;
	}

	.avatar {
		width: 170rpx;
		height: 170rpx;
		border: 6rpx solid #ffffff;
		border-radius: 50%;
		box-shadow: 0 14rpx 30rpx rgba(31, 45, 61, 0.12);
	}

	.avatar-tip {
		margin-top: 18rpx;
		font-size: 24rpx;
		color: #E8820C;
	}

	.form-card {
		padding: 34rpx 30rpx;
		margin-top: 40rpx;
		background-color: #ffffff;
		border-radius: 26rpx;
		box-shadow: 0 8rpx 24rpx rgba(31, 45, 61, 0.05);
	}

	.form-label-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.form-label {
		font-size: 26rpx;
		font-weight: 500;
		color: #606266;
	}

	.wechat-nickname-btn {
		display: flex;
		align-items: center;
		padding: 8rpx 16rpx;
		background-color: #FFF4E5;
		border-radius: 20rpx;
	}

	.wechat-nickname-text {
		margin-left: 8rpx;
		font-size: 23rpx;
		color: #E8820C;
	}

	.nickname-input {
		height: 88rpx;
		padding: 0 24rpx;
		margin-top: 14rpx;
		font-size: 30rpx;
		color: #1f2d3d;
		background-color: #f7f8fa;
		border-radius: 16rpx;
	}

	.input-placeholder {
		color: #b6bcc6;
	}

	.form-tip {
		margin-top: 12rpx;
		font-size: 22rpx;
		color: #9aa0a8;
	}

	.save-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 88rpx;
		margin-top: 36rpx;
		font-size: 30rpx;
		color: #ffffff;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 44rpx;
		box-shadow: 0 12rpx 26rpx rgba(250, 156, 43, 0.28);
	}

	.save-btn.disabled {
		opacity: 0.6;
	}
</style>
