<template>
  <view class="container">
    <!-- 设备连接状态栏 -->
    <view class="status-bar">
      <view class="device-info">
        <text class="device-name">DragonPilot</text>
        <text class="device-ip">{{ deviceIP }}</text>
      </view>
      <view 
        class="connection-status" 
        :class="connectionStatusClass"
        @click="showConnectDialog = true"
      >
        <text class="status-text">{{ connectionStatusText }}</text>
      </view>
    </view>

    <!-- 视频播放区域 -->
    <view class="video-section">
      <VideoPlayer
        :deviceIP="deviceIP"
        :autoConnect="autoConnect"
        @connected="onVideoConnected"
        @error="onVideoError"
        @fullscreen-toggled="onFullscreenToggled"
        @snapshot-taken="onSnapshotTaken"
      />
    </view>

    <!-- 快捷控制按钮 -->
    <view class="quick-controls">
      <view class="control-row">

        <button 
          class="control-btn secondary-btn"
          :disabled="!isConnected"
          @click="openFilesDialog"
        >
          <text class="btn-icon">📁</text>
          <text class="btn-text">文件</text>
        </button>

        <button 
          class="control-btn secondary-btn"
          :disabled="!isConnected"
          @click="openSettingsDialog"
        >
          <text class="btn-icon">⚙️</text>
          <text class="btn-text">设置</text>
        </button>
      </view>
    </view>

    <!-- 车型选择弹窗 -->
    <view 
      v-if="showModelSelector" 
      class="model-popup-overlay" 
      @click="closeModelSelector"
      @touchmove.prevent
    >
      <view 
        class="model-selector-popup" 
        :style="{ transform: `translateY(${dragCurrentY}px)` }"
        @click.stop
        @touchstart="onDragStart"
        @touchmove="onDragMove"
        @touchend="onDragEnd"
      >
        <!-- 拖拽指示条 -->
        <view class="popup-handle"></view>
        
        <!-- 标题栏（可拖动区域） -->
        <view 
          class="popup-header"
          @touchstart.stop="onDragStart"
          @touchmove.stop="onDragMove"
          @touchend.stop="onDragEnd"
        >
          <text class="popup-title">选择车型</text>
          <view class="close-btn" @click="closeModelSelector">
            <text class="close-icon">✕</text>
          </view>
        </view>
        
        <!-- 搜索框 -->
        <view class="search-section">
          <view class="search-wrapper">
            <text class="search-icon">🔍</text>
            <input
              v-model="modelSearchText"
              class="search-input"
              type="text"
              placeholder="搜索车型..."
              @input="filterModelList"
            />
            <view v-if="modelSearchText" class="search-clear" @click="clearSearch">
              <text>✕</text>
            </view>
          </view>
        </view>
        
        <!-- 车型列表 -->
        <scroll-view scroll-y class="model-list-popup" :scroll-top="scrollTop">
          <!-- AUTO选项 -->
          <view 
            class="model-item-popup auto-option"
            :class="{ active: selectedModel === '' }"
            @click="selectModel('')"
          >
            <view class="model-item-content">
              <text class="model-name">[AUTO] 自动检测</text>
              <text class="model-desc">自动识别车辆型号</text>
            </view>
            <view v-if="selectedModel === ''" class="check-icon-wrapper">
              <text class="check-icon">✓</text>
            </view>
          </view>
          
          <!-- 按品牌分组 -->
          <template v-for="(models, brand) in filteredModelList" :key="brand">
            <view class="brand-section-popup">
              <view class="brand-title-popup">{{ brand }}</view>
              <view 
                v-for="model in models"
                :key="model"
                class="model-item-popup"
                :class="{ active: model === selectedModel }"
                @click="selectModel(model)"
              >
                <view class="model-item-content">
                  <text class="model-name">{{ model }}</text>
                </view>
                <view v-if="model === selectedModel" class="check-icon-wrapper">
                  <text class="check-icon">✓</text>
                </view>
              </view>
            </view>
          </template>
          
          <!-- 无搜索结果 -->
          <view v-if="hasNoModelResults" class="no-results-popup">
            <text class="no-results-icon">🔍</text>
            <text class="no-results-text">未找到匹配的车型</text>
            <text class="no-results-hint">请尝试其他关键词</text>
          </view>
        </scroll-view>
      </view>
    </view>

    <!-- 截图预览弹窗 -->
    <view 
      v-if="showSnapshot" 
      class="snapshot-overlay" 
      @click="showSnapshot = false"
    >
      <view class="snapshot-preview" @click.stop>
        <image 
          v-if="snapshotPath" 
          :src="snapshotPath" 
          mode="aspectFit"
          class="snapshot-image"
        />
        <view class="snapshot-actions">
          <button class="action-btn" @click="saveSnapshot">保存到相册</button>
          <button class="action-btn secondary" @click="showSnapshot = false">关闭</button>
        </view>
      </view>
    </view>

    <!-- 设备连接弹窗 -->
    <ConnectDialog
      :show="showConnectDialog"
      :currentIP="deviceIP"
      @close="showConnectDialog = false"
      @connected="onDeviceConnected"
    />

    <!-- 文件弹窗 -->
    <view 
      v-if="showFilesDialog" 
      class="dialog-overlay" 
      @click="closeFilesDialog"
      @touchmove.prevent
    >
      <view 
        class="dialog-content files-dialog"
        @click.stop
      >
        <view class="dialog-header">
          <text class="dialog-title">文件管理</text>
          <view class="close-btn" @click="closeFilesDialog">
            <text class="close-icon">✕</text>
          </view>
        </view>
        <view class="dialog-body">
          <FilesDialog :deviceIP="deviceIP" @play-video="handlePlayVideo" />
        </view>
      </view>
    </view>

    <!-- 设置弹窗 -->
    <view 
      v-if="showSettingsDialog" 
      class="dialog-overlay" 
      @click="closeSettingsDialog"
      @touchmove.prevent
    >
      <view 
        class="dialog-content settings-dialog"
        @click.stop
      >
        <view class="dialog-header">
          <text class="dialog-title">设置</text>
          <view class="close-btn" @click="closeSettingsDialog">
            <text class="close-icon">✕</text>
          </view>
        </view>
        <view class="dialog-body">
          <SettingsDialog :deviceIP="deviceIP" />
        </view>
      </view>
    </view>
  </view>
