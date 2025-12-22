<template>
  <view class="hud-container">
    <!-- 视频播放区域 -->
    <view class="video-wrapper" :class="{ 'hud-mode': hudModeEnabled }">
      <!-- 微信小程序使用live-player -->
      <!-- #ifdef MP-WEIXIN -->
      <live-player
        v-if="isConnected && streamURL"
        :id="playerId"
        :src="streamURL"
        mode="live"
        autoplay
        :muted="muted"
        :orientation="orientation"
        :object-fit="objectFit"
        :min-cache="minCache"
        :max-cache="maxCache"
        @statechange="onLivePlayerStateChange"
        @error="onLivePlayerError"
        @netstatus="onNetStatus"
        class="video-player"
      />
      <!-- #endif -->

      <!-- 安卓APP/其他平台使用video -->
      <!-- #ifndef MP-WEIXIN -->
      <video
        v-if="isConnected && streamURL"
        :id="playerId"
        :src="streamURL"
        autoplay
        :muted="muted"
        :controls="false"
        :show-fullscreen-btn="false"
        :object-fit="objectFit"
        @error="onVideoError"
        @statechange="onVideoStateChange"
        class="video-player"
      />
      <!-- #endif -->

      <!-- Canvas UI覆盖层 -->
      <canvas
        :id="canvasId"
        :canvas-id="canvasId"
        class="ui-canvas"
        :style="{ width: canvasWidth + 'px', height: canvasHeight + 'px' }"
        @touchstart="onCanvasTouch"
        @touchmove="onCanvasTouch"
        @touchend="onCanvasTouch"
      />

      <!-- 未连接状态 -->
      <view v-if="!isConnected" class="connect-placeholder">
        <view class="connect-info">
          <text class="connect-title">未连接到设备</text>
          <text class="connect-desc">请先连接到DragonPilot设备</text>
        </view>
        <button class="connect-btn" @click="handleConnect">连接设备</button>
      </view>
    </view>

    <!-- 控制栏（点击显示/隐藏） -->
    <view v-if="showControls" class="controls-bar">
      <view class="control-group">
        <button class="control-btn" @click="toggleHudMode">
          <text class="btn-icon">{{ hudModeEnabled ? '👁️' : '📱' }}</text>
          <text class="btn-text">{{ hudModeEnabled ? 'HUD' : '普通' }}</text>
        </button>
        <button class="control-btn" @click="toggleVideo">
          <text class="btn-icon">{{ showVideo ? '👁️' : '🚫' }}</text>
          <text class="btn-text">{{ showVideo ? '显示' : '隐藏' }}</text>
        </button>
        <button class="control-btn" @click="navigateBack">
          <text class="btn-icon">←</text>
          <text class="btn-text">返回</text>
        </button>
      </view>
    </view>

    <!-- 状态提示 -->
    <view v-if="statusMessage" class="status-message" :class="statusType">
      <text class="status-text">{{ statusMessage }}</text>
    </view>
    
    <!-- 自定义TabBar -->
    <CustomTabbar />
  </view>
</template>

<script>
import DeviceAPI from '@/api/device'
import SettingsAPI from '@/api/settings'

