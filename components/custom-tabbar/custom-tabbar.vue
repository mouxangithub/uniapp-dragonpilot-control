<template>
  <view class="custom-tabbar" :style="{ paddingBottom: safeAreaBottom + 'px' }">
      <view 
      v-for="(item, index) in tabList" 
      :key="index"
      class="tab-item"
      :class="{ active: currentPagePath === item.pagePath }"
      @click="switchTab(item)"
    >
      <view class="tab-icon">
        <image 
          v-if="currentPagePath === item.pagePath && item.selectedIconPath"
          :src="item.selectedIconPath" 
          class="icon-img"
          mode="aspectFit"
        />
        <image 
          v-else-if="item.iconPath"
          :src="item.iconPath" 
          class="icon-img"
          mode="aspectFit"
        />
        <text v-else class="icon-text">{{ item.iconText || '📄' }}</text>
      </view>
      <text class="tab-text" :style="{ color: currentPagePath === item.pagePath ? selectedColor : color }">
        {{ item.text }}
      </text>
    </view>
  </view>
</template>

<script>
export default {
  name: 'CustomTabbar',
  data() {
    return {
      // TabBar配置
      tabList: [
        {
          pagePath: 'pages/files/files',
          text: '文件',
          iconText: '📁',
          selectedIconText: '📁'
        },
        {
          pagePath: 'pages/hud/hud',
          text: 'HUD',
          iconText: '👁️',
          selectedIconText: '👁️'
        },
        {
          pagePath: 'pages/settings/settings',
          text: '设置',
          iconText: '⚙️',
          selectedIconText: '⚙️'
        }
      ],
      color: '#a0aec0',
      selectedColor: '#4299e1',
      safeAreaBottom: 0,
      currentPagePath: ''
    }
  },
  mounted() {
    // 获取当前页面路径
    this.updateCurrentPath()
    // 获取安全区域底部高度
    // #ifdef MP-WEIXIN
    const systemInfo = uni.getSystemInfoSync()
    this.safeAreaBottom = systemInfo.safeAreaInsets?.bottom || 0
    // #endif
    
    // #ifdef APP-PLUS
    const systemInfo = plus.navigator.getSystemInfo()
    this.safeAreaBottom = systemInfo.safeAreaInsets?.bottom || 0
    // #endif
    
    // #ifdef H5
    // H5平台通常不需要安全区域适配
    this.safeAreaBottom = 0
    // #endif
  },
  methods: {
    // 更新当前页面路径
    updateCurrentPath() {
      const pages = getCurrentPages()
      if (pages.length > 0) {
        const currentPage = pages[pages.length - 1]
        this.currentPagePath = currentPage.route || ''
      }
    },
    switchTab(item) {
      // 更新当前页面路径
      this.updateCurrentPath()
      
      // 如果已经在当前页面，不执行跳转
      if (this.currentPagePath === item.pagePath) {
        return
      }
      
      // 获取当前页面的参数（如deviceIP）
      const pages = getCurrentPages()
      const currentPage = pages[pages.length - 1]
      const currentOptions = currentPage.options || {}
      
      // 构建跳转URL
      let url = '/' + item.pagePath
      
      // 如果有deviceIP参数，传递过去
      if (currentOptions.deviceIP) {
        url += '?deviceIP=' + encodeURIComponent(currentOptions.deviceIP)
      }
      
      // 使用reLaunch进行页面切换（避免页面栈过深）
      uni.reLaunch({
        url: url
      })
    }
  }
}
</script>

<style lang="scss" scoped>
.custom-tabbar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: space-around;
  background-color: #2d3748;
  border-top: 1px solid rgba(0, 0, 0, 0.3);
  box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.2);
  z-index: 999;
  padding-top: 8px;
  padding-bottom: 8px;
}

.tab-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 4px 0;
  transition: opacity 0.2s;
  
  &:active {
    opacity: 0.6;
  }
}

.tab-icon {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 4px;
  
  .icon-img {
    width: 24px;
    height: 24px;
  }
  
  .icon-text {
    font-size: 24px;
    line-height: 1;
  }
}

.tab-text {
  font-size: 12px;
  line-height: 1;
  transition: color 0.2s;
}

.tab-item.active {
  .tab-text {
    font-weight: 500;
  }
}
</style>

