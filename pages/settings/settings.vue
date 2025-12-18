<template>
  <view class="container">
    <!-- 设备信息栏 -->
    <view class="status-bar">
      <view class="device-info">
        <text class="device-name">设备设置</text>
        <text class="device-ip">{{ deviceIP }}</text>
      </view>
      <view class="connection-status" :class="connectionStatusClass">
        <text class="status-text">{{ connectionStatusText }}</text>
      </view>
    </view>

    <!-- 设置内容区域 -->
    <scroll-view scroll-y class="settings-content">
      <!-- 加载状态 -->
      <view v-if="loading" class="loading-container">
        <uni-load-more status="loading" />
      </view>

      <!-- 设置列表 -->
      <view v-else class="settings-list">
        <!-- 动态渲染设置组 -->
        <view 
          v-for="group in settingsGroups" 
          :key="group.name"
          class="settings-group"
        >
          <view class="group-header">
            <text class="group-title">{{ group.name }}</text>
          </view>
          
          <view 
            v-for="item in group.items" 
            :key="item.key"
            class="setting-item"
            @click="handleSettingClick(item)"
          >
            <view class="setting-info">
              <text class="setting-label">{{ item.label || item.key }}</text>
              <text class="setting-desc" v-html="formatDescription(item.desc)"></text>
            </view>
            <view class="setting-value">
              <text v-if="item.type === 'switch'" class="switch-indicator">
                {{ getSettingValue(item.key) ? '开' : '关' }}
              </text>
              <text v-else class="value-text">
                {{ formatSettingValue(item.key, getSettingValue(item.key), item) }}
              </text>
              <text class="arrow">›</text>
            </view>
          </view>
        </view>

        <!-- 操作按钮组 -->
        <view class="settings-group">
          <view class="group-header">
            <text class="group-title">设备操作</text>
          </view>
          
          <button 
            class="action-btn danger-btn"
            @click="handleReboot"
          >
            <text class="btn-icon">🔄</text>
            <text class="btn-text">重启设备</text>
          </button>
        </view>
      </view>
    </scroll-view>

    <!-- 设置编辑弹窗 -->
    <uni-popup ref="editPopup" type="center" :show="showEditDialog">
      <view class="edit-dialog">
        <view class="dialog-header">
          <text class="dialog-title">{{ currentSetting?.label }}</text>
        </view>
        <view class="dialog-content">
          <!-- 描述信息 -->
          <view v-if="currentSetting?.desc" class="setting-desc-dialog">
            <text class="desc-text" v-html="formatDescription(currentSetting.desc)"></text>
          </view>
          
          <!-- 开关类型 -->
          <view v-if="currentSetting?.type === 'switch'" class="switch-container">
            <text class="switch-label">{{ currentSetting.label }}</text>
            <switch 
              :checked="editValue"
              @change="onSwitchChange"
              color="#4299e1"
            />
          </view>

          <!-- 数字输入类型 -->
          <view v-else-if="currentSetting?.type === 'number'" class="input-group">
            <text class="input-label">{{ currentSetting.label }}</text>
            <view class="number-input-container">
              <input 
                v-model.number="editValue"
                class="number-input"
                type="number"
                :min="currentSetting.min_val"
                :max="currentSetting.max_val"
                :step="currentSetting.step || 1"
                :placeholder="currentSetting.placeholder || '请输入数字'"
              />
              <text v-if="currentSetting.suffix" class="input-suffix">{{ currentSetting.suffix }}</text>
            </view>
            <view v-if="currentSetting.special_value_text" class="special-value-hint">
              <text class="hint-text">{{ currentSetting.special_value_text }} = {{ currentSetting.min_val || 0 }}</text>
            </view>
            <view class="number-controls">
              <button 
                class="number-btn"
                :disabled="editValue <= (currentSetting.min_val || 0)"
                @click="adjustNumber(-(currentSetting.step || 1))"
              >
                −
              </button>
              <text class="number-display">{{ formatSettingValue(currentSetting.key, editValue, currentSetting) }}</text>
              <button 
                class="number-btn"
                :disabled="editValue >= (currentSetting.max_val || 100)"
                @click="adjustNumber(currentSetting.step || 1)"
              >
                +
              </button>
            </view>
          </view>

          <!-- 文本输入类型 -->
          <view v-else-if="currentSetting?.type === 'text'" class="input-group">
            <text class="input-label">{{ currentSetting.label }}</text>
            <input 
              v-model="editValue"
              class="text-input"
              type="text"
              :placeholder="currentSetting.placeholder"
            />
          </view>

          <!-- 选择类型 -->
          <view v-else-if="currentSetting?.type === 'select'" class="select-group">
            <text class="input-label">{{ currentSetting.label }}</text>
            <scroll-view scroll-y class="select-options">
              <view 
                v-for="option in currentSetting.options"
                :key="option.value !== undefined ? option.value : option"
                class="select-option"
                :class="{ active: editValue === (option.value !== undefined ? option.value : option) }"
                @click="selectOption(option.value !== undefined ? option.value : option)"
              >
                <text class="option-text">{{ option.label || option }}</text>
                <text v-if="editValue === (option.value !== undefined ? option.value : option)" class="check-icon">✓</text>
              </view>
            </scroll-view>
          </view>
        </view>
        <view class="dialog-actions">
          <button class="dialog-btn secondary" @click="cancelEdit">取消</button>
          <button class="dialog-btn primary" @click="saveSetting">保存</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script>
