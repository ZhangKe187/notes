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
	/*每个页面公共css */
	@import "@/uni_modules/uview-ui/index.scss";
	.fs28{
		font-size: 28rpx
	}
	.fs30{
		font-size: 30rpx
	}
	
	.mt20{
		margin-top: 20rpx;
	}
	.mt30{
		margin-top: 30rpx;
	}
	
	.ml10{
		margin-left: 10rpx;
	}
	.ml20{
		margin-left: 20rpx;
	}
	
	.pt20{
		padding-top: 20rpx;
	}
	.pb20{
		padding-bottom: 20rpx;
	}
	
	.colorgrey{
		color: grey;
	}
	
	.flex_ac{
		display: flex;
		align-items: center;
	}
	.flex_jc_ac{
		display: flex;
		justify-content: center;
		align-items: center;
	}
	
	.flex_fdc{
		display: flex;
		flex-direction: column;
	}
	
	.flex1{
		flex: 1;
	}
</style>