export default {
  name: 'Hud',
  components: {
    CustomTabbar: () => import('@/components/custom-tabbar/custom-tabbar.vue')
  },
  data() {
    return {
      deviceIP: '',
      playerId: 'hud-video-' + Date.now(),
      canvasId: 'hud-canvas-' + Date.now(),
      deviceAPI: null,
      settingsAPI: null,
      isConnected: false,
      streamURL: '',
      muted: true,
      orientation: 'vertical',
      objectFit: 'contain',
      minCache: 1,
      maxCache: 3,
      hudModeEnabled: false,
      showVideo: true,
      showControls: false,
      canvasWidth: 0,
      canvasHeight: 0,
      canvasContext: null,
      statusMessage: '',
      statusType: 'info',
      animationFrameId: null,
      lastTouchTime: 0
    }
  },
  onLoad(options) {
    if (options.deviceIP) {
      this.deviceIP = decodeURIComponent(options.deviceIP)
    } else {
      try {
        const savedIP = uni.getStorageSync('dragonpilot_device_ip')
        if (savedIP) {
          this.deviceIP = savedIP
        } else {
          uni.showToast({
            title: '请先连接设备',
            icon: 'none'
          })
          setTimeout(() => {
            uni.navigateBack()
          }, 1500)
          return
        }
      } catch (error) {
        console.error('加载设备IP失败:', error)
      }
    }

    this.initAPIs()
    this.loadLocalSettings()
    this.initCanvas()
    this.connect()
  },
  onUnload() {
    this.disconnect()
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId)
    }
  },
  onShow() {
    // 页面显示时恢复连接
    if (this.deviceIP && !this.isConnected) {
      this.connect()
    }
  },
  onHide() {
    // 页面隐藏时暂停渲染
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId)
    }
  },
  methods: {
    // 初始化API
    initAPIs() {
      if (this.deviceIP) {
        this.deviceAPI = new DeviceAPI(this.deviceIP)
        this.settingsAPI = new SettingsAPI(this.deviceIP)
      }
    },

    // 加载本地设置
    loadLocalSettings() {
      try {
        const localSettings = this.settingsAPI ? this.settingsAPI.getLocalSettings() : {}
        this.hudModeEnabled = localSettings.HudModeEnabled || false
        this.showVideo = localSettings.ShowVideoInHud !== false
      } catch (error) {
        console.error('加载本地设置失败:', error)
      }
    },

    // 初始化Canvas
    initCanvas() {
      this.$nextTick(() => {
        const systemInfo = uni.getSystemInfoSync()
        this.canvasWidth = systemInfo.windowWidth
        this.canvasHeight = systemInfo.windowHeight

        // #ifdef MP-WEIXIN
        this.canvasContext = uni.createCanvasContext(this.canvasId, this)
        // #endif

        // #ifdef APP-PLUS
        // APP平台使用原生canvas
        // #endif

        // #ifdef H5
        const canvas = document.getElementById(this.canvasId)
        if (canvas) {
          this.canvasContext = canvas.getContext('2d')
        }
        // #endif
      })
    },

    // 连接设备
    async connect() {
      if (!this.deviceAPI || this.isConnected) return

      this.showStatus('正在连接...', 'info')

      try {
        const connectionResult = await this.deviceAPI.testConnection()
        if (!connectionResult.success) {
          throw new Error(connectionResult.message)
        }

        // 获取视频流URL
        this.streamURL = this.deviceAPI.getVideoStreamURL()
        this.isConnected = true
        this.showStatus('连接成功', 'success')

        // 开始渲染
        this.startRendering()
      } catch (error) {
        console.error('连接失败:', error)
        this.isConnected = false
        this.showStatus('连接失败: ' + (error.message || '网络错误'), 'error')
      }
    },

    // 断开连接
    disconnect() {
      this.isConnected = false
      this.streamURL = ''
      
      if (this.animationFrameId) {
        cancelAnimationFrame(this.animationFrameId)
        this.animationFrameId = null
      }

      // #ifdef MP-WEIXIN
      if (this.playerId) {
        const livePlayerContext = uni.createLivePlayerContext(this.playerId, this)
        livePlayerContext.stop()
      }
      // #endif
    },

    // 开始渲染
    startRendering() {
      if (this.animationFrameId) return

      const render = () => {
        if (!this.isConnected) {
          this.animationFrameId = null
          return
        }

        this.renderUI()
        this.animationFrameId = requestAnimationFrame(render)
      }

      this.animationFrameId = requestAnimationFrame(render)
    },

    // 渲染UI覆盖层
    renderUI() {
      if (!this.canvasContext) return

      const ctx = this.canvasContext
      const width = this.canvasWidth
      const height = this.canvasHeight

      // 清空画布
      ctx.clearRect(0, 0, width, height)

      // HUD模式下翻转画布
      if (this.hudModeEnabled) {
        ctx.save()
        ctx.translate(0, height)
        ctx.scale(1, -1)
      }

      // 这里可以添加UI渲染逻辑
      // 例如：速度显示、状态指示器等
      // 由于UniApp的Canvas API限制，简化实现

      if (this.hudModeEnabled) {
        ctx.restore()
      }
    },

    // 切换HUD模式
    async toggleHudMode() {
      if (!this.settingsAPI) return

      try {
        const newValue = !this.hudModeEnabled
        this.settingsAPI.updateLocalSetting('HudModeEnabled', newValue)
        this.hudModeEnabled = newValue

        this.showStatus(newValue ? 'HUD模式已开启' : 'HUD模式已关闭', 'success')
      } catch (error) {
        console.error('切换HUD模式失败:', error)
      }
    },

    // 切换视频显示
    toggleVideo() {
      this.showVideo = !this.showVideo
      if (this.settingsAPI) {
        this.settingsAPI.updateLocalSetting('ShowVideoInHud', this.showVideo)
      }
    },

    // 显示状态消息
    showStatus(message, type = 'info') {
      this.statusMessage = message
      this.statusType = type

      setTimeout(() => {
        this.statusMessage = ''
      }, 3000)
    },

    // Canvas触摸事件
    onCanvasTouch(e) {
      const now = Date.now()
      // 双击显示/隐藏控制栏
      if (now - this.lastTouchTime < 300) {
        this.showControls = !this.showControls
        this.lastTouchTime = 0
      } else {
        this.lastTouchTime = now
      }
    },

    // 连接按钮点击
    handleConnect() {
      this.connect()
    },

    // 返回
    navigateBack() {
      uni.navigateBack()
    },

    // 微信小程序播放器状态变化
    onLivePlayerStateChange(e) {
      console.log('LivePlayer状态变化:', e.detail.code)
      
      switch (e.detail.code) {
        case 2001: // 连接成功
          this.showStatus('视频已连接', 'success')
          break
        case 2002: // 连接失败
          this.showStatus('视频连接失败', 'error')
          break
        case 2004: // 开始播放
          this.showStatus('开始播放', 'success')
          break
        default:
          break
      }
    },

    // 微信小程序播放器错误
    onLivePlayerError(e) {
      console.error('LivePlayer错误:', e.detail.errMsg)
      this.showStatus('播放器错误', 'error')
    },

    // 微信小程序网络状态
    onNetStatus(e) {
      console.log('网络状态:', e.detail.info)
    },

    // 安卓APP视频错误
    onVideoError(e) {
      console.error('视频播放错误:', e)
      this.showStatus('视频播放失败', 'error')
    },

    // 安卓APP视频状态变化
    onVideoStateChange(e) {
      console.log('视频状态变化:', e)
    }
  }
}
</script>

