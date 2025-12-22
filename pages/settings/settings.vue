<template>
  <view class="container">
    <!-- 设备信息栏 -->
    <view class="status-bar">
      <view class="device-info">
        <text class="device-name">Op设备</text>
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
        <!-- 车型选择 -->
        <view class="settings-group">
          <view class="group-header">
            <text class="group-title">车型选择</text>
          </view>
          
          <view class="setting-item model-selector-item" @click="openModelSelector">
            <view class="setting-info">
              <text class="setting-label">车辆型号</text>
              <text class="setting-desc">选择您的车辆型号或使用AUTO自动检测</text>
            </view>
            <view class="setting-value-full">
              <view class="value-container">
                <text class="value-text">{{ selectedModel || '[AUTO]' }}</text>
                <text class="arrow">›</text>
              </view>
            </view>
          </view>
        </view>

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
            :class="{ 'local-setting': item.storage === 'local', 'dependent': item.dependsOn && !getSettingValue(item.dependsOn) }"
            :style="{ display: item.dependsOn && !getSettingValue(item.dependsOn) ? 'none' : 'flex' }"
            @click="item.type !== 'switch' && item.type !== 'number' && item.type !== 'select' ? handleSettingClick(item) : null"
          >
            <view class="setting-info">
              <text class="setting-label">{{ item.label || item.key }}</text>
              <text class="setting-desc" v-html="formatDescription(item.desc)"></text>
            </view>
            <view class="setting-value">
              <switch 
                v-if="item.type === 'switch'"
                :checked="getSettingValue(item.key) || false"
                @change="onSwitchChange(item.key, $event)"
                color="#4299e1"
                class="setting-switch"
              />
              <view v-else-if="item.type === 'number'" class="stepper" @click.stop>
                <button 
                  class="stepper-btn"
                  :disabled="getSettingValue(item.key) <= (item.min_val || 0)"
                  @click="adjustNumberInline(item, -(item.step || 1))"
                >
                  −
                </button>
                <text class="stepper-value">
                  {{ formatSettingValue(item.key, getSettingValue(item.key), item) }}
                </text>
                <button 
                  class="stepper-btn"
                  :disabled="getSettingValue(item.key) >= (item.max_val || 100)"
                  @click="adjustNumberInline(item, item.step || 1)"
                >
                  +
                </button>
              </view>
              <view v-else-if="item.type === 'select'" class="stepper" @click.stop>
                <button 
                  class="stepper-btn"
                  :disabled="getSettingValue(item.key) <= 0"
                  @click="selectOptionInline(item, -1)"
                >
                  &lt;
                </button>
                <text class="stepper-value">
                  {{ formatSettingValue(item.key, getSettingValue(item.key), item) }}
                </text>
                <button 
                  class="stepper-btn"
                  :disabled="getSettingValue(item.key) >= ((item.options && item.options.length - 1) || 0)"
                  @click="selectOptionInline(item, 1)"
                >
                  &gt;
                </button>
              </view>
              <view v-else class="value-container" @click.stop="handleSettingClick(item)">
                <text class="value-text">
                  {{ formatSettingValue(item.key, getSettingValue(item.key), item) }}
                </text>
                <text class="arrow">›</text>
              </view>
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
            <text class="btn-text">重启设备</text>
          </button>
        </view>
      </view>
    </scroll-view>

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
    
    <!-- 自定义TabBar -->
    <CustomTabbar />
  </view>
</template>

<script>
import SettingsAPI from '@/api/settings'
import DeviceAPI from '@/api/device'

