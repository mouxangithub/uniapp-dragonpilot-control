<template>
  <view class="model-selector-container">
    <view class="model-header">
      <text class="model-title">车型选择</text>
    </view>
    
    <!-- 搜索框 -->
    <view class="search-section">
      <uni-search-bar
        v-model="searchText"
        placeholder="搜索车型..."
        :focus="searchFocus"
        @input="onSearchInput"
        @clear="onSearchClear"
        @confirm="onSearchConfirm"
        bg-color="#2d3748"
        border-color="#4a5568"
      />
    </view>

    <!-- 当前选择的车型 -->
    <view class="current-model" @click="toggleDropdown">
      <view class="current-model-info">
        <text class="current-label">当前车型:</text>
        <text class="current-value">{{ selectedModel || '[AUTO]' }}</text>
      </view>
      <text class="change-btn">{{ dropdownOpen ? '收起' : '更改' }}</text>
    </view>

    <!-- 车型列表下拉框 -->
    <view v-if="dropdownOpen" class="model-dropdown">
      <scroll-view scroll-y class="model-list" :style="{ height: scrollHeight }">
        <!-- AUTO选项 -->
        <view 
          class="model-item auto-option"
          :class="{ active: selectedModel === '' }"
          @click="selectModel('')"
        >
          <text class="model-name">[AUTO] 自动检测</text>
        </view>

        <!-- 按品牌分组显示 -->
        <template v-for="(models, brand) in filteredModels" :key="brand">
          <view class="brand-section">
            <view class="brand-title">{{ brand }}</view>
            <view 
              v-for="model in models"
              :key="model"
              class="model-item"
              :class="{ active: model === selectedModel }"
              @click="selectModel(model)"
            >
              <text class="model-name">{{ model }}</text>
            </view>
          </view>
        </template>

        <!-- 无搜索结果 -->
        <view v-if="hasNoResults" class="no-results">
          <text>未找到匹配的车型</text>
        </view>
      </scroll-view>
    </view>

    <!-- 加载状态 -->
    <view v-if="loading" class="loading-container">
      <uni-load-more status="loading" />
    </view>
  </view>
</template>

<script>
import DeviceAPI from '@/api/device'

export default {
  name: 'ModelSelector',
  props: {
    deviceIP: {
      type: String,
      default: '192.168.1.100'
    }
  },
  data() {
    return {
      loading: false,
      dropdownOpen: false,
      searchFocus: false,
      searchText: '',
      selectedModel: '',
      modelList: {},
      filteredModels: {},
      scrollHeight: '400px'
    }
  },
  computed: {
    hasNoResults() {
      return this.searchText && 
             Object.keys(this.filteredModels).length === 0
    }
  },
  watch: {
    deviceIP: {
      handler(newIP) {
        if (newIP) {
          this.deviceAPI.setDeviceIP(newIP)
          this.loadModels()
        }
      },
      immediate: true
    }
  },
  created() {
    this.deviceAPI = new DeviceAPI(this.deviceIP)
    this.loadModels()
  },
  methods: {
    // 加载车型列表
    async loadModels() {
      if (this.loading) return
      
      this.loading = true
      try {
        const data = await this.deviceAPI.getModels()
        this.modelList = data.model_list || {}
        this.selectedModel = data.selected_model || ''
        this.filterModels()
      } catch (error) {
        console.error('加载车型列表失败:', error)
        uni.showToast({
          title: '加载车型失败',
          icon: 'none'
        })
        // 使用占位符数据
        this.modelList = { '未知品牌': ['未知车型'] }
        this.selectedModel = ''
        this.filterModels()
      } finally {
        this.loading = false
      }
    },

    // 切换下拉框
    toggleDropdown() {
      this.dropdownOpen = !this.dropdownOpen
      if (this.dropdownOpen) {
        this.searchFocus = true
        this.$nextTick(() => {
          this.calculateScrollHeight()
        })
      } else {
        this.searchText = ''
        this.filterModels()
      }
    },

    // 搜索输入
    onSearchInput(e) {
      this.searchText = e.value
      this.filterModels()
    },

    // 清除搜索
    onSearchClear() {
      this.searchText = ''
      this.filterModels()
    },

    // 搜索确认
    onSearchConfirm() {
      this.filterModels()
    },

    // 过滤车型
    filterModels() {
      if (!this.searchText.trim()) {
        this.filteredModels = { ...this.modelList }
        return
      }

      const searchTerm = this.searchText.toLowerCase()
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

      this.filteredModels = filtered
    },

    // 选择车型
    async selectModel(model) {
      if (model === this.selectedModel) {
        this.dropdownOpen = false
        return
      }

      uni.showLoading({
        title: '正在选择...'
      })

      try {
        await this.deviceAPI.selectModel(model)
        this.selectedModel = model
        this.dropdownOpen = false
        
        uni.showToast({
          title: '车型已更新',
          icon: 'success'
        })

        // 通知父组件
        this.$emit('model-selected', model)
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

    // 计算滚动高度
    calculateScrollHeight() {
      // 获取屏幕可用高度
      const systemInfo = uni.getSystemInfoSync()
      const screenHeight = systemInfo.windowHeight
      
      // 估算其他组件高度
      const headerHeight = 150
      const searchHeight = 60
      const currentModelHeight = 80
      const padding = 40
      
      const availableHeight = screenHeight - headerHeight - searchHeight - currentModelHeight - padding
      this.scrollHeight = Math.min(availableHeight, 600) + 'px'
    }
  }
}
</script>

<style lang="scss" scoped>
.model-selector-container {
  background-color: #1a202c;
  border-radius: 12px;
  margin: 16px;
  padding: 16px;
}

.model-header {
  margin-bottom: 16px;
  
  .model-title {
    font-size: 18px;
    font-weight: 600;
    color: #ffffff;
  }
}

.search-section {
  margin-bottom: 16px;
}

.current-model {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background-color: #2d3748;
  padding: 12px 16px;
  border-radius: 8px;
  margin-bottom: 16px;
  
  .current-model-info {
    display: flex;
    flex-direction: column;
    
    .current-label {
      font-size: 14px;
      color: #a0aec0;
      margin-bottom: 4px;
    }
    
    .current-value {
      font-size: 16px;
      font-weight: 500;
      color: #ffffff;
    }
  }
  
  .change-btn {
    font-size: 14px;
    color: #4299e1;
  }
}

.model-dropdown {
  background-color: #2d3748;
  border-radius: 8px;
  overflow: hidden;
}

.model-list {
  max-height: 600px;
}

.auto-option {
  background-color: #2d3748 !important;
  border-left: 3px solid #48bb78 !important;
  font-weight: 500 !important;
}

.brand-section {
  margin-bottom: 8px;
}

.brand-title {
  background-color: #4a5568;
  padding: 12px 16px;
  font-size: 14px;
  font-weight: 600;
  color: #4299e1;
  border-bottom: 1px solid #1a202c;
}

.model-item {
  display: flex;
  align-items: center;
  padding: 12px 16px 12px 32px;
  border-bottom: 1px solid #4a5568;
  transition: background-color 0.2s;
  
  &:hover {
    background-color: #4a5568;
  }
  
  &.active {
    background-color: #4299e1;
    border-left: 3px solid #4299e1;
  }
  
  .model-name {
    font-size: 16px;
    color: #e2e8f0;
    
    .active & {
      color: #ffffff;
    }
  }
}

.no-results {
  padding: 20px;
  text-align: center;
  
  text {
    font-size: 14px;
    color: #a0aec0;
    font-style: italic;
  }
}

.loading-container {
  padding: 20px;
  text-align: center;
}
</style>