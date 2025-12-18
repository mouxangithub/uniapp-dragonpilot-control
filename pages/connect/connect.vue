<template>
  <view class="container">
    <!-- 标题栏 -->
    <view class="header">
      <text class="header-title">设备连接</text>
      <text class="header-desc">连接您的DragonPilot设备</text>
    </view>

    <!-- 连接方式选择 -->
    <view class="connect-methods">
      <view class="method-tabs">
        <view 
          class="tab-item"
          :class="{ active: activeTab === 'manual' }"
          @click="activeTab = 'manual'"
        >
          <text class="tab-icon">✏️</text>
          <text class="tab-text">手动输入</text>
        </view>
        <view 
          class="tab-item"
          :class="{ active: activeTab === 'scan' }"
          @click="activeTab = 'scan'"
        >
          <text class="tab-icon">📷</text>
          <text class="tab-text">扫描二维码</text>
        </view>
        <view 
          class="tab-item"
          :class="{ active: activeTab === 'history' }"
          @click="activeTab = 'history'"
        >
          <text class="tab-icon">📋</text>
          <text class="tab-text">历史记录</text>
        </view>
      </view>
    </view>

    <!-- 手动输入 -->
    <view v-if="activeTab === 'manual'" class="connect-content">
      <view class="input-section">
        <view class="input-group">
          <text class="input-label">设备IP地址</text>
          <input 
            v-model="deviceIP"
            class="ip-input"
            placeholder="192.168.1.100"
            type="text"
            @input="onIPInput"
          />
        </view>
        
        <view class="input-group">
          <text class="input-label">端口号（可选）</text>
          <input 
            v-model="devicePort"
            class="port-input"
            placeholder="5088"
            type="number"
          />
        </view>

        <view class="connection-help">
          <text class="help-icon">💡</text>
          <text class="help-text">请确保手机与DragonPilot设备在同一局域网内</text>
        </view>
      </view>

      <button 
        class="connect-btn primary-btn"
        :disabled="!isValidIP || connecting"
        @click="connectDevice"
      >
        {{ connecting ? '连接中...' : '连接设备' }}
      </button>
    </view>

    <!-- 扫描二维码 -->
    <view v-if="activeTab === 'scan'" class="connect-content">
      <view class="scan-section">
        <view class="scan-area">
          <text class="scan-icon">📷</text>
          <text class="scan-text">点击下方按钮扫描二维码</text>
        </view>
        
        <button class="scan-btn primary-btn" @click="startScan">
          开始扫描
        </button>
      </view>
    </view>

    <!-- 历史记录 -->
    <view v-if="activeTab === 'history'" class="connect-content">
      <view class="history-section">
        <view v-if="deviceHistory.length === 0" class="empty-history">
          <text class="empty-icon">📋</text>
          <text class="empty-text">暂无历史记录</text>
        </view>
        
        <view v-else class="history-list">
          <view 
            v-for="(device, index) in deviceHistory"
            :key="index"
            class="history-item"
            @click="selectHistoryDevice(device)"
          >
            <view class="history-info">
              <text class="history-name">{{ device.name || 'DragonPilot设备' }}</text>
              <text class="history-ip">{{ device.ip }}:{{ device.port || 5088 }}</text>
              <text class="history-time">{{ formatTime(device.lastConnect) }}</text>
            </view>
            <view class="history-actions">
              <button 
                class="action-btn"
                @click.stop="deleteHistoryDevice(index)"
              >
                <text class="delete-icon">🗑️</text>
              </button>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 连接状态提示 -->
    <view v-if="connectionStatus" class="status-toast" :class="connectionStatusClass">
      <text class="status-icon">{{ connectionStatusIcon }}</text>
      <text class="status-message">{{ connectionStatusMessage }}</text>
    </view>
  </view>
</template>

<script>
import DeviceAPI from '@/api/device'

