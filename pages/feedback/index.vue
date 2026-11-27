<template>
	<view class="page">
		<view class="form-card">
			<view class="form-label">反馈内容</view>
			<textarea
				v-model="content"
				class="feedback-input"
				placeholder="请描述你遇到的问题或建议，我们会认真查看"
				placeholder-class="input-placeholder"
				maxlength="2000"
				auto-height
			></textarea>
			<view class="word-count">{{ content.length }}/2000</view>

			<view class="form-label image-label">上传图片（最多 3 张）</view>
			<view class="image-list">
				<view v-for="(item, index) in images" :key="item.localPath" class="image-item">
					<image class="image-preview" :src="item.localPath" mode="aspectFill" />
					<view v-if="item.uploading" class="image-mask">上传中</view>
					<view class="remove-image" @click="removeImage(index)">
						<u-icon name="close" size="13" color="#ffffff"></u-icon>
					</view>
				</view>

				<view
					v-if="images.length < maxImages"
					class="image-add"
					@click="chooseImage"
				>
					<u-icon name="plus" size="26" color="#c4cad3"></u-icon>
					<text class="image-add-text">添加图片</text>
				</view>
			</view>

			<view class="submit-btn" :class="{ disabled: !canSubmit }" @click="submit">
				{{ submitting ? '提交中...' : '提交反馈' }}
			</view>
		</view>
	</view>
</template>

<script>
	import { isLoggedIn } from '@/common/auth.js'

	export default {
		data() {
			return {
				content: '',
				images: [],
				maxImages: 3,
				uploading: false,
				submitting: false
			}
		},
		computed: {
			canSubmit() {
				return Boolean(this.content.trim()) && !this.uploading && !this.submitting
			}
		},
		onLoad() {
			if (!isLoggedIn()) {
				uni.showModal({
					title: '提示',
					content: '登录后才能提交意见反馈',
					confirmText: '去登录',
					cancelText: '返回',
					success: (res) => {
						if (res.confirm) {
							uni.navigateTo({ url: '/pages/login/index' })
						} else {
							uni.navigateBack()
						}
					}
				})
			}
		},
		methods: {
			chooseImage() {
				const remain = this.maxImages - this.images.length
				if (remain <= 0) return

				uni.chooseImage({
					count: remain,
					sizeType: ['compressed'],
					sourceType: ['album', 'camera'],
					success: async (res) => {
						const paths = res.tempFilePaths || []
						if (paths.length === 0) return

						this.uploading = true
						const tasks = paths.map((localPath) => this.uploadOne(localPath))
						await Promise.all(tasks)
						this.uploading = false
					},
					fail(err) {
						console.log(err)
					}
				})
			},

			async uploadOne(localPath) {
				const item = { localPath, path: '', uploading: true }
				this.images.push(item)

				try {
					const data = await this.$api.uploadFeedbackFile(localPath)
					item.path = data.path
				} catch (error) {
					this.images = this.images.filter((image) => image !== item)
				} finally {
					item.uploading = false
				}
			},

			removeImage(index) {
				this.images.splice(index, 1)
			},

			async submit() {
				const content = this.content.trim()

				if (!content) {
					uni.showToast({ title: '请输入反馈内容', icon: 'none' })
					return
				}

				if (this.uploading) {
					uni.showToast({ title: '图片还在上传中', icon: 'none' })
					return
				}

				if (this.submitting) return

				this.submitting = true

				try {
					await this.$api.submitFeedback({
						content,
						attachments: this.images.filter((item) => item.path).map((item) => item.path)
					})
					uni.showToast({ title: '反馈已提交', icon: 'success' })
					setTimeout(() => {
						uni.navigateBack()
					}, 600)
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
		min-height: 100vh;
		padding: 28rpx 24rpx;
		box-sizing: border-box;
		background-color: #f5f7fa;
	}

	.form-card {
		padding: 32rpx 28rpx;
		background-color: #ffffff;
		border-radius: 26rpx;
		box-shadow: 0 8rpx 24rpx rgba(31, 45, 61, 0.05);
	}

	.form-label {
		margin-bottom: 16rpx;
		font-size: 28rpx;
		font-weight: 600;
		color: #1f2d3d;
	}

	.feedback-input {
		width: 100%;
		min-height: 260rpx;
		padding: 22rpx;
		font-size: 28rpx;
		line-height: 1.6;
		color: #1f2d3d;
		background-color: #f7f8fa;
		border-radius: 18rpx;
		box-sizing: border-box;
	}

	.input-placeholder {
		color: #b6bcc6;
	}

	.word-count {
		margin-top: 10rpx;
		font-size: 22rpx;
		color: #b6bcc6;
		text-align: right;
	}

	.image-label {
		margin-top: 34rpx;
	}

	.image-list {
		display: flex;
		flex-wrap: wrap;
	}

	.image-item,
	.image-add {
		position: relative;
		width: 180rpx;
		height: 180rpx;
		margin: 0 16rpx 16rpx 0;
		border-radius: 18rpx;
	}

	.image-preview {
		width: 100%;
		height: 100%;
		border-radius: 18rpx;
	}

	.image-mask {
		position: absolute;
		top: 0;
		right: 0;
		bottom: 0;
		left: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 22rpx;
		color: #ffffff;
		background-color: rgba(0, 0, 0, 0.35);
		border-radius: 18rpx;
	}

	.remove-image {
		position: absolute;
		top: -10rpx;
		right: -10rpx;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 38rpx;
		height: 38rpx;
		background-color: rgba(0, 0, 0, 0.55);
		border-radius: 50%;
	}

	.image-add {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		background-color: #f7f8fa;
		border: 2rpx dashed #d7dde5;
		box-sizing: border-box;
	}

	.image-add-text {
		margin-top: 8rpx;
		font-size: 22rpx;
		color: #9aa0a8;
	}

	.submit-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 88rpx;
		margin-top: 30rpx;
		font-size: 30rpx;
		color: #ffffff;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 44rpx;
		box-shadow: 0 12rpx 26rpx rgba(250, 156, 43, 0.28);
	}

	.submit-btn.disabled {
		opacity: 0.5;
		box-shadow: none;
	}
</style>