export default {
  name: 'Settings',
  components: {
    CustomTabbar: () => import('@/components/custom-tabbar/custom-tabbar.vue')
  },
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
      deviceAPI: null,
      // 车型选择相关
      showModelSelector: false,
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
        // 加载本地设置
        const localSettings = this.loadLocalSettings()
        
        // 获取远程设置配置
        const config = await this.settingsAPI.getConfig().catch(() => null)
        
        if (config && config.settings) {
          // 解析返回的数据结构
          this.settingsGroups = this.parseSettingsMeta(config.settings)
          
          // 从设置项中提取当前值到 settings 对象
          this.extractSettingsValues(config.settings)
          
          // 添加本地设置组
          this.settingsGroups.unshift({
            name: '视觉',
            items: [
              {
                key: 'HudModeEnabled',
                label: '平视显示器 (HUD) 模式',
                desc: '镜像显示以便风挡玻璃投影。',
                type: 'switch',
                current_value: localSettings.HudModeEnabled || false,
                storage: 'local'
              },
              {
                key: 'ShowVideoInHud',
                label: '显示视频',
                desc: '在HUD模式下显示或隐藏视频流。',
                type: 'switch',
                current_value: localSettings.ShowVideoInHud !== false,
                storage: 'local',
                dependsOn: 'HudModeEnabled'
              }
            ]
          })
        } else {
          // 如果没有远程设置，只显示本地设置
          this.settingsGroups = [{
            name: '视觉',
            items: [
              {
                key: 'HudModeEnabled',
                label: '平视显示器 (HUD) 模式',
                desc: '镜像显示以便风挡玻璃投影。',
                type: 'switch',
                current_value: localSettings.HudModeEnabled || false,
                storage: 'local'
              },
              {
                key: 'ShowVideoInHud',
                label: '显示视频',
                desc: '在HUD模式下显示或隐藏视频流。',
                type: 'switch',
                current_value: localSettings.ShowVideoInHud !== false,
                storage: 'local',
                dependsOn: 'HudModeEnabled'
              }
            ]
          }]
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
      
      // 加载车型列表（在设置加载完成后）
      if (this.deviceAPI) {
        this.loadModels()
      }
    },

    // 加载本地设置
    loadLocalSettings() {
      try {
        return this.settingsAPI ? this.settingsAPI.getLocalSettings() : {}
      } catch (error) {
        console.error('加载本地设置失败:', error)
        return {}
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
      if (item && item.type === 'select' && item.options) {
        // 查找匹配的选项
        const option = item.options.find(opt => {
          const optValue = opt.value !== undefined ? opt.value : opt
          return optValue === value
        })
        if (option) {
          return option.label || option
        }
        // 如果options是数组，直接使用索引
        if (Array.isArray(item.options) && typeof value === 'number' && item.options[value] !== undefined) {
          const opt = item.options[value]
          return typeof opt === 'string' ? opt : (opt.label || opt)
        }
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

      // 显示编辑弹窗
      this.showEditDialog = true
    },

    // Switch组件变化事件
    onSwitchChange(key, event) {
      if (!this.settingsAPI) {
        console.warn('SettingsAPI not initialized')
        return
      }

      // 获取新值，兼容不同的事件格式
      let newValue
      if (event && event.detail && event.detail.value !== undefined) {
        newValue = event.detail.value
      } else if (typeof event === 'boolean') {
        newValue = event
      } else {
        console.error('Invalid switch event format:', event)
        return
      }

      console.log(`Switch changed: ${key} = ${newValue}`)

      // 检查是否为本地设置
      const settingItem = this.findSettingItem(key)
      if (settingItem && settingItem.storage === 'local') {
        // 保存到本地
        this.settingsAPI.updateLocalSetting(key, newValue)
        this.settings[key] = newValue
        
        // 更新设置项的值
        settingItem.current_value = newValue
        
        // 处理依赖关系
        if (key === 'HudModeEnabled') {
          this.updateDependentSettings('HudModeEnabled', newValue)
        }
        
        return
      }

      // 远程设置
      this.saveSwitchSetting(key, newValue, settingItem)
    },

    // 保存开关设置（远程）
    async saveSwitchSetting(key, newValue, settingItem) {
      console.log(`Saving switch setting: ${key} = ${newValue}`)
      
      try {
        await this.settingsAPI.saveSetting(key, newValue)
        console.log(`Successfully saved: ${key} = ${newValue}`)
        
        this.settings[key] = newValue
        
        // 更新设置项的值
        if (settingItem) {
          settingItem.current_value = newValue
        }
      } catch (error) {
        console.error('保存设置失败:', error)
        // 恢复原值
        const currentValue = this.getSettingValue(key)
        this.settings[key] = currentValue
        if (settingItem) {
          settingItem.current_value = currentValue
        }
        uni.showToast({
          title: '保存失败',
          icon: 'none'
        })
      }
    },

    // 查找设置项
    findSettingItem(key) {
      for (const group of this.settingsGroups) {
        const item = group.items.find(i => i.key === key)
        if (item) return item
      }
      return null
    },

    // 更新依赖设置
    updateDependentSettings(key, value) {
      for (const group of this.settingsGroups) {
        group.items.forEach(item => {
          if (item.dependsOn === key) {
            // 根据依赖关系显示/隐藏
            // 这里可以添加UI更新逻辑
          }
        })
      }
    },

    // 对话框中的开关变化
    onDialogSwitchChange(e) {
      this.editValue = e.detail.value
    },

    // 选择选项（内联，立即保存）
    async selectOptionInline(item, step) {
      if (!this.settingsAPI || !item) return

      const currentValue = this.getSettingValue(item.key)
      if (currentValue === null || currentValue === undefined) return

      // step是-1或1，表示向左或向右移动
      const newIndex = Number(currentValue) + step
      const minIndex = 0
      const maxIndex = item.options ? item.options.length - 1 : 0
      
      if (newIndex < minIndex || newIndex > maxIndex) return

      // 检查是否为本地设置
      if (item.storage === 'local') {
        // 保存到本地
        this.settingsAPI.updateLocalSetting(item.key, newIndex)
        this.settings[item.key] = newIndex
        item.current_value = newIndex
        return
      }

      // 远程设置
      try {
        await this.settingsAPI.saveSetting(item.key, newIndex)
        this.settings[item.key] = newIndex
        item.current_value = newIndex
      } catch (error) {
        console.error('保存设置失败:', error)
        uni.showToast({
          title: '保存失败',
          icon: 'none'
        })
      }
    },

    // 选择选项（在对话框中，立即保存并关闭）
    async selectOption(value) {
      this.editValue = value
      
      // 立即保存
      if (!this.settingsAPI || !this.currentSetting) return

      // 检查是否为本地设置
      if (this.currentSetting.storage === 'local') {
        // 保存到本地
        this.settingsAPI.updateLocalSetting(this.currentSetting.key, value)
        this.settings[this.currentSetting.key] = value
        this.currentSetting.current_value = value
        this.showEditDialog = false
        return
      }

      // 远程设置
      uni.showLoading({
        title: '保存中...'
      })

      try {
        await this.settingsAPI.saveSetting(this.currentSetting.key, value)
        this.settings[this.currentSetting.key] = value
        this.currentSetting.current_value = value
        this.showEditDialog = false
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

    // 调整数字（在列表中直接调整）
    async adjustNumberInline(item, step) {
      if (!this.settingsAPI || !item) return

      const currentValue = this.getSettingValue(item.key)
      if (currentValue === null || currentValue === undefined) return

      const newValue = Number(currentValue) + step
      const min = item.min_val !== undefined ? item.min_val : 0
      const max = item.max_val !== undefined ? item.max_val : 100
      
      if (newValue < min || newValue > max) return

      // 检查是否为本地设置
      if (item.storage === 'local') {
        // 保存到本地
        this.settingsAPI.updateLocalSetting(item.key, newValue)
        this.settings[item.key] = newValue
        item.current_value = newValue
        return
      }

      // 远程设置
      try {
        await this.settingsAPI.saveSetting(item.key, newValue)
        this.settings[item.key] = newValue
        item.current_value = newValue
      } catch (error) {
        console.error('保存设置失败:', error)
        uni.showToast({
          title: '保存失败',
          icon: 'none'
        })
      }
    },

    // 调整数字（在对话框中调整）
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

    // 文本输入失去焦点时自动保存
    async handleTextBlur() {
      // 延迟一下，避免与点击保存按钮冲突
      setTimeout(() => {
        if (this.showEditDialog && this.currentSetting?.type === 'text') {
          this.saveSetting()
        }
      }, 200)
    },

    // 文本输入确认时自动保存
    handleTextConfirm() {
      if (this.showEditDialog && this.currentSetting?.type === 'text') {
        this.saveSetting()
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

      // 检查是否为本地设置
      if (this.currentSetting.storage === 'local') {
        // 保存到本地
        this.settingsAPI.updateLocalSetting(this.currentSetting.key, this.editValue)
        this.settings[this.currentSetting.key] = this.editValue
        
        // 更新设置项的值
        this.currentSetting.current_value = this.editValue
        
        this.showEditDialog = false
        return
      }

      // 远程设置
      uni.showLoading({
        title: '保存中...'
      })

      try {
        await this.settingsAPI.saveSetting(this.currentSetting.key, this.editValue)
        this.settings[this.currentSetting.key] = this.editValue
        
        // 更新设置项的值
        this.currentSetting.current_value = this.editValue
        
        this.showEditDialog = false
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
  padding-bottom: calc(60px + env(safe-area-inset-bottom)); // 为TabBar留出空间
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
  min-height: 64px; // 确保有足够的高度
  
  &:active {
    background-color: #4a5568;
  }
  
  &.local-setting {
    border-left: 3px solid #48bb78;
  }
  
  &.dependent {
    opacity: 0.5;
  }
  
  // 车型选择项特殊布局：value值单独一行
  &.model-selector-item {
    flex-direction: column;
    align-items: stretch;
    
    .setting-info {
      margin-right: 0;
      margin-bottom: 12px;
    }
    
    .setting-value-full {
      width: 100%;
      display: flex;
      justify-content: flex-end;
      align-items: center;
      padding-top: 12px;
      border-top: 1px solid rgba(74, 85, 104, 0.3);
      
      .value-container {
        width: 100%;
        display: flex;
        justify-content: center;
        align-items: center;
        position: relative;
        
        .value-text {
          font-size: 16px;
          color: #ffffff;
          font-weight: 500;
          text-align: center;
          flex: 1;
        }
        
        .arrow {
          position: absolute;
          right: 0;
          font-size: 20px;
          color: #ffffff;
        }
      }
    }
  }
  
  .setting-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-width: 0; // 允许flex子元素收缩
    margin-right: 12px; // 与右侧内容保持间距
    overflow: hidden; // 防止内容溢出
    
    .setting-label {
      font-size: 16px;
      font-weight: 500;
      color: #ffffff;
      margin-bottom: 6px;
      line-height: 1.4;
      word-break: break-word; // 允许长文本换行
      overflow-wrap: break-word; // 兼容性更好的换行
    }
    
    .setting-desc {
      font-size: 13px;
      color: #a0aec0;
      line-height: 1.5;
      word-break: break-word; // 允许长文本换行
      overflow-wrap: break-word; // 兼容性更好的换行
      display: -webkit-box;
      -webkit-line-clamp: 2; // 最多显示2行
      line-clamp: 2; // 标准属性
      -webkit-box-orient: vertical;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
  
  .setting-value {
    display: flex;
    align-items: center;
    gap: 8px;
    
    .setting-switch {
      transform: scale(0.9);
    }
    
    .stepper {
      display: flex;
      align-items: center;
      gap: 10px;
      
      .stepper-btn {
        background-color: #4a5568;
        border: none;
        color: #e2e8f0;
        width: 30px;
        height: 30px;
        border-radius: 50%;
        font-size: 1.2rem;
        cursor: pointer;
        line-height: 30px;
        text-align: center;
        padding: 0;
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
      
      .stepper-value {
        font-weight: 500;
        min-width: 40px;
        text-align: center;
        color: #4299e1;
        font-size: 14px;
      }
    }
    
    .btn-group {
      display: flex;
      align-items: center;
      gap: 0;
      
      .btn-group-btn {
        background-color: #4a5568;
        border: 1px solid #4a5568;
        color: #a0aec0;
        padding: 8px 16px;
        cursor: pointer;
        transition: background-color 0.2s;
        font-size: 14px;
        white-space: nowrap;
        
        &:first-child {
          border-radius: 8px 0 0 8px;
        }
        
        &:last-child {
          border-radius: 0 8px 8px 0;
        }
        
        &:not(:last-child) {
          border-right: none;
        }
        
        &:active {
          background-color: #4299e1;
          color: #ffffff;
        }
        
        &.active {
          background-color: #4299e1;
          color: #ffffff;
        }
      }
    }
    
    .value-container {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    
    .value-text {
      font-size: 15px;
      color: #e2e8f0;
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
  touch-action: none; // 阻止默认触摸行为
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
      letter-spacing: 0.5px;
      text-transform: uppercase;
      position: sticky;
      top: 0;
      z-index: 10;
      border-bottom: 1px solid rgba(74, 85, 104, 0.3);
    }
  }
  
  .no-results-popup {
    padding: 60px 20px;
    text-align: center;
    
    .no-results-icon {
      font-size: 48px;
      display: block;
      margin-bottom: 16px;
      opacity: 0.5;
    }
    
    .no-results-text {
      display: block;
      font-size: 16px;
      color: #a0aec0;
      margin-bottom: 8px;
      font-weight: 500;
    }
    
    .no-results-hint {
      display: block;
      font-size: 14px;
      color: #718096;
    }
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
      
      .number-controls {
        display: flex;
        flex-direction: column;
        gap: 4px;
        
        .number-btn {
          width: 36px;
          height: 36px;
          border-radius: 6px;
          border: 1px solid #4a5568;
          background-color: #2d3748;
          color: #ffffff;
          font-size: 18px;
          font-weight: 500;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0;
          
          &:not(:disabled):active {
            background-color: #4299e1;
          }
          
          &:disabled {
            opacity: 0.3;
            pointer-events: none;
          }
        }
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