</template>

<script>
import VideoPlayer from '@/components/video-player/video-player.vue'
import ConnectDialog from '@/components/connect-dialog/connect-dialog.vue'
import FilesDialog from '@/components/files-dialog/files-dialog.vue'
import SettingsDialog from '@/components/settings-dialog/settings-dialog.vue'
import DeviceAPI from '@/api/device'
import SettingsAPI from '@/api/settings'

export default {
  name: 'Index',
  components: {
    VideoPlayer,
    ConnectDialog,
    FilesDialog,
    SettingsDialog
  },
  data() {
    return {
      deviceIP: '10.255.128.114',
      isConnected: false,
      autoConnect: true,
      showModelSelector: false,
      showSnapshot: false,
      showConnectDialog: false,
      showFilesDialog: false,
      showSettingsDialog: false,
      snapshotPath: '',
      hudModeEnabled: false,
      deviceAPI: null,
      settingsAPI: null,
      // 车型选择相关
      modelSearchText: '',
      selectedModel: '',
      modelList: {},
      filteredModelList: {},
      scrollTop: 0,
      // 拖动相关
      dragStartY: 0,
      dragCurrentY: 0,
      isDragging: false
    }
  },
  computed: {
    connectionStatusClass() {
      return {
        'status-connected': this.isConnected,
        'status-disconnected': !this.isConnected
      }
    },
    connectionStatusText() {
      return this.isConnected ? '已连接' : '未连接'
    },
    hasNoModelResults() {
      return this.modelSearchText && 
             Object.keys(this.filteredModelList).length === 0
    }
  },
  watch: {
    deviceIP: {
      handler(newIP) {
        this.initAPIs()
        this.saveDeviceIP(newIP)
      },
      immediate: true
    },
    showModelSelector(newVal) {
      this.preventBodyScroll(newVal)
    },
    showConnectDialog(newVal) {
      this.preventBodyScroll(newVal)
    },
    showSnapshot(newVal) {
      this.preventBodyScroll(newVal)
    },
    showFilesDialog(newVal) {
      this.preventBodyScroll(newVal)
    },
    showSettingsDialog(newVal) {
      this.preventBodyScroll(newVal)
    }
  },
  created() {
    this.loadSavedDeviceIP()
    this.initAPIs()
    // 预加载车型列表
    if (this.deviceAPI) {
      this.loadModels()
    }
  },
  methods: {
    // 初始化API实例
    initAPIs() {
      if (this.deviceIP) {
        this.deviceAPI = new DeviceAPI(this.deviceIP)
        this.settingsAPI = new SettingsAPI(this.deviceIP)
      }
    },

    // 加载保存的设备IP
    loadSavedDeviceIP() {
      try {
        const savedIP = uni.getStorageSync('dragonpilot_device_ip')
        if (savedIP) {
          this.deviceIP = savedIP
        }
      } catch (error) {
        console.error('加载设备IP失败:', error)
      }
    },

    // 保存设备IP
    saveDeviceIP(ip) {
      try {
        uni.setStorageSync('dragonpilot_device_ip', ip)
      } catch (error) {
        console.error('保存设备IP失败:', error)
      }
    },

    // 设备连接成功回调
    onDeviceConnected(ip) {
      this.deviceIP = ip
      this.saveDeviceIP(ip)
      this.initAPIs()
      this.isConnected = true
      
      // 预加载车型列表
      if (this.deviceAPI) {
        this.loadModels()
      }
    },

    // 视频连接成功
    onVideoConnected(data) {
      console.log('视频连接成功:', data)
      this.isConnected = true
    },

    // 视频连接错误
    onVideoError(error) {
      console.error('视频连接错误:', error)
      this.isConnected = false
      
      uni.showToast({
        title: '视频连接失败',
        icon: 'none'
      })
    },

    // 全屏切换
    onFullscreenToggled() {
      console.log('全屏模式切换')
    },

    // 截图完成
    onSnapshotTaken(data) {
      console.log('截图完成:', data)
      this.snapshotPath = data.path
      this.showSnapshot = true
    },

    // 保存截图
    saveSnapshot() {
      if (!this.snapshotPath) return

      // #ifdef MP-WEIXIN
      wx.saveImageToPhotosAlbum({
        filePath: this.snapshotPath,
        success: () => {
          uni.showToast({
            title: '保存成功',
            icon: 'success'
          })
          this.showSnapshot = false
        },
        fail: (error) => {
          console.error('保存图片失败:', error)
          uni.showToast({
            title: '保存失败',
            icon: 'none'
          })
        }
      })
      // #endif

      // #ifndef MP-WEIXIN
      uni.showToast({
        title: '仅支持小程序',
        icon: 'none'
      })
      // #endif
    },

    // 阻止/恢复背景滚动
    preventBodyScroll(prevent) {
      // #ifdef H5
      if (prevent) {
        document.body.style.overflow = 'hidden'
      } else {
        document.body.style.overflow = ''
      }
      // #endif
    },

    // 打开车型选择器
    openModelSelector() {
      console.log('打开车型选择器')
      // 确保车型列表已加载
      if (Object.keys(this.modelList).length === 0) {
        this.loadModels()
      } else {
        // 重置搜索
        this.modelSearchText = ''
        this.filterModelList()
      }
      
      this.showModelSelector = true
      // 阻止背景滚动
      this.preventBodyScroll(true)
      // 重置拖动状态
      this.dragStartY = 0
      this.dragCurrentY = 0
      this.isDragging = false
    },

    // 打开文件弹窗
    openFilesDialog() {
      this.showFilesDialog = true
    },

    // 关闭文件弹窗
    closeFilesDialog() {
      this.showFilesDialog = false
    },

    // 打开设置弹窗
    openSettingsDialog() {
      this.showSettingsDialog = true
    },

    // 关闭设置弹窗
    closeSettingsDialog() {
      this.showSettingsDialog = false
    },

    // 处理视频播放
    handlePlayVideo(file) {
      // 可以在这里处理视频播放逻辑
      console.log('播放视频:', file)
      this.closeFilesDialog()
    },

    // 加载车型列表
    async loadModels() {
      if (!this.deviceAPI) return
      
      try {
        const data = await this.deviceAPI.getModels()
        this.modelList = data.model_list || {}
        // 只有当API返回了selected_model时才更新，避免覆盖已选择的值
        if (data.selected_model !== undefined && data.selected_model !== null) {
          this.selectedModel = data.selected_model
        }
        this.filterModelList()
      } catch (error) {
        console.error('加载车型列表失败:', error)
        // 失败时不清空已选择的车型，只清空列表
        this.modelList = {}
        // 不重置selectedModel，保持当前选择
        this.filterModelList()
      }
    },

    // 过滤车型列表
    filterModelList() {
      if (!this.modelSearchText.trim()) {
        this.filteredModelList = { ...this.modelList }
        return
      }

      const searchTerm = this.modelSearchText.toLowerCase()
      const filtered = {}

      Object.keys(this.modelList).forEach(brand => {
        const brandMatch = brand.toLowerCase().includes(searchTerm)
        const matchedModels = this.modelList[brand].filter(model => 
          model.toLowerCase().includes(searchTerm) || brandMatch
        )

        if (matchedModels.length > 0) {
          filtered[brand] = matchedModels
        }
      })

      this.filteredModelList = filtered
      // 重置滚动位置
      this.scrollTop = 0
    },

    // 清除搜索
    clearSearch() {
      this.modelSearchText = ''
      this.filterModelList()
    },

    // 选择车型
    async selectModel(model) {
      if (!this.deviceAPI) return
      
      if (model === this.selectedModel) {
        this.closeModelSelector()
        return
      }

      uni.showLoading({
        title: '正在选择...'
      })

      try {
        await this.deviceAPI.selectModel(model)
        this.selectedModel = model
        this.closeModelSelector()
        
        uni.showToast({
          title: '车型已更新',
          icon: 'success'
        })
      } catch (error) {
        console.error('选择车型失败:', error)
        uni.showToast({
          title: '选择车型失败',
          icon: 'none'
        })
      } finally {
        uni.hideLoading()
      }
    },

    // 关闭车型选择器
    closeModelSelector() {
      this.showModelSelector = false
      this.modelSearchText = ''
      this.filterModelList()
      // 恢复背景滚动
      this.preventBodyScroll(false)
      // 重置拖动状态
      this.dragStartY = 0
      this.dragCurrentY = 0
      this.isDragging = false
    },

    // 拖动开始
    onDragStart(e) {
      if (!this.showModelSelector) return
      const touch = e.touches[0]
      this.dragStartY = touch.clientY
      this.isDragging = true
    },

    // 拖动中
    onDragMove(e) {
      if (!this.isDragging || !this.showModelSelector) return
      
      const touch = e.touches[0]
      const deltaY = touch.clientY - this.dragStartY
      
      // 只允许向下拖动
      if (deltaY > 0) {
        this.dragCurrentY = deltaY
        // 添加阻力效果
        if (deltaY > 100) {
          this.dragCurrentY = 100 + (deltaY - 100) * 0.3
        }
      }
    },

    // 拖动结束
    onDragEnd(e) {
      if (!this.isDragging) return
      
      this.isDragging = false
      
      // 如果拖动距离超过阈值，关闭弹窗
      if (this.dragCurrentY > 80) {
        this.closeModelSelector()
      } else {
        // 否则回弹
        this.dragCurrentY = 0
      }
    },

    // 切换HUD模式
    async toggleHudMode() {
      if (!this.settingsAPI) return

      try {
        const newValue = !this.hudModeEnabled
        
        await this.settingsAPI.saveSetting('HudModeEnabled', newValue)
        this.hudModeEnabled = newValue

        uni.showToast({
          title: newValue ? 'HUD模式已开启' : 'HUD模式已关闭',
          icon: 'success'
        })
      } catch (error) {
        console.error('切换HUD模式失败:', error)
        uni.showToast({
          title: '操作失败',
          icon: 'none'
        })
      }
    },

  }
}
</script>

