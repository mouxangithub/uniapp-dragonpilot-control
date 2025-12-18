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
          class="control-btn primary-btn"
          :disabled="!isConnected"
          @click="toggleHudMode"
        >
          <text class="btn-icon">{{ hudModeEnabled ? '👁️' : '📱' }}</text>
          <text class="btn-text">{{ hudModeEnabled ? 'HUD模式' : '普通模式' }}</text>
        </button>

        <button 
          class="control-btn secondary-btn"
          :disabled="!isConnected"
          @click="showModelSelector = true"
        >
          <text class="btn-icon">🚗</text>
          <text class="btn-text">车型选择</text>
        </button>
      </view>

      <view class="control-row">
        <button 
          class="control-btn secondary-btn"
          :disabled="!isConnected"
          @click="navigateToSettings"
        >
          <text class="btn-icon">⚙️</text>
          <text class="btn-text">详细设置</text>
        </button>

        <button 
          class="control-btn secondary-btn"
          :disabled="!isConnected"
          @click="navigateToFiles"
        >
          <text class="btn-icon">📁</text>
          <text class="btn-text">文件管理</text>
        </button>
      </view>
    </view>

    <!-- 车型选择弹窗 -->
    <uni-popup ref="modelPopup" type="bottom" :show="showModelSelector">
      <view class="model-selector-popup">
        <view class="popup-header">
          <text class="popup-title">车型选择</text>
          <button class="close-btn" @click="showModelSelector = false">
            <text class="close-icon">×</text>
          </button>
        </view>
        <ModelSelector
          :deviceIP="deviceIP"
          @model-selected="onModelSelected"
        />
      </view>
    </uni-popup>

    <!-- 截图预览弹窗 -->
    <uni-popup ref="snapshotPopup" type="center" :show="showSnapshot">
      <view class="snapshot-preview">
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
    </uni-popup>

    <!-- 连接设置弹窗 -->
    <uni-popup ref="connectPopup" type="center" :show="showConnectDialog">
      <view class="connect-dialog">
        <view class="dialog-header">
          <text class="dialog-title">设备连接</text>
        </view>
        <view class="dialog-content">
          <view class="input-group">
            <text class="input-label">设备IP地址</text>
            <input 
              v-model="tempDeviceIP"
              class="ip-input"
              placeholder="请连接"
              type="text"
            />
          </view>
          <view class="connection-help">
            <text class="help-text">请确保手机与DragonPilot设备在同一局域网</text>
          </view>
        </view>
        <view class="dialog-actions">
          <button class="dialog-btn secondary" @click="showConnectDialog = false">取消</button>
          <button class="dialog-btn primary" @click="connectToDevice">连接</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script>
import VideoPlayer from '@/components/video-player/video-player.vue'
import ModelSelector from '@/components/model-selector/model-selector.vue'
import DeviceAPI from '@/api/device'
import SettingsAPI from '@/api/settings'

