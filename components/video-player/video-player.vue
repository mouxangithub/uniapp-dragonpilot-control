<template>
  <view class="video-container">
    <!-- 微信小程序视频播放器 -->
    <!-- #ifdef MP-WEIXIN -->
    <live-player
      v-if="isConnected && streamURL"
      :id="playerId"
      :src="streamURL"
      mode="live"
      autoplay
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

    <!-- 安卓APP/其他平台视频播放器 -->
    <!-- #ifndef MP-WEIXIN -->
    <video
      v-if="isConnected && streamURL"
      :id="playerId"
      :src="streamURL"
      autoplay
      :controls="showControls"
      :muted="muted"
      :show-fullscreen-btn="showFullscreenBtn"
      :show-play-btn="showPlayBtn"
      :show-center-play-btn="showCenterPlayBtn"
      :object-fit="objectFit"
      @error="onVideoError"
      @statechange="onVideoStateChange"
      @loadedmetadata="onLoadedMetadata"
      class="video-player"
    />
    <!-- #endif -->

    <!-- 未连接状态 -->
    <view v-if="!isConnected" class="connect-placeholder">
      <view class="connect-info">
        <text class="connect-title">未连接到设备</text>
        <text class="connect-desc">请先连接到DragonPilot设备</text>
      </view>
      <button class="connect-btn" @click="handleConnect">连接设备</button>
    </view>

    <!-- 加载状态 -->
    <view v-if="loading" class="loading-overlay">
      <uni-load-more status="loading" :content-text="loadingText" />
    </view>

    <!-- 错误状态 -->
    <view v-if="error" class="error-overlay">
      <view class="error-info">
        <text class="error-title">连接失败</text>
        <text class="error-desc">{{ errorMessage }}</text>
      </view>
      <button class="retry-btn" @click="handleRetry">重新连接</button>
    </view>

    <!-- 控制按钮层 -->
    <view v-if="isConnected && !error" class="control-overlay">
      <view class="control-buttons">
        <button 
          class="control-btn fullscreen-btn"
          @click="toggleFullscreen"
        >
          <text class="icon">⛶</text>
        </button>
        <button 
          class="control-btn snapshot-btn"
          @click="takeSnapshot"
        >
          <text class="icon">📷</text>
        </button>
        <button 
          class="control-btn mute-btn"
          :class="{ muted }"
          @click="toggleMute"
        >
          <text class="icon">{{ muted ? '🔇' : '🔊' }}</text>
        </button>
      </view>
    </view>
  </view>
</template>

<script>
import DeviceAPI from '@/api/device'