<style lang="scss" scoped>
.container {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  background-color: #1a202c;
  height: 100vh;
  overflow: hidden;
}

.status-bar {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background-color: #2d3748;
  border-bottom: 1px solid #4a5568;
  
  .device-info {
    display: flex;
    flex-direction: column;
    
    .device-name {
      font-size: 16px;
      font-weight: 600;
      color: #ffffff;
      margin-bottom: 2px;
    }
    
    .device-ip {
      font-size: 12px;
      color: #a0aec0;
    }
  }
  
  .connection-status {
    padding: 4px 12px;
    border-radius: 12px;
    cursor: pointer;
    transition: all 0.2s;
    
    &:active {
      opacity: 0.8;
      transform: scale(0.95);
    }
    
    &.status-connected {
      background-color: rgba(72, 187, 120, 0.2);
      
      .status-text {
        color: #48bb78;
      }
    }
    
    &.status-disconnected {
      background-color: rgba(245, 101, 101, 0.2);
      
      .status-text {
        color: #f56565;
      }
    }
    
    .status-text {
      font-size: 12px;
      font-weight: 500;
    }
  }
}

.video-section {
  flex: 1;
  background-color: #000000;
  min-height: 0;
  height: 0;
  overflow: hidden;
}

.quick-controls {
  flex-shrink: 0;
  padding: 16px 20px;
  background-color: #2d3748;
  border-top: 1px solid #4a5568;
  padding-bottom: calc(16px + 50px + env(safe-area-inset-bottom)); // 为tabBar和安全区域留出空间
}