import SettingsAPI from '@/api/settings'
import DeviceAPI from '@/api/device'

export default {
  name: 'Settings',
  data() {
    return {
      deviceIP: '',
      loading: false,
      isConnected: false,
      settings: {},
      settingsGroups: [],
      showEditDialog: false,
      currentSetting: null,
      editValue: null,
      settingsAPI: null,
      deviceAPI: null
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
  onLoad(options) {
    if (options.deviceIP) {
      this.deviceIP = decodeURIComponent(options.deviceIP)
      this.initAPIs()
      this.loadSettings()
    } else {
      // 从本地存储加载
      try {
        const savedIP = uni.getStorageSync('dragonpilot_device_ip')
        if (savedIP) {
          this.deviceIP = savedIP
          this.initAPIs()
          this.loadSettings()
        } else {
          uni.showToast({
            title: '请先连接设备',
            icon: 'none'
          })
          setTimeout(() => {
            uni.navigateBack()
          }, 1500)
        }
      } catch (error) {
        console.error('加载设备IP失败:', error)
      }
    }
  },
  onPullDownRefresh() {
    this.loadSettings()
  },
  methods: {
    // 初始化API实例
    initAPIs() {
      if (this.deviceIP) {
        this.settingsAPI = new SettingsAPI(this.deviceIP)
        this.deviceAPI = new DeviceAPI(this.deviceIP)
      }
    },

    // 加载设置
    async loadSettings() {
      if (!this.settingsAPI) return

      this.loading = true
      try {
        // 获取设置项元数据（包含当前值）
        const metaData = await this.settingsAPI.getSettingsMeta().catch(() => null)
        
        if (metaData && metaData.settings) {
          // 解析返回的数据结构
          this.settingsGroups = this.parseSettingsMeta(metaData.settings)
          
          // 从设置项中提取当前值到 settings 对象
          this.extractSettingsValues(metaData.settings)
        } else {
          // 如果没有元数据，尝试从 config 接口获取
          const config = await this.settingsAPI.getConfig().catch(() => ({}))
          this.settings = config || {}
          this.settingsGroups = this.generateSettingsGroups()
        }
        
        this.isConnected = true
      } catch (error) {
        console.error('加载设置失败:', error)
        this.isConnected = false
        this.settingsGroups = []
        uni.showToast({
          title: '加载设置失败',
          icon: 'none'
        })
      } finally {
        this.loading = false
        uni.stopPullDownRefresh()
      }
    },

    // 解析设置项元数据
    parseSettingsMeta(settingsArray) {
      return settingsArray.map(group => ({
        name: group.title,
        items: group.settings.map(item => {
          // 转换类型
          let type = 'text'
          if (item.type === 'toggle_item') {
            type = 'switch'
          } else if (item.type === 'spin_button_item' || item.type === 'double_spin_button_item') {
            type = 'number'
          } else if (item.type === 'text_spin_button_item') {
            type = 'select'
          }

          return {
            key: item.key,
            label: item.title,
            desc: item.description || '',
            type: type,
            // 数字类型属性
            min_val: item.min_val,
            max_val: item.max_val,
            step: item.step || 1,
            suffix: item.suffix || '',
            special_value_text: item.special_value_text,
            // 选择类型属性
            options: item.options,
            // 当前值
            current_value: item.current_value,
            // 条件
            condition: item.condition,
            // 默认值
            default: item.default
          }
        }).filter(item => {
          // 过滤条件显示（暂时不处理复杂条件，只显示所有项）
          return true
        })
      })).filter(group => group.items.length > 0)
    },

    // 从设置项中提取当前值
    extractSettingsValues(settingsArray) {
      this.settings = {}
      settingsArray.forEach(group => {
        group.settings.forEach(item => {
          if (item.current_value !== undefined) {
            this.settings[item.key] = item.current_value
          }
        })
      })
    },

    // 分组设置项
    groupSettings(settingsList) {
      const groups = {}
      
      settingsList.forEach(item => {
        const groupName = item.group || '其他设置'
        if (!groups[groupName]) {
          groups[groupName] = []
        }
        groups[groupName].push(item)
      })
      
      return Object.keys(groups).map(name => ({
        name,
        items: groups[name]
      }))
    },

    // 从设置值生成设置组（兜底方案）
    generateSettingsGroups() {
      const items = []
      
      // 遍历所有设置值，生成默认配置
      Object.keys(this.settings).forEach(key => {
        const value = this.settings[key]
        let type = 'text'
        
        if (typeof value === 'boolean') {
          type = 'switch'
        } else if (typeof value === 'number') {
          type = 'number'
        }
        
        items.push({
          key,
          label: key,
          desc: '',
          type
        })
      })
      
      // 如果没有设置项，返回空数组
      if (items.length === 0) {
        return []
      }
      
      return [{
        name: '设备设置',
        items
      }]
    },

    // 获取设置值
    getSettingValue(key) {
      // 先从 settings 对象获取
      if (this.settings[key] !== undefined) {
        return this.settings[key]
      }
      
      // 如果 settings 中没有，从设置项中查找
      for (const group of this.settingsGroups) {
        const item = group.items.find(i => i.key === key)
        if (item && item.current_value !== undefined) {
          return item.current_value
        }
      }
      
      return null
    },

    // 格式化设置值
    formatSettingValue(key, value, item = null) {
      if (value === null || value === undefined) {
        return item?.special_value_text || '未设置'
      }
      
      if (typeof value === 'boolean') {
        return value ? '开' : '关'
      }
      
      // 如果是数字类型且有特殊值文本
      if (item && item.special_value_text) {
        // 检查是否为特殊值（通常是 0）
        if (value === 0 || value === item.min_val) {
          return item.special_value_text
        }
      }
      
      // 如果是选择类型，显示选项文本
      if (item && item.type === 'select' && item.options && item.options[value] !== undefined) {
        return item.options[value]
      }
      
      // 添加后缀
      let result = String(value)
      if (item && item.suffix) {
        result += item.suffix
      }
      
      return result
    },

    // 处理设置项点击
    handleSettingClick(item) {
      this.currentSetting = item
      const currentValue = this.getSettingValue(item.key)
      
      // 设置初始编辑值
      if (currentValue !== null && currentValue !== undefined) {
        this.editValue = currentValue
      } else if (item.default !== undefined) {
        this.editValue = item.default
      } else {
        this.editValue = item.type === 'switch' ? false : (item.type === 'number' ? 0 : '')
      }
      
      // 如果是开关类型，直接切换
      if (item.type === 'switch') {
        this.toggleSwitch(item.key)
        return
      }

      // 其他类型显示编辑弹窗
      this.showEditDialog = true
    },

    // 切换开关
    async toggleSwitch(key) {
      if (!this.settingsAPI) return

      const currentValue = this.getSettingValue(key)
      const newValue = !currentValue

      uni.showLoading({
        title: '保存中...'
      })

      try {
        await this.settingsAPI.saveSetting(key, newValue)
        this.settings[key] = newValue
        
        uni.showToast({
          title: '保存成功',
          icon: 'success'
        })
      } catch (error) {
        console.error('保存设置失败:', error)
        uni.showToast({
          title: '保存失败',
          icon: 'none'
        })
      } finally {
        uni.hideLoading()
      }
    },

    // 开关变化
    onSwitchChange(e) {
      this.editValue = e.detail.value
    },

    // 选择选项
    selectOption(value) {
      this.editValue = value
    },

    // 调整数字
    adjustNumber(step) {
      if (this.currentSetting && this.currentSetting.type === 'number') {
        const newValue = Number(this.editValue) + step
        const min = this.currentSetting.min_val !== undefined ? this.currentSetting.min_val : 0
        const max = this.currentSetting.max_val !== undefined ? this.currentSetting.max_val : 100
        
        if (newValue >= min && newValue <= max) {
          this.editValue = newValue
        }
      }
    },

    // 格式化描述文本（处理HTML标签）
    formatDescription(desc) {
      if (!desc) return ''
      // 将 <br> 转换为换行，其他HTML标签转义
      return desc
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>')
    },

    // 保存设置
    async saveSetting() {
      if (!this.settingsAPI || !this.currentSetting) return

      uni.showLoading({
        title: '保存中...'
      })

      try {
        await this.settingsAPI.saveSetting(this.currentSetting.key, this.editValue)
        this.settings[this.currentSetting.key] = this.editValue
        this.showEditDialog = false
        
        uni.showToast({
          title: '保存成功',
          icon: 'success'
        })
      } catch (error) {
        console.error('保存设置失败:', error)
        uni.showToast({
          title: '保存失败',
          icon: 'none'
        })
      } finally {
        uni.hideLoading()
      }
    },

    // 取消编辑
    cancelEdit() {
      this.showEditDialog = false
      this.currentSetting = null
      this.editValue = null
    },

    // 重启设备
    async handleReboot() {
      if (!this.deviceAPI) return

      uni.showModal({
        title: '确认重启',
        content: '确定要重启设备吗？重启后需要重新连接。',
        confirmText: '重启',
        cancelText: '取消',
        confirmColor: '#f56565',
        success: async (res) => {
          if (res.confirm) {
            uni.showLoading({
              title: '重启中...'
            })

            try {
              await this.deviceAPI.reboot()
              uni.showToast({
                title: '重启命令已发送',
                icon: 'success'
              })
              
              setTimeout(() => {
                uni.navigateBack()
              }, 2000)
            } catch (error) {
              console.error('重启设备失败:', error)
              uni.showToast({
                title: '重启失败',
                icon: 'none'
              })
            } finally {
              uni.hideLoading()
            }
          }
        }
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

.settings-content {
  flex: 1;
}

.loading-container {
  padding: 40px 20px;
  text-align: center;
}

.settings-list {
  padding: 20px;
}

.settings-group {
  margin-bottom: 24px;
  
  .group-header {
    margin-bottom: 12px;
    
    .group-title {
      font-size: 16px;
      font-weight: 600;
      color: #4299e1;
    }
  }
}

.setting-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  background-color: #2d3748;
  border-radius: 8px;
  margin-bottom: 8px;
  transition: background-color 0.2s;
  
  &:active {
    background-color: #4a5568;
  }
  
  .setting-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    
    .setting-label {
      font-size: 16px;
      font-weight: 500;
      color: #ffffff;
      margin-bottom: 4px;
    }
    
    .setting-desc {
      font-size: 12px;
      color: #a0aec0;
    }
  }
  
  .setting-value {
    display: flex;
    align-items: center;
    gap: 8px;
    
    .switch-indicator,
    .value-text {
      font-size: 14px;
      color: #4299e1;
      font-weight: 500;
    }
    
    .arrow {
      font-size: 20px;
      color: #a0aec0;
    }
  }
}

.action-btn {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  border-radius: 8px;
  border: none;
  font-size: 16px;
  font-weight: 500;
  background-color: #2d3748;
  color: #e2e8f0;
  
  &.danger-btn {
    background-color: rgba(245, 101, 101, 0.2);
    color: #f56565;
    
    &:active {
      background-color: rgba(245, 101, 101, 0.3);
    }
  }
  
  .btn-icon {
    font-size: 18px;
  }
  
  .btn-text {
    font-size: 16px;
  }
}

.edit-dialog {
  background-color: #2d3748;
  border-radius: 12px;
  padding: 24px;
  margin: 40px 20px;
  max-width: 400px;
  max-height: 80vh;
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
  
  .setting-desc-dialog {
    margin-bottom: 16px;
    padding: 12px;
    background-color: rgba(66, 153, 225, 0.1);
    border-radius: 8px;
    border-left: 3px solid #4299e1;
    
    .desc-text {
      font-size: 13px;
      color: #a0aec0;
      line-height: 1.6;
    }
  }
  
  .switch-container {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px;
    background-color: #1a202c;
    border-radius: 8px;
    
    .switch-label {
      font-size: 16px;
      color: #ffffff;
    }
  }
  
  .input-group {
    margin-bottom: 16px;
    
    .input-label {
      display: block;
      font-size: 14px;
      color: #a0aec0;
      margin-bottom: 8px;
    }
    
    .number-input-container {
      display: flex;
      align-items: center;
      gap: 8px;
      
      .number-input {
        flex: 1;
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
      
      .input-suffix {
        font-size: 14px;
        color: #a0aec0;
      }
    }
    
    .special-value-hint {
      margin-top: 8px;
      padding: 8px;
      background-color: rgba(66, 153, 225, 0.1);
      border-radius: 4px;
      
      .hint-text {
        font-size: 12px;
        color: #4299e1;
      }
    }
    
    .number-controls {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 16px;
      padding: 12px;
      background-color: #1a202c;
      border-radius: 8px;
      
      .number-btn {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        border: 1px solid #4a5568;
        background-color: #2d3748;
        color: #ffffff;
        font-size: 20px;
        font-weight: 500;
        display: flex;
        align-items: center;
        justify-content: center;
        
        &:not(:disabled):active {
          background-color: #4299e1;
        }
        
        &:disabled {
          opacity: 0.3;
          pointer-events: none;
        }
      }
      
      .number-display {
        flex: 1;
        text-align: center;
        font-size: 18px;
        font-weight: 500;
        color: #4299e1;
      }
    }
    
    .text-input {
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
    
    .input-unit {
      display: block;
      font-size: 12px;
      color: #a0aec0;
      margin-top: 4px;
    }
  }
  
  .select-group {
    .input-label {
      display: block;
      font-size: 14px;
      color: #a0aec0;
      margin-bottom: 8px;
    }
    
    .select-options {
      max-height: 300px;
      background-color: #1a202c;
      border-radius: 8px;
      border: 1px solid #4a5568;
    }
    
    .select-option {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 16px;
      border-bottom: 1px solid #4a5568;
      transition: background-color 0.2s;
      
      &:last-child {
        border-bottom: none;
      }
      
      &:active {
        background-color: #2d3748;
      }
      
      &.active {
        background-color: rgba(66, 153, 225, 0.2);
        
        .option-text {
          color: #4299e1;
          font-weight: 500;
        }
        
        .check-icon {
          color: #4299e1;
          font-weight: bold;
        }
      }
      
      .option-text {
        font-size: 16px;
        color: #e2e8f0;
      }
      
      .check-icon {
        font-size: 18px;
        color: #4299e1;
      }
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