export default {
  name: 'Index',
  components: {
    VideoPlayer,
    ModelSelector
  },
  data() {
    return {
      deviceIP: '10.255.128.114',
      tempDeviceIP: '10.255.128.114',
      isConnected: false,
      autoConnect: true,
      showModelSelector: false,
      showSnapshot: false,
      showConnectDialog: false,
      snapshotPath: '',
      hudModeEnabled: false,
      deviceAPI: null,
      settingsAPI: null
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
    }
  },
  watch: {
    deviceIP: {
      handler(newIP) {
        this.initAPIs()
        this.saveDeviceIP(newIP)
      },
      immediate: true
    }
  },
  created() {
    this.loadSavedDeviceIP()
    this.initAPIs()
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
          this.tempDeviceIP = savedIP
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

    // 连接设备
    async connectToDevice() {
      if (!this.tempDeviceIP) {
        uni.showToast({
          title: '请输入设备IP',
          icon: 'none'
        })
        return
      }

      // 验证IP格式
      const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/
      if (!ipRegex.test(this.tempDeviceIP)) {
        uni.showToast({
          title: '请输入有效的IP地址',
          icon: 'none'
        })
        return
      }

      uni.showLoading({
        title: '连接中...'
      })

      try {
        // 创建临时API实例测试连接
        const tempAPI = new DeviceAPI(this.tempDeviceIP)
        const result = await tempAPI.testConnection()
        
        if (result.success) {
          this.deviceIP = this.tempDeviceIP
          this.saveDeviceIP(this.tempDeviceIP)
          this.initAPIs()
          this.showConnectDialog = false
          this.isConnected = true

          uni.showToast({
            title: '连接成功',
            icon: 'success'
          })
        } else {
          throw new Error(result.message)
        }
      } catch (error) {
        console.error('连接设备失败:', error)
        uni.showToast({
          title: '连接失败: ' + (error.message || '网络错误'),
          icon: 'none',
          duration: 2000
        })
      } finally {
        uni.hideLoading()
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

    // 车型选择完成
    onModelSelected(model) {
      console.log('选择车型:', model)
      this.showModelSelector = false
      
      uni.showToast({
        title: '车型已更新',
        icon: 'success'
      })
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

    // 导航到设置页面
    navigateToSettings() {
      uni.navigateTo({
        url: '/pages/settings/settings?deviceIP=' + encodeURIComponent(this.deviceIP)
      })
    },

    // 导航到文件管理页面
    navigateToFiles() {
      uni.navigateTo({
        url: '/pages/files/files?deviceIP=' + encodeURIComponent(this.deviceIP)
      })
    }
  }
}
</script>

<style lang="scss" scoped>
.container {
  flex: 1;
  display: flex;
  flex-direction: column;
  background-color: #1a202c;
}

.status-bar {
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
  min-height: 200px;
}

.quick-controls {
  padding: 20px;
  background-color: #2d3748;
  border-top: 1px solid #4a5568;
}

.control-row {
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
  
  &:last-child {
    margin-bottom: 0;
  }
}

.control-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 12px;
  border-radius: 12px;
  border: none;
  font-size: 12px;
  transition: all 0.2s;
  
  &:disabled {
    opacity: 0.5;
    pointer-events: none;
  }
  
  .btn-icon {
    font-size: 20px;
    margin-bottom: 4px;
  }
  
  .btn-text {
    font-size: 12px;
    font-weight: 500;
  }
  
  &.primary-btn {
    background-color: #4299e1;
    color: #ffffff;
    
    &:not(:disabled):active {
      background-color: #3182ce;
    }
  }
  
  &.secondary-btn {
    background-color: #4a5568;
    color: #e2e8f0;
    
    &:not(:disabled):active {
      background-color: #2d3748;
    }
  }
}

.model-selector-popup {
  background-color: #2d3748;
  border-radius: 16px 16px 0 0;
  max-height: 80vh;
}

.popup-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid #4a5568;
  
  .popup-title {
    font-size: 18px;
    font-weight: 600;
    color: #ffffff;
  }
  
  .close-btn {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: none;
    background-color: transparent;
    display: flex;
    align-items: center;
    justify-content: center;
    
    .close-icon {
      font-size: 20px;
      color: #a0aec0;
    }
  }
}

.snapshot-preview {
  background-color: #2d3748;
  border-radius: 12px;
  padding: 20px;
  margin: 20px;
  max-width: 320px;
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

.connect-dialog {
  background-color: #2d3748;
  border-radius: 12px;
  padding: 24px;
  margin: 40px 20px;
  max-width: 320px;
}

.dialog-header {
  text-align: center;
  margin-bottom: 24px;
  
  .dialog-title {
    font-size: 18px;
    font-weight: 600;
    color: #ffffff;
  }
}

.dialog-content {
  margin-bottom: 24px;
  
  .input-group {
    margin-bottom: 16px;
    
    .input-label {
      display: block;
      font-size: 14px;
      color: #a0aec0;
      margin-bottom: 8px;
    }
    
    .ip-input {
      width: 100%;
      padding: 12px;
      border: 1px solid #4a5568;
      border-radius: 8px;
      background-color: #1a202c;
      color: #ffffff;
      font-size: 16px;
      
      &::placeholder {
        color: #718096;
      }
    }
  }
  
  .connection-help {
    padding: 12px;
    background-color: rgba(66, 153, 225, 0.1);
    border-radius: 8px;
    
    .help-text {
      font-size: 12px;
      color: #4299e1;
      line-height: 1.4;
    }
  }
}

.dialog-actions {
  display: flex;
  gap: 12px;
  
  .dialog-btn {
    flex: 1;
    padding: 12px;
    border-radius: 8px;
    border: none;
    font-size: 16px;
    font-weight: 500;
    
    &.primary {
      background-color: #4299e1;
      color: #ffffff;
    }
    
    &.secondary {
      background-color: #4a5568;
      color: #e2e8f0;
    }
  }
}
</style>