export default {
  name: 'VideoPlayer',
  props: {
    deviceIP: {
      type: String,
      default: '192.168.1.100'
    },
    autoConnect: {
      type: Boolean,
      default: true
    },
    showControls: {
      type: Boolean,
      default: false
    },
    objectFit: {
      type: String,
      default: 'contain'
    },
    orientation: {
      type: String,
      default: 'vertical'
    }
  },
  data() {
    return {
      playerID: 'dragonpilot-video-' + Date.now(),
      deviceAPI: null,
      isConnected: false,
      loading: false,
      error: false,
      errorMessage: '',
      streamURL: '',
      muted: true,
      showFullscreenBtn: true,
      showPlayBtn: true,
      showCenterPlayBtn: false,
      minCache: 1,
      maxCache: 3,
      loadingText: {
        contentdown: '上拉加载更多',
        contentrefresh: '加载中',
        contentnomore: '没有更多数据了'
      }
    }
  },
  watch: {
    deviceIP: {
      handler(newIP) {
        if (newIP) {
          this.initDeviceAPI()
          if (this.autoConnect) {
            this.connect()
          }
        }
      },
      immediate: true
    }
  },
  created() {
    this.initDeviceAPI()
    if (this.autoConnect && this.deviceIP) {
      this.connect()
    }
  },
  beforeDestroy() {
    this.disconnect()
  },
  methods: {
    // 初始化设备API
    initDeviceAPI() {
      if (this.deviceIP) {
        this.deviceAPI = new DeviceAPI(this.deviceIP)
      }
    },

    // 连接设备
    async connect() {
      if (!this.deviceAPI || this.loading) return

      this.loading = true
      this.error = false
      this.errorMessage = ''

      try {
        // 测试连接
        const connectionResult = await this.deviceAPI.testConnection()
        if (!connectionResult.success) {
          throw new Error(connectionResult.message)
        }

        // 获取视频流URL
        this.streamURL = this.deviceAPI.getVideoStreamURL()
        this.isConnected = true

        this.$emit('connected', {
          deviceIP: this.deviceIP,
          streamURL: this.streamURL
        })

      } catch (error) {
        console.error('视频连接失败:', error)
        this.error = true
        this.errorMessage = error.message || '连接失败'
        this.isConnected = false

        this.$emit('error', {
          error: error,
          message: this.errorMessage
        })
      } finally {
        this.loading = false
      }
    },

    // 断开连接
    disconnect() {
      this.isConnected = false
      this.streamURL = ''
      this.error = false
      this.errorMessage = ''

      // #ifdef MP-WEIXIN
      if (this.playerID) {
        const livePlayerContext = uni.createLivePlayerContext(this.playerID, this)
        livePlayerContext.stop()
      }
      // #endif

      this.$emit('disconnected')
    },

    // 重新连接
    handleRetry() {
      this.connect()
    },

    // 连接按钮点击
    handleConnect() {
      this.$emit('connect-requested')
      this.connect()
    },

    // 全屏切换
    toggleFullscreen() {
      // #ifdef MP-WEIXIN
      const livePlayerContext = uni.createLivePlayerContext(this.playerID, this)
      livePlayerContext.requestFullScreen({
        direction: 0
      })
      // #endif

      // #ifndef MP-WEIXIN
      // 安卓APP使用原生全屏
      if (this.deviceAPI) {
        plus.video.createVideoPlayer(this.playerID, {
          src: this.streamURL,
          fullscreen: true
        })
      }
      // #endif

      this.$emit('fullscreen-toggled')
    },

    // 拍照截图
    takeSnapshot() {
      // #ifdef MP-WEIXIN
      const livePlayerContext = uni.createLivePlayerContext(this.playerID, this)
      livePlayerContext.snapshot({
        success: (res) => {
          this.$emit('snapshot-taken', {
            path: res.tempImagePath
          })
          
          uni.showToast({
            title: '截图成功',
            icon: 'success'
          })
        },
        fail: (error) => {
          console.error('截图失败:', error)
          uni.showToast({
            title: '截图失败',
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

    // 静音切换
    toggleMute() {
      this.muted = !this.muted
      this.$emit('mute-toggled', this.muted)
    },

    // 微信小程序播放器状态变化
    onLivePlayerStateChange(e) {
      console.log('LivePlayer状态变化:', e.detail.code)
      
      switch (e.detail.code) {
        case 2001: // 连接成功
          this.$emit('playback-state', 'connected')
          break
        case 2002: // 连接失败
          this.error = true
          this.errorMessage = '视频流连接失败'
          break
        case 2004: // 开始播放
          this.$emit('playback-state', 'playing')
          break
        case 2007: // 停止播放
          this.$emit('playback-state', 'stopped')
          break
        default:
          break
      }
    },

    // 微信小程序播放器错误
    onLivePlayerError(e) {
      console.error('LivePlayer错误:', e.detail.errMsg)
      this.error = true
      this.errorMessage = '播放器错误: ' + e.detail.errMsg
    },

    // 微信小程序网络状态
    onNetStatus(e) {
      console.log('网络状态:', e.detail.info)
      this.$emit('network-status', e.detail.info)
    },

    // 安卓APP视频错误
    onVideoError(e) {
      console.error('视频播放错误:', e)
      this.error = true
      this.errorMessage = '视频播放失败'
    },

    // 安卓APP视频状态变化
    onVideoStateChange(e) {
      console.log('视频状态变化:', e)
      this.$emit('playback-state', e.detail)
    },

    // 视频元数据加载完成
    onLoadedMetadata(e) {
      console.log('视频元数据加载完成:', e)
      this.$emit('metadata-loaded', e.detail)
    }
  }
}
</script>

<style lang="scss" scoped>
.video-container {
  position: relative;
  width: 100%;
  height: 100%;
  background-color: #000000;
}

.video-player {
  width: 100%;
  height: 100%;
  object-fit: contain;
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

.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba(0, 0, 0, 0.5);
}

.error-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: rgba(0, 0, 0, 0.8);
  
  .error-info {
    text-align: center;
    margin-bottom: 32px;
    
    .error-title {
      display: block;
      font-size: 18px;
      font-weight: 600;
      color: #fc8181;
      margin-bottom: 8px;
    }
    
    .error-desc {
      display: block;
      font-size: 14px;
      color: #feb2b2;
    }
  }
  
  .retry-btn {
    background-color: #e53e3e;
    color: #ffffff;
    border: none;
    border-radius: 8px;
    padding: 12px 24px;
    font-size: 16px;
    font-weight: 500;
  }
}

.control-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  
  .control-buttons {
    position: absolute;
    top: 16px;
    right: 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    pointer-events: auto;
  }
  
  .control-btn {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: none;
    background-color: rgba(0, 0, 0, 0.6);
    color: #ffffff;
    font-size: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background-color 0.2s;
    
    &:hover {
      background-color: rgba(0, 0, 0, 0.8);
    }
    
    &.muted {
      background-color: rgba(229, 62, 62, 0.8);
    }
    
    .icon {
      font-size: 16px;
    }
  }
}
</style>