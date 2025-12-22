<template>
  <view 
    v-if="show" 
    class="connect-dialog-overlay" 
    @click="handleClose"
    @touchmove.prevent
  >
    <view 
      class="connect-dialog-popup" 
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
        <text class="popup-title">设备连接</text>
        <view class="close-btn" @click="handleClose">
          <text class="close-icon">✕</text>
        </view>
      </view>
      
      <!-- 内容区域 -->
      <view class="dialog-content">
        <view class="input-group">
          <text class="input-label">设备IP地址</text>
          <view class="input-wrapper">
            <input
              ref="ipInput"
              v-model="tempIP"
              class="ip-input"
              placeholder="例如: 192.168.1.100"
              type="text"
              :focus="autoFocus"
              @confirm="handleConnect"
            />
            <view v-if="tempIP" class="input-clear" @click="clearInput">
              <text>✕</text>
            </view>
          </view>
        </view>
        
        <view class="connection-help">
          <text class="help-icon">💡</text>
          <text class="help-text">请确保手机与DragonPilot设备在同一局域网</text>
        </view>
        
        <!-- 历史记录 -->
        <view v-if="historyIPs.length > 0" class="history-section">
          <text class="history-title">最近连接</text>
          <view class="history-list">
            <view 
              v-for="(ip, index) in historyIPs" 
              :key="index"
              class="history-item"
              @click="selectHistoryIP(ip)"
            >
              <text class="history-icon">📡</text>
              <text class="history-ip">{{ ip }}</text>
            </view>
          </view>
        </view>
      </view>
      
      <!-- 操作按钮 -->
      <view class="dialog-actions">
        <button class="dialog-btn secondary" @click="handleClose">取消</button>
        <button 
          class="dialog-btn primary" 
          :disabled="connecting || !tempIP"
          @click="handleConnect"
        >
          <text v-if="connecting">连接中...</text>
          <text v-else>连接</text>
        </button>
      </view>
    </view>
  </view>
</template>

<script>
import DeviceAPI from '@/api/device'