export default {
  name: 'Connect',
  data() {
    return {
      activeTab: 'manual',
      deviceIP: '',
      devicePort: '5088',
      connecting: false,
      connectionStatus: '',
      connectionStatusMessage: '',
      deviceAPI: null,
      deviceHistory: []
    }
  },
  computed: {
    isValidIP() {
      const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/
      return ipRegex.test(this.deviceIP)
    },
    connectionStatusClass() {
      return {
        'status-success': this.connectionStatus === 'success',
        'status-error': this.connectionStatus === 'error'
      }
    },
    connectionStatusIcon() {
      return this.connectionStatus === 'success' ? '✓' : '✗'
    }
  },
  onLoad() {
    this.loadDeviceHistory()
    this.loadLastDeviceIP()
  },
  methods: {
    // IP输入处理
    onIPInput(e) {
      this.deviceIP = e.detail.value
    },

    // 连接设备
    async connectDevice() {
      if (!this.isValidIP) {
        uni.showToast({
          title: '请输入有效的IP地址',
          icon: 'none'
        })
        return
      }

      this.connecting = true
      this.connectionStatus = ''
      
      const fullIP = this.devicePort ? `${this.deviceIP}:${this.devicePort}` : this.deviceIP
      this.deviceAPI = new DeviceAPI(this.deviceIP)

      try {
        // 测试连接
        const result = await this.deviceAPI.testConnection()
        
        if (result.success) {
          // 保存设备IP
          this.saveDeviceIP(this.deviceIP)
          
          // 添加到历史记录
          this.addToHistory({
            name: 'DragonPilot设备',
            ip: this.deviceIP,
            port: this.devicePort,
            lastConnect: Date.now()
          })

          this.connectionStatus = 'success'
          this.connectionStatusMessage = '连接成功！'

          uni.showToast({
            title: '连接成功',
            icon: 'success'
          })

          // 延迟返回上一页
          setTimeout(() => {
            uni.navigateBack({
              delta: 1
            })
          }, 1500)
        } else {
          throw new Error(result.message)
        }
      } catch (error) {
        console.error('连接设备失败:', error)
        this.connectionStatus = 'error'
        this.connectionStatusMessage = '连接失败：' + (error.message || '网络错误')
        
        uni.showToast({
          title: '连接失败',
          icon: 'none',
          duration: 2000
        })
      } finally {
        this.connecting = false
      }
    },

    // 开始扫描
    startScan() {
      // #ifdef MP-WEIXIN
      wx.scanCode({
        onlyFromCamera: true,
        scanType: ['qrCode'],
        success: (res) => {
          console.log('扫描结果:', res)
          this.handleScanResult(res.result)
        },
        fail: (error) => {
          console.error('扫描失败:', error)
          uni.showToast({
            title: '扫描失败',
            icon: 'none'
          })
        }
      })
      // #endif

      // #ifdef APP-PLUS
      uni.scanCode({
        onlyFromCamera: true,
        scanType: ['QR_CODE'],
        success: (res) => {
          console.log('扫描结果:', res)
          this.handleScanResult(res.result)
        },
        fail: (error) => {
          console.error('扫描失败:', error)
          uni.showToast({
            title: '扫描失败',
            icon: 'none'
          })
        }
      })
      // #endif

      // #ifndef MP-WEIXIN || APP-PLUS
      uni.showToast({
        title: '当前平台不支持扫描',
        icon: 'none'
      })
      // #endif
    },

    // 处理扫描结果
    handleScanResult(result) {
      try {
        // 尝试解析JSON格式的二维码
        const data = JSON.parse(result)
        if (data.ip) {
          this.deviceIP = data.ip
          this.devicePort = data.port || '5088'
          this.connectDevice()
        } else {
          throw new Error('无效的二维码格式')
        }
      } catch (error) {
        // 如果不是JSON，尝试直接解析IP地址
        const ipMatch = result.match(/(\d{1,3}\.){3}\d{1,3}(:\d+)?/)
        if (ipMatch) {
          const parts = ipMatch[0].split(':')
          this.deviceIP = parts[0]
          if (parts[1]) {
            this.devicePort = parts[1]
          }
          this.connectDevice()
        } else {
          uni.showToast({
            title: '无效的二维码',
            icon: 'none'
          })
        }
      }
    },

    // 加载设备历史记录
    loadDeviceHistory() {
      try {
        const history = uni.getStorageSync('dragonpilot_device_history')
        if (history) {
          this.deviceHistory = JSON.parse(history)
        }
      } catch (error) {
        console.error('加载历史记录失败:', error)
        this.deviceHistory = []
      }
    },

    // 保存设备历史记录
    saveDeviceHistory() {
      try {
        uni.setStorageSync('dragonpilot_device_history', JSON.stringify(this.deviceHistory))
      } catch (error) {
        console.error('保存历史记录失败:', error)
      }
    },

    // 添加到历史记录
    addToHistory(device) {
      // 移除重复项
      this.deviceHistory = this.deviceHistory.filter(
        item => item.ip !== device.ip || item.port !== device.port
      )
      
      // 添加到开头
      this.deviceHistory.unshift(device)
      
      // 限制最多保存10条
      if (this.deviceHistory.length > 10) {
        this.deviceHistory = this.deviceHistory.slice(0, 10)
      }
      
      this.saveDeviceHistory()
    },

    // 选择历史设备
    selectHistoryDevice(device) {
      this.deviceIP = device.ip
      this.devicePort = device.port || '5088'
      this.activeTab = 'manual'
      this.connectDevice()
    },

    // 删除历史设备
    deleteHistoryDevice(index) {
      uni.showModal({
        title: '确认删除',
        content: '确定要删除这条历史记录吗？',
        confirmText: '删除',
        cancelText: '取消',
        confirmColor: '#f56565',
        success: (res) => {
          if (res.confirm) {
            this.deviceHistory.splice(index, 1)
            this.saveDeviceHistory()
            uni.showToast({
              title: '已删除',
              icon: 'success'
            })
          }
        }
      })
    },

    // 加载上次使用的设备IP
    loadLastDeviceIP() {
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

    // 格式化时间
    formatTime(timestamp) {
      if (!timestamp) return ''
      const date = new Date(timestamp)
      const now = new Date()
      const diff = now - date
      
      if (diff < 60000) {
        return '刚刚'
      } else if (diff < 3600000) {
        return Math.floor(diff / 60000) + '分钟前'
      } else if (diff < 86400000) {
        return Math.floor(diff / 3600000) + '小时前'
      } else {
        return date.toLocaleDateString('zh-CN')
      }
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
  min-height: 100vh;
}

.header {
  padding: 24px 20px;
  background-color: #2d3748;
  border-bottom: 1px solid #4a5568;
  
  .header-title {
    display: block;
    font-size: 24px;
    font-weight: 600;
    color: #ffffff;
    margin-bottom: 8px;
  }
  
  .header-desc {
    display: block;
    font-size: 14px;
    color: #a0aec0;
  }
}

.connect-methods {
  padding: 20px;
  background-color: #2d3748;
  border-bottom: 1px solid #4a5568;
}

.method-tabs {
  display: flex;
  gap: 8px;
}

.tab-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px;
  border-radius: 8px;
  background-color: #1a202c;
  transition: all 0.2s;
  
  &.active {
    background-color: #4299e1;
    
    .tab-icon,
    .tab-text {
      color: #ffffff;
    }
  }
  
  .tab-icon {
    font-size: 24px;
    margin-bottom: 4px;
  }
  
  .tab-text {
    font-size: 12px;
    color: #a0aec0;
    font-weight: 500;
  }
}

.connect-content {
  flex: 1;
  padding: 20px;
}

.input-section {
  margin-bottom: 24px;
}

.input-group {
  margin-bottom: 20px;
  
  .input-label {
    display: block;
    font-size: 14px;
    color: #a0aec0;
    margin-bottom: 8px;
  }
  
  .ip-input,
  .port-input {
    width: 100%;
    padding: 14px;
    border: 1px solid #4a5568;
    border-radius: 8px;
    background-color: #2d3748;
    color: #ffffff;
    font-size: 16px;
    
    &::placeholder {
      color: #718096;
    }
  }
}

.connection-help {
  display: flex;
  align-items: flex-start;
  padding: 12px;
  background-color: rgba(66, 153, 225, 0.1);
  border-radius: 8px;
  border-left: 3px solid #4299e1;
  
  .help-icon {
    font-size: 18px;
    margin-right: 8px;
  }
  
  .help-text {
    flex: 1;
    font-size: 12px;
    color: #4299e1;
    line-height: 1.5;
  }
}

.connect-btn {
  width: 100%;
  padding: 16px;
  border-radius: 8px;
  border: none;
  font-size: 16px;
  font-weight: 500;
  background-color: #4299e1;
  color: #ffffff;
  
  &:disabled {
    opacity: 0.5;
    pointer-events: none;
  }
  
  &:not(:disabled):active {
    background-color: #3182ce;
  }
}

.scan-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 20px;
}

.scan-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 60px 40px;
  background-color: #2d3748;
  border-radius: 12px;
  margin-bottom: 24px;
  border: 2px dashed #4a5568;
  
  .scan-icon {
    font-size: 64px;
    margin-bottom: 16px;
  }
  
  .scan-text {
    font-size: 14px;
    color: #a0aec0;
    text-align: center;
  }
}