.control-row {
  display: flex;
  gap: 12px;
}

.control-btn {
  flex: 1;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 14px 16px;
  border-radius: 12px;
  border: none;
  font-size: 14px;
  transition: all 0.2s;
  min-height: 48px; // 确保触摸区域足够大
  
  &:disabled {
    opacity: 0.5;
    pointer-events: none;
  }
  
  .btn-icon {
    font-size: 20px;
    line-height: 1;
  }
  
  .btn-text {
    font-size: 14px;
    font-weight: 500;
    line-height: 1;
  }
  
  &.primary-btn {
    background-color: #4299e1;
    color: #ffffff;
    
    &:not(:disabled):active {
      background-color: #3182ce;
      transform: scale(0.98);
    }
  }
  
  &.secondary-btn {
    background-color: #4a5568;
    color: #e2e8f0;
    
    &:not(:disabled):active {
      background-color: #2d3748;
      transform: scale(0.98);
    }
  }
}

// 车型选择弹窗遮罩层
.model-popup-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  z-index: 9999;
  display: flex;
  align-items: flex-end;
  animation: fadeIn 0.25s ease-out;
  overflow: hidden;
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes slideUp {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}

.model-selector-popup {
  background-color: #1a202c;
  border-radius: 20px 20px 0 0;
  max-height: 85vh;
  width: 100%;
  display: flex;
  flex-direction: column;
  animation: slideUp 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.3);
  transition: transform 0.2s ease-out;
  touch-action: pan-y; // 允许垂直滚动
  
  // 拖拽指示条
  .popup-handle {
    width: 40px;
    height: 4px;
    background-color: #4a5568;
    border-radius: 2px;
    margin: 8px auto 4px;
  }
  
  .popup-header {
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 12px 20px;
    position: relative;
    border-bottom: 1px solid rgba(74, 85, 104, 0.3);
    touch-action: none; // 拖动区域阻止默认行为
    user-select: none; // 禁止选择文本
    
    .popup-title {
      font-size: 17px;
      font-weight: 600;
      color: #ffffff;
      letter-spacing: 0.3px;
    }
    
    .close-btn {
      position: absolute;
      right: 20px;
      width: 36px;
      height: 36px;
      border-radius: 18px;
      background-color: transparent;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background-color 0.2s;
      
      .close-icon {
        font-size: 20px;
        color: #a0aec0;
        line-height: 1;
        font-weight: 300;
      }
      
      &:active {
        background-color: rgba(74, 85, 104, 0.3);
      }
    }
  }
  
  .search-section {
    padding: 12px 16px;
    background-color: #1a202c;
    
    .search-wrapper {
      display: flex;
      align-items: center;
      background-color: #2d3748;
      border-radius: 12px;
      padding: 0 12px;
      border: 1px solid rgba(74, 85, 104, 0.5);
      
      .search-icon {
        font-size: 16px;
        margin-right: 8px;
        opacity: 0.6;
      }
      
      .search-input {
        flex: 1;
        padding: 12px 0;
        background-color: transparent;
        border: none;
        color: #ffffff;
        font-size: 15px;
        line-height: 1.5;
        
        &::placeholder {
          color: #718096;
        }
      }
      
      .search-clear {
        width: 24px;
        height: 24px;
        border-radius: 12px;
        background-color: #4a5568;
        display: flex;
        align-items: center;
        justify-content: center;
        margin-left: 8px;
        
        text {
          font-size: 12px;
          color: #ffffff;
        }
        
        &:active {
          background-color: #5a6578;
        }
      }
    }
  }
  
  .model-list-popup {
    flex: 1;
    max-height: calc(85vh - 140px);
    background-color: #1a202c;
  }
  
  .model-item-popup {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 14px 20px;
    min-height: 56px;
    border-bottom: 1px solid rgba(45, 55, 72, 0.5);
    transition: background-color 0.15s;
    position: relative;
    
    &:active {
      background-color: rgba(45, 55, 72, 0.6);
    }
    
    &.active {
      background-color: rgba(66, 153, 225, 0.15);
      
      .model-name {
        color: #4299e1;
        font-weight: 500;
      }
      
      .check-icon-wrapper {
        background-color: #4299e1;
      }
    }
    
    &.auto-option {
      background-color: rgba(72, 187, 120, 0.1);
      border-left: 3px solid #48bb78;
      
      .model-name {
        color: #48bb78;
        font-weight: 500;
      }
      
      &.active {
        background-color: rgba(72, 187, 120, 0.2);
        
        .check-icon-wrapper {
          background-color: #48bb78;
        }
      }
    }
    
    .model-item-content {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
      
      .model-name {
        font-size: 16px;
        color: #e2e8f0;
        line-height: 1.4;
      }
      
      .model-desc {
        font-size: 13px;
        color: #a0aec0;
        margin-top: 2px;
      }
    }
    
    .check-icon-wrapper {
      width: 24px;
      height: 24px;
      border-radius: 12px;
      background-color: #4299e1;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-left: 12px;
      flex-shrink: 0;
      
      .check-icon {
        font-size: 14px;
        color: #ffffff;
        font-weight: bold;
      }
    }
  }
  
  .brand-section-popup {
    .brand-title-popup {
      padding: 10px 20px;
      background-color: #2d3748;
      font-weight: 600;
      color: #4299e1;
      font-size: 13px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
  }
  
  .no-results-popup {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 60px 20px;
    text-align: center;
    
    .no-results-icon {
      font-size: 48px;
      margin-bottom: 16px;
      opacity: 0.5;
    }
    
    .no-results-text {
      font-size: 16px;
      color: #e2e8f0;
      font-weight: 500;
      margin-bottom: 8px;
    }
    
    .no-results-hint {
      font-size: 14px;
      color: #a0aec0;
    }
  }

  // 文件和设置弹窗样式
  .dialog-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: flex-end;
    justify-content: center;
    z-index: 1000;
    animation: fadeIn 0.3s;
  }

  .dialog-content {
    width: 100%;
    max-height: 90vh;
    background-color: #1a202c;
    border-radius: 16px 16px 0 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    animation: slideUp 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.3);
  }

  .dialog-header {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    border-bottom: 1px solid rgba(74, 85, 104, 0.3);
    background-color: #2d3748;

    .dialog-title {
      font-size: 18px;
      font-weight: 600;
      color: #ffffff;
    }

    .close-btn {
      width: 32px;
      height: 32px;
      border-radius: 16px;
      background-color: transparent;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background-color 0.2s;

      &:active {
        background-color: rgba(74, 85, 104, 0.3);
      }

      .close-icon {
        font-size: 20px;
        color: #a0aec0;
        line-height: 1;
        font-weight: 300;
      }
    }
  }

  .dialog-body {
    flex: 1;
    overflow: hidden;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  @keyframes fadeIn {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  @keyframes scaleIn {
    from {
      transform: scale(0.9);
      opacity: 0;
    }
    to {
      transform: scale(1);
      opacity: 1;
    }
  }
}

// 截图预览弹窗遮罩层
.snapshot-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.7);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: fadeIn 0.25s ease-out;
}

.snapshot-preview {
  background-color: #2d3748;
  border-radius: 12px;
  padding: 20px;
  margin: 20px;
  max-width: 320px;
  animation: scaleIn 0.25s ease-out;
}

@keyframes scaleIn {
  from {
    transform: scale(0.9);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

.snapshot-image {
  width: 100%;
  height: 240px;
  border-radius: 8px;
  margin-bottom: 16px;
}

.snapshot-actions {
  display: flex;
  gap: 12px;
  
  .action-btn {
    flex: 1;
    padding: 12px;
    border-radius: 8px;
    border: none;
    font-size: 14px;
    font-weight: 500;
    background-color: #4299e1;
    color: #ffffff;
    
    &.secondary {
      background-color: #4a5568;
      color: #e2e8f0;
    }
  }
}

</style>