export default {
  name: 'ConnectDialog',
  props: {
    show: {
      type: Boolean,
      default: false
    },
    currentIP: {
      type: String,
      default: ''
    },
    autoFocus: {
      type: Boolean,
      default: true
    }
  },
  data() {
    return {
      tempIP: '',
      connecting: false,
      historyIPs: [],
      // 拖动相关
      dragStartY: 0,
      dragCurrentY: 0,
      isDragging: false
    }
  },
  watch: {
    show(newVal) {
      if (newVal) {
        this.tempIP = this.currentIP || ''
        this.loadHistoryIPs()
        this.preventBodyScroll(true)
        // 重置拖动状态
        this.dragStartY = 0
        this.dragCurrentY = 0
        this.isDragging = false
      } else {
        this.preventBodyScroll(false)
      }
    },
    currentIP(newVal) {
      if (!this.show) {
        this.tempIP = newVal || ''
      }
    }
  },
  methods: {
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

    // 加载历史IP
    loadHistoryIPs() {
      try {
        const savedIP = uni.getStorageSync('dragonpilot_device_ip')
        const history = uni.getStorageSync('dragonpilot_ip_history') || []
        
        // 过滤掉当前IP和已保存的IP
        this.historyIPs = history.filter(ip => 
          ip !== this.currentIP && ip !== savedIP
        ).slice(0, 5) // 最多显示5个
      } catch (error) {
        console.error('加载历史IP失败:', error)
        this.historyIPs = []
      }
    },

    // 保存历史IP
    saveHistoryIP(ip) {
      try {
        let history = uni.getStorageSync('dragonpilot_ip_history') || []
        // 移除已存在的相同IP
        history = history.filter(item => item !== ip)
        // 添加到开头
        history.unshift(ip)
        // 最多保存10个
        history = history.slice(0, 10)
        uni.setStorageSync('dragonpilot_ip_history', history)
      } catch (error) {
        console.error('保存历史IP失败:', error)
      }
    },

    // 选择历史IP
    selectHistoryIP(ip) {
      this.tempIP = ip
    },

    // 清除输入
    clearInput() {
      this.tempIP = ''
    },

    // 关闭弹窗
    handleClose() {
      this.$emit('close')
    },

    // 连接设备
    async handleConnect() {
      if (!this.tempIP || this.connecting) return

      // 验证IP格式
      const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/
      if (!ipRegex.test(this.tempIP)) {
        uni.showToast({
          title: '请输入有效的IP地址',
          icon: 'none'
        })
        return
      }

      this.connecting = true

      try {
        // 创建临时API实例测试连接
        const tempAPI = new DeviceAPI(this.tempIP)
        const result = await tempAPI.testConnection()
        
        if (result.success) {
          // 保存历史IP
          this.saveHistoryIP(this.tempIP)
          
          // 触发连接成功事件
          this.$emit('connected', this.tempIP)
          
          // 关闭弹窗
          this.handleClose()
          
          uni.showToast({
            title: '连接成功',
            icon: 'success'
          })
        } else {
          throw new Error(result.message || '连接失败')
        }
      } catch (error) {
        console.error('连接设备失败:', error)
        uni.showToast({
          title: error.message || '连接失败，请检查网络',
          icon: 'none',
          duration: 2000
        })
      } finally {
        this.connecting = false
      }
    },

    // 拖动开始
    onDragStart(e) {
      if (!this.show) return
      const touch = e.touches[0]
      this.dragStartY = touch.clientY
      this.isDragging = true
    },

    // 拖动中
    onDragMove(e) {
      if (!this.isDragging || !this.show) return
      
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
        this.handleClose()
      } else {
        // 否则回弹
        this.dragCurrentY = 0
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.connect-dialog-overlay {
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
  touch-action: none;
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

.connect-dialog-popup {
  background-color: #1a202c;
  border-radius: 20px 20px 0 0;
  width: 100%;
  max-height: 70vh;
  display: flex;
  flex-direction: column;
  animation: slideUp 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.3);
  transition: transform 0.2s ease-out;
  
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
    touch-action: none;
    user-select: none;
    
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
  
  .dialog-content {
    flex: 1;
    padding: 20px 20px 0;
    overflow-y: auto;
    
    .input-group {
      margin-bottom: 20px;
      
      .input-label {
        display: block;
        font-size: 14px;
        color: #a0aec0;
        margin-bottom: 8px;
        font-weight: 500;
      }
      
      .input-wrapper {
        position: relative;
        display: flex;
        align-items: center;
        background-color: #2d3748;
        border: 1px solid rgba(74, 85, 104, 0.5);
        border-radius: 12px;
        padding: 0 12px;
        transition: border-color 0.2s;
        
        &:focus-within {
          border-color: #4299e1;
        }
        
        .ip-input {
          flex: 1;
          padding: 14px 0;
          background-color: transparent;
          border: none;
          color: #ffffff;
          font-size: 16px;
          line-height: 1.5;
          
          &::placeholder {
            color: #718096;
          }
        }
        
        .input-clear {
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
    
    .connection-help {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 12px;
      background-color: rgba(66, 153, 225, 0.1);
      border-radius: 8px;
      margin-bottom: 20px;
      
      .help-icon {
        font-size: 16px;
        line-height: 1.4;
      }
      
      .help-text {
        flex: 1;
        font-size: 13px;
        color: #4299e1;
        line-height: 1.4;
      }
    }
    
    .history-section {
      .history-title {
        display: block;
        font-size: 13px;
        color: #a0aec0;
        margin-bottom: 12px;
        font-weight: 500;
      }
      
      .history-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      
      .history-item {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 16px;
        background-color: #2d3748;
        border-radius: 8px;
        transition: background-color 0.2s;
        
        &:active {
          background-color: #3d4758;
        }
        
        .history-icon {
          font-size: 16px;
        }
        
        .history-ip {
          flex: 1;
          font-size: 15px;
          color: #e2e8f0;
        }
      }
    }
  }
  
  .dialog-actions {
    display: flex;
    gap: 10px;
    padding: 12px 20px;
    padding-bottom: calc(12px + env(safe-area-inset-bottom));
    border-top: 1px solid rgba(74, 85, 104, 0.3);
    
    .dialog-btn {
      flex: 1;
      padding: 10px 16px;
      border-radius: 8px;
      border: none;
      font-size: 14px;
      font-weight: 500;
      min-height: 40px;
      transition: all 0.2s;
      
      &:disabled {
        opacity: 0.5;
        pointer-events: none;
      }
      
      &.primary {
        background-color: #4299e1;
        color: #ffffff;
        
        &:not(:disabled):active {
          background-color: #3182ce;
          transform: scale(0.98);
        }
      }
      
      &.secondary {
        background-color: #4a5568;
        color: #e2e8f0;
        
        &:active {
          background-color: #2d3748;
          transform: scale(0.98);
        }
      }
    }
  }
}
</style>

