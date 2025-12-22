<template>
  <view class="settings-dialog-container">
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

    <!-- 文本编辑对话框 -->
    <view v-if="showEditDialog" class="edit-dialog-overlay" @click="cancelEdit" @touchmove.prevent>
      <view class="edit-dialog" @click.stop>
        <view class="edit-header">
          <text class="edit-title">{{ currentSetting?.label || currentSetting?.key }}</text>
          <view class="close-btn" @click="cancelEdit">
            <text class="close-icon">✕</text>
          </view>
        </view>
        <view class="edit-body">
          <input
            v-model="editValue"
            class="edit-input"
            type="text"
            :placeholder="currentSetting?.desc"
            @confirm="handleTextConfirm"
            @blur="handleTextConfirm"
          />
        </view>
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
        
        <!-- 标题栏 -->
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
  </view>
</template>

<script>
import SettingsAPI from '@/api/settings'
import DeviceAPI from '@/api/device'

export default {
  name: 'SettingsDialog',
  props: {
    deviceIP: {
      type: String,
      required: true
    }
  },
  data() {
    return {
      loading: false,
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
    hasNoModelResults() {
      return this.modelSearchText && 
             Object.keys(this.filteredModelList).length === 0
    }
  },
  watch: {
    deviceIP: {
      handler() {
        this.initAPIs()
        this.loadSettings()
      },
      immediate: true
    }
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

        // 加载车型列表
        await this.loadModels()
      } catch (error) {
        console.error('加载设置失败:', error)
        uni.showToast({
          title: '加载设置失败',
          icon: 'none'
        })
      } finally {
        this.loading = false
      }
    },

    // 加载本地设置
    loadLocalSettings() {
      try {
        const settings = uni.getStorageSync('dragonpilot_local_settings')
        return settings || {}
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
            min_val: item.min_val,
            max_val: item.max_val,
            step: item.step || 1,
            suffix: item.suffix || '',
            special_value_text: item.special_value_text,
            options: item.options,
            current_value: item.current_value,
            condition: item.condition,
            default: item.default
          }
        }).filter(item => true)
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

    // 获取设置值
    getSettingValue(key) {
      const setting = this.findSettingItem(key)
      if (setting) {
        return setting.current_value !== undefined ? setting.current_value : setting.default
      }
      return this.settings[key]
    },

    // 查找设置项
    findSettingItem(key) {
      for (const group of this.settingsGroups) {
        const item = group.items.find(item => item.key === key)
        if (item) return item
      }
      return null
    },

    // 格式化设置值显示
    formatSettingValue(key, value, item) {
      if (value === undefined || value === null) {
        return item?.default || '未设置'
      }

      if (item?.type === 'select' && item?.options) {
        const index = parseInt(value)
        if (index >= 0 && index < item.options.length) {
          return item.options[index]
        }
        return value
      }

      if (item?.special_value_text && item.special_value_text[value] !== undefined) {
        return item.special_value_text[value]
      }

      const suffix = item?.suffix || ''
      return value + suffix
    },

    // 处理设置项点击
    handleSettingClick(item) {
      if (item.type === 'text') {
        this.currentSetting = item
        this.editValue = this.getSettingValue(item.key) || ''
        this.showEditDialog = true
      }
    },

    // Switch 变化
    onSwitchChange(key, event) {
      const value = event.detail.value
      const item = this.findSettingItem(key)
      if (!item) return

      if (item.storage === 'local') {
        this.settingsAPI.updateLocalSetting(key, value)
        this.settings[key] = value
        item.current_value = value
      } else {
        this.saveSettingValue(key, value, item)
      }
    },

    // 内联调整数字
    adjustNumberInline(item, delta) {
      const currentValue = this.getSettingValue(item.key) || 0
      const newValue = Math.max(
        item.min_val || 0,
        Math.min(item.max_val || 100, currentValue + delta)
      )
      
      if (item.storage === 'local') {
        this.settingsAPI.updateLocalSetting(item.key, newValue)
        this.settings[item.key] = newValue
        item.current_value = newValue
      } else {
        this.saveSettingValue(item.key, newValue, item)
      }
    },

    // 内联选择选项
    selectOptionInline(item, delta) {
      const currentValue = this.getSettingValue(item.key) || 0
      const maxIndex = (item.options && item.options.length - 1) || 0
      const newValue = Math.max(0, Math.min(maxIndex, currentValue + delta))
      
      this.saveSettingValue(item.key, newValue, item)
    },

    // 保存设置值
    async saveSettingValue(key, value, item) {
      if (!this.settingsAPI) return

      uni.showLoading({ title: '保存中...' })
      try {
        await this.settingsAPI.saveSetting(key, value)
        this.settings[key] = value
        if (item) {
          item.current_value = value
        }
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

    // 文本输入确认时自动保存
    handleTextConfirm() {
      if (this.showEditDialog && this.currentSetting?.type === 'text') {
        this.saveSetting()
      }
    },

    // 格式化描述文本
    formatDescription(desc) {
      if (!desc) return ''
      return desc
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>')
    },

    // 保存设置
    async saveSetting() {
      if (!this.settingsAPI || !this.currentSetting) return

      if (this.currentSetting.storage === 'local') {
        this.settingsAPI.updateLocalSetting(this.currentSetting.key, this.editValue)
        this.settings[this.currentSetting.key] = this.editValue
        this.currentSetting.current_value = this.editValue
        this.showEditDialog = false
        return
      }

      uni.showLoading({ title: '保存中...' })
      try {
        await this.settingsAPI.saveSetting(this.currentSetting.key, this.editValue)
        this.settings[this.currentSetting.key] = this.editValue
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

    // 重启设备
    async handleReboot() {
      if (!this.deviceAPI) return

      uni.showModal({
        title: '确认重启',
        content: '确定要重启设备吗？',
        success: async (res) => {
          if (res.confirm) {
            try {
              await this.deviceAPI.reboot()
              uni.showToast({
                title: '重启命令已发送',
                icon: 'success'
              })
            } catch (error) {
              console.error('重启失败:', error)
              uni.showToast({
                title: '重启失败',
                icon: 'none'
              })
            }
          }
        }
      })
    },

    // 打开车型选择器
    openModelSelector() {
      if (Object.keys(this.modelList).length === 0) {
        this.loadModels()
      } else {
        this.modelSearchText = ''
        this.filterModelList()
      }
      this.showModelSelector = true
    },

    // 关闭车型选择器
    closeModelSelector() {
      this.showModelSelector = false
      this.modelSearchText = ''
      this.filterModelList()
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
        if (data.selected_model !== undefined && data.selected_model !== null) {
          this.selectedModel = data.selected_model
        }
        this.filterModelList()
      } catch (error) {
        console.error('加载车型列表失败:', error)
        this.modelList = {}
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
    },

    // 清空搜索
    clearSearch() {
      this.modelSearchText = ''
      this.filterModelList()
    },

    // 选择车型
    async selectModel(model) {
      if (!this.deviceAPI) return

      uni.showLoading({ title: '正在选择...' })
      try {
        await this.deviceAPI.setModel(model)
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
      if (deltaY > 0) {
        this.dragCurrentY = deltaY
      }
    },

    // 拖动结束
    onDragEnd() {
      if (!this.isDragging || !this.showModelSelector) return
      this.isDragging = false
      
      if (this.dragCurrentY > 80) {
        this.closeModelSelector()
      } else {
        this.dragCurrentY = 0
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.settings-dialog-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: #1a202c;
}

.settings-content {
  flex: 1;
  height: 0;
  min-height: 0;
}

.settings-list {
  padding: 16px 0;
}

.settings-group {
  margin-bottom: 24px;
  
  .group-header {
    padding: 0 20px 12px;
    
    .group-title {
      font-size: 14px;
      font-weight: 600;
      color: #4299e1;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
  }
}

.setting-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 20px;
  border-bottom: 1px solid rgba(45, 55, 72, 0.5);
  transition: background-color 0.15s;
  
  &:active {
    background-color: rgba(66, 153, 225, 0.1);
  }
  
  &.local-setting {
    background-color: rgba(66, 153, 225, 0.05);
  }
  
  .setting-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 4px;
    
    .setting-label {
      font-size: 15px;
      color: #e2e8f0;
      font-weight: 500;
    }
    
    .setting-desc {
      font-size: 13px;
      color: #a0aec0;
      line-height: 1.4;
    }
  }
  
  .setting-value {
    display: flex;
    align-items: center;
    
    .value-container {
      display: flex;
      align-items: center;
      gap: 8px;
      
      .value-text {
        font-size: 15px;
        color: #e2e8f0;
      }
      
      .arrow {
        font-size: 18px;
        color: #718096;
      }
    }
    
    .stepper {
      display: flex;
      align-items: center;
      gap: 12px;
      
      .stepper-btn {
        width: 32px;
        height: 32px;
        display: flex;
        align-items: center;
        justify-content: center;
        background-color: #2d3748;
        color: #e2e8f0;
        border: none;
        border-radius: 8px;
        font-size: 18px;
        
        &:disabled {
          opacity: 0.5;
        }
        
        &:not(:disabled):active {
          background-color: #4299e1;
        }
      }
      
      .stepper-value {
        min-width: 60px;
        text-align: center;
        font-size: 15px;
        color: #e2e8f0;
      }
    }
    
    .setting-switch {
      transform: scale(0.9);
    }
  }
  
  &.model-selector-item {
    .setting-value-full {
      .value-container {
        .value-text {
          color: #ffffff;
        }
        
        .arrow {
          color: #ffffff;
        }
      }
    }
  }
}

.action-btn {
  width: 100%;
  padding: 14px 20px;
  margin: 0 20px;
  background-color: #4299e1;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: 15px;
  font-weight: 500;
  
  &.danger-btn {
    background-color: #f56565;
    
    &:active {
      background-color: #e53e3e;
    }
  }
  
  &:active {
    background-color: #3182ce;
  }
  
  .btn-text {
    color: #ffffff;
  }
}

.loading-container {
  display: flex;
  justify-content: center;
  padding: 40px 0;
}

// 编辑对话框
.edit-dialog-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.6);
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.edit-dialog {
  width: 80%;
  max-width: 400px;
  background-color: #2d3748;
  border-radius: 12px;
  overflow: hidden;
  
  .edit-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    border-bottom: 1px solid rgba(74, 85, 104, 0.3);
    
    .edit-title {
      font-size: 16px;
      font-weight: 600;
      color: #ffffff;
    }
    
    .close-btn {
      width: 32px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 16px;
      
      &:active {
        background-color: rgba(74, 85, 104, 0.3);
      }
      
      .close-icon {
        font-size: 20px;
        color: #a0aec0;
      }
    }
  }
  
  .edit-body {
    padding: 20px;
    
    .edit-input {
      width: 100%;
      padding: 12px;
      background-color: #1a202c;
      border: 1px solid #4a5568;
      border-radius: 8px;
      color: #e2e8f0;
      font-size: 15px;
    }
  }
}

// 车型选择弹窗样式（复用 settings 页面的样式）
.model-popup-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.6);
  z-index: 2000;
  display: flex;
  align-items: flex-end;
}

.model-selector-popup {
  width: 100%;
  max-height: 85vh;
  background-color: #1a202c;
  border-radius: 16px 16px 0 0;
  display: flex;
  flex-direction: column;
  animation: slideUp 0.3s;
  transition: transform 0.2s;
  
  .popup-handle {
    width: 40px;
    height: 4px;
    background-color: #4a5568;
    border-radius: 2px;
    margin: 8px auto 4px;
  }
  
  .popup-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 20px;
    border-bottom: 1px solid rgba(74, 85, 104, 0.3);
    
    .popup-title {
      font-size: 16px;
      font-weight: 600;
      color: #ffffff;
    }
    
    .close-btn {
      width: 32px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 16px;
      
      &:active {
        background-color: rgba(74, 85, 104, 0.3);
      }
      
      .close-icon {
        font-size: 20px;
        color: #a0aec0;
      }
    }
  }
  
  .search-section {
    padding: 12px 20px;
    border-bottom: 1px solid rgba(74, 85, 104, 0.3);
    
    .search-wrapper {
      display: flex;
      align-items: center;
      padding: 10px 12px;
      background-color: #2d3748;
      border-radius: 8px;
      
      .search-icon {
        font-size: 16px;
        margin-right: 8px;
      }
      
      .search-input {
        flex: 1;
        font-size: 15px;
        color: #e2e8f0;
        background-color: transparent;
        border: none;
      }
      
      .search-clear {
        width: 24px;
        height: 24px;
        display: flex;
        align-items: center;
        justify-content: center;
        background-color: #4a5568;
        border-radius: 12px;
        font-size: 12px;
        color: #a0aec0;
      }
    }
  }
  
  .model-list-popup {
    flex: 1;
    max-height: calc(85vh - 140px);
  }
  
  .model-item-popup {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 20px;
    min-height: 56px;
    border-bottom: 1px solid rgba(45, 55, 72, 0.5);
    transition: background-color 0.15s;
    
    &:active {
      background-color: rgba(66, 153, 225, 0.1);
    }
    
    &.active {
      background-color: rgba(66, 153, 225, 0.1);
    }
    
    .model-item-content {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 4px;
      
      .model-name {
        font-size: 15px;
        color: #e2e8f0;
        font-weight: 500;
      }
      
      .model-desc {
        font-size: 13px;
        color: #a0aec0;
        line-height: 1.4;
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
}

@keyframes slideUp {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}
</style>