<style lang="scss" scoped>
.hud-container {
  position: relative;
  width: 100%;
  height: 100vh;
  background-color: #000000;
  overflow: hidden;
}

.video-wrapper {
  position: relative;
  width: 100%;
  height: 100%;
  
  &.hud-mode {
    transform: scaleY(-1);
  }
}

.video-player {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.ui-canvas {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: auto;
  z-index: 10;
}

.connect-placeholder {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: #1a202c;
  z-index: 20;
  
  .connect-info {
    text-align: center;
    margin-bottom: 32px;
    
    .connect-title {
      display: block;
      font-size: 18px;
      font-weight: 600;
      color: #ffffff;
      margin-bottom: 8px;
    }
    
    .connect-desc {
      display: block;
      font-size: 14px;
      color: #a0aec0;
    }
  }
  
  .connect-btn {
    background-color: #4299e1;
    color: #ffffff;
    border: none;
    border-radius: 8px;
    padding: 12px 24px;
    font-size: 16px;
    font-weight: 500;
  }
}

.controls-bar {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background-color: rgba(0, 0, 0, 0.8);
  padding: 16px;
  padding-bottom: calc(16px + env(safe-area-inset-bottom));
  z-index: 30;
  
  .control-group {
    display: flex;
    gap: 12px;
    justify-content: center;
  }
  
  .control-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 12px 20px;
    background-color: rgba(66, 153, 225, 0.2);
    border: 1px solid rgba(66, 153, 225, 0.5);
    border-radius: 8px;
    color: #ffffff;
    
    .btn-icon {
      font-size: 20px;
    }
    
    .btn-text {
      font-size: 12px;
    }
  }
}

.status-message {
  position: absolute;
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  padding: 12px 24px;
  border-radius: 8px;
  z-index: 40;
  
  &.info {
    background-color: rgba(66, 153, 225, 0.9);
  }
  
  &.success {
    background-color: rgba(72, 187, 120, 0.9);
  }
  
  &.error {
    background-color: rgba(245, 101, 101, 0.9);
  }
  
  .status-text {
    font-size: 14px;
    color: #ffffff;
    font-weight: 500;
  }
}
</style>