.scan-btn {
  width: 100%;
  padding: 16px;
  border-radius: 8px;
  border: none;
  font-size: 16px;
  font-weight: 500;
  background-color: #4299e1;
  color: #ffffff;
  
  &:active {
    background-color: #3182ce;
  }
}

.history-section {
  flex: 1;
}

.empty-history {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80px 20px;
  
  .empty-icon {
    font-size: 64px;
    margin-bottom: 16px;
  }
  
  .empty-text {
    font-size: 16px;
    color: #a0aec0;
  }
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.history-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  background-color: #2d3748;
  border-radius: 8px;
  transition: background-color 0.2s;
  
  &:active {
    background-color: #4a5568;
  }
  
  .history-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    
    .history-name {
      font-size: 16px;
      font-weight: 500;
      color: #ffffff;
      margin-bottom: 4px;
    }
    
    .history-ip {
      font-size: 14px;
      color: #4299e1;
      margin-bottom: 4px;
    }
    
    .history-time {
      font-size: 12px;
      color: #a0aec0;
    }
  }
  
  .history-actions {
    .action-btn {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      border: none;
      background-color: transparent;
      display: flex;
      align-items: center;
      justify-content: center;
      
      .delete-icon {
        font-size: 18px;
      }
    }
  }
}

.status-toast {
  position: fixed;
  bottom: 20px;
  left: 20px;
  right: 20px;
  display: flex;
  align-items: center;
  padding: 16px;
  border-radius: 8px;
  background-color: #2d3748;
  border: 1px solid #4a5568;
  z-index: 999;
  
  &.status-success {
    border-color: #48bb78;
    background-color: rgba(72, 187, 120, 0.2);
    
    .status-icon {
      color: #48bb78;
    }
    
    .status-message {
      color: #48bb78;
    }
  }
  
  &.status-error {
    border-color: #f56565;
    background-color: rgba(245, 101, 101, 0.2);
    
    .status-icon {
      color: #f56565;
    }
    
    .status-message {
      color: #f56565;
    }
  }
  
  .status-icon {
    font-size: 20px;
    font-weight: bold;
    margin-right: 12px;
  }
  
  .status-message {
    flex: 1;
    font-size: 14px;
    font-weight: 500;
  }
}
</style>

