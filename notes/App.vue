<script>
	export default {
		onLaunch: function() {
			console.log('App Launch')
		},
		onShow: function() {
			console.log('App Show')
		},
		onHide: function() {
			console.log('App Hide')
		}
	}
</script>

<style lang="scss">
	/* 每个页面公共样式 */
	@import "@/uni_modules/uview-ui/index.scss";

	page {
		background-color: #f5f7fa;
		color: #303133;
		font-size: 28rpx;
	}

	/* 去掉 button 默认边框，方便自定义按钮样式 */
	button::after {
		border: none;
	}

	.fs28 {
		font-size: 28rpx
	}

	.fs30 {
		font-size: 30rpx
	}

	.mt20 {
		margin-top: 20rpx;
	}

	.mt30 {
		margin-top: 30rpx;
	}

	.ml10 {
		margin-left: 10rpx;
	}

	.ml20 {
		margin-left: 20rpx;
	}

	.pt20 {
		padding-top: 20rpx;
	}

	.pb20 {
		padding-bottom: 20rpx;
	}

	.colorgrey {
		color: grey;
	}

	.flex_ac {
		display: flex;
		align-items: center;
	}

	.flex_jc_ac {
		display: flex;
		justify-content: center;
		align-items: center;
	}

	.flex_fdc {
		display: flex;
		flex-direction: column;
	}

	.flex1 {
		flex: 1;
	}

	.text-ellipsis {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.text-ellipsis-2 {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
	}

	.safe-bottom {
		padding-bottom: constant(safe-area-inset-bottom);
		padding-bottom: env(safe-area-inset-bottom);
	}
</style>
