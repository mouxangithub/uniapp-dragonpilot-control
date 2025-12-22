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

    <!-- 路径导航栏 -->
    <view class="path-bar">
      <scroll-view scroll-x class="path-scroll">
        <view class="path-items">
          <view 
            v-for="(pathItem, index) in pathItems" 
            :key="index"
            class="path-item"
            @click="navigateToPath(index)"
          >
            <text class="path-name">{{ pathItem.name }}</text>
            <text v-if="index < pathItems.length - 1" class="path-separator">/</text>
          </view>
        </view>
      </scroll-view>
      <button class="refresh-btn" @click="loadFiles">
        <text class="refresh-icon">🔄</text>
      </button>
    </view>

    <!-- 文件列表 -->
    <scroll-view 
      scroll-y 
      class="files-content"
      @scrolltolower="loadMore"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <!-- 加载状态 -->
      <view v-if="loading && files.length === 0" class="loading-container">
        <uni-load-more status="loading" />
      </view>

      <!-- 文件列表 -->
      <view v-else-if="files.length > 0" class="files-list">
        <!-- 返回上级目录（类似web版本的..） -->
        <view 
          v-if="currentPath !== '/'" 
          class="file-item parent-item"
          @click="goBack"
        >
          <view class="file-icon">
            <text class="icon-text">⬆️</text>
          </view>
          <view class="file-info">
            <text class="file-name">.. (上级目录)</text>
            <text class="file-meta">返回上一级</text>
          </view>
        </view>

        <!-- 文件夹 -->
        <view 
          v-for="folder in folders"
          :key="folder.name"
          class="file-item folder-item"
          @click="enterFolder(folder.name)"
          @longpress="showFolderMenu(folder)"
        >
          <view class="file-icon">
            <text class="icon-text">📁</text>
          </view>
          <view class="file-info">
            <text class="file-name">{{ folder.name }}</text>
            <text class="file-meta">文件夹</text>
          </view>
          <view class="file-actions">
            <button class="action-icon-btn" @click.stop="showFolderMenu(folder)">
              <text class="action-icon">⋯</text>
            </button>
          </view>
        </view>

        <!-- 文件 -->
        <view 
          v-for="file in fileList"
          :key="file.name"
          class="file-item"
          :class="{ 'video-file': file.name.endsWith('.ts') }"
          @click="handleFileClick(file)"
          @longpress="showFileMenu(file)"
        >
          <view class="file-icon">
            <text class="icon-text">{{ getFileIcon(file.name) }}</text>
            <text v-if="file.name.endsWith('.ts')" class="play-icon">▶</text>
          </view>
          <view class="file-info">
            <text class="file-name">{{ file.name }}</text>
            <text class="file-meta">{{ formatFileSize(file.size) }} · {{ formatDate(file.mtime) }}</text>
          </view>
          <view class="file-actions">
            <button class="action-icon-btn" @click.stop="showFileMenu(file)">
              <text class="action-icon">⋯</text>
            </button>
          </view>
        </view>
      </view>

      <!-- 空状态 -->
      <view v-else class="empty-container">
        <text class="empty-icon">📂</text>
        <text class="empty-text">当前目录为空</text>
      </view>
    </scroll-view>

    <!-- 文件操作菜单 -->
    <view v-if="showFileMenu" class="menu-overlay" @click="closeFileMenu" @touchmove.prevent>
      <view class="menu-popup" @click.stop>
        <!-- 拖拽指示条 -->
        <view class="menu-handle"></view>
        <view class="menu-header">
          <text class="menu-title">{{ currentFile?.name }}</text>
          <view class="close-btn" @click="closeFileMenu">
            <text class="close-icon">✕</text>
          </view>
        </view>
        <view class="menu-items">
          <view class="menu-item" @click="downloadFile">
            <text class="menu-icon">⬇️</text>
            <text class="menu-text">下载文件</text>
          </view>
          <view class="menu-item danger" @click="deleteFile">
            <text class="menu-icon">🗑️</text>
            <text class="menu-text">删除文件</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 文件夹操作菜单 -->
    <view v-if="showFolderMenu" class="menu-overlay" @click="closeFolderMenu" @touchmove.prevent>
      <view class="menu-popup" @click.stop>
        <!-- 拖拽指示条 -->
        <view class="menu-handle"></view>
        <view class="menu-header">
          <text class="menu-title">{{ currentFolder?.name }}</text>
          <view class="close-btn" @click="closeFolderMenu">
            <text class="close-icon">✕</text>
          </view>
        </view>
        <view class="menu-items">
          <view class="menu-item danger" @click="deleteFolder">
            <text class="menu-icon">🗑️</text>
            <text class="menu-text">删除文件夹</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 底部操作栏 -->
    <view class="bottom-actions">
      <button class="action-btn" @click="handleUpload">
        <text class="btn-icon">📤</text>
        <text class="btn-text">上传</text>
      </button>
      <button class="action-btn" @click="handleCreateFolder">
        <text class="btn-icon">➕</text>
        <text class="btn-text">新建</text>
      </button>
    </view>
    
    <!-- 自定义TabBar -->
    <CustomTabbar />
  </view>
</template>

<script>
import FilesAPI from '@/api/files'

export default {
  name: 'Files',
  components: {
    CustomTabbar: () => import('@/components/custom-tabbar/custom-tabbar.vue')
  },
  data() {
    return {
      deviceIP: '',
      loading: false,
      refreshing: false,
      isConnected: false,
      currentPath: '/',
      files: [],
      showFileMenu: false,
      showFolderMenu: false,
      currentFile: null,
      currentFolder: null,
      filesAPI: null,
      uploading: false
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
    folders() {
      return this.files.filter(item => item.is_dir === true)
    },
    fileList() {
      return this.files.filter(item => item.is_dir !== true)
    },
    pathItems() {
      const paths = this.currentPath.split('/').filter(p => p)
      const items = [{ name: '根目录', path: '/' }]
      
      let currentPath = ''
      paths.forEach(path => {
        currentPath += '/' + path
        items.push({ name: path, path: currentPath })
      })
      
      return items
    }
  },
  onLoad(options) {
    if (options.deviceIP) {
      this.deviceIP = decodeURIComponent(options.deviceIP)
      this.initAPI()
      this.loadFiles()
    } else {
      try {
        const savedIP = uni.getStorageSync('dragonpilot_device_ip')
        if (savedIP) {
          this.deviceIP = savedIP
          this.initAPI()
          this.loadFiles()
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
    this.loadFiles()
  },
  methods: {
    // 初始化API
    initAPI() {
      if (this.deviceIP) {
        this.filesAPI = new FilesAPI(this.deviceIP)
      }
    },

    // 加载文件列表
    async loadFiles() {
      if (!this.filesAPI) return

      this.loading = true
      try {
        const data = await this.filesAPI.getFiles(this.currentPath)
        // 处理返回的数据结构
        if (data.files && Array.isArray(data.files)) {
          this.files = data.files
          // 更新当前路径
          if (data.path !== undefined) {
            this.currentPath = data.path || '/'
          }
        } else {
          this.files = []
        }
        this.isConnected = true
      } catch (error) {
        console.error('加载文件列表失败:', error)
        this.isConnected = false
        uni.showToast({
          title: '加载文件失败',
          icon: 'none'
        })
        this.files = []
      } finally {
        this.loading = false
        this.refreshing = false
        uni.stopPullDownRefresh()
      }
    },

    // 下拉刷新
    onRefresh() {
      this.refreshing = true
      this.loadFiles()
    },

    // 加载更多
    loadMore() {
      // 可以在这里实现分页加载
    },

    // 进入文件夹
    enterFolder(folderName) {
      if (this.currentPath === '/') {
        this.currentPath = '/' + folderName
      } else {
        this.currentPath = this.currentPath + '/' + folderName
      }
      this.loadFiles()
    },

    // 返回上级目录
    goBack() {
      if (this.currentPath === '/') return
      
      const paths = this.currentPath.split('/').filter(p => p)
      if (paths.length > 0) {
        paths.pop()
        this.currentPath = paths.length > 0 ? '/' + paths.join('/') : '/'
        this.loadFiles()
      }
    },

    // 导航到路径
    navigateToPath(index) {
      const targetPath = this.pathItems[index].path
      if (targetPath !== this.currentPath) {
        this.currentPath = targetPath
        this.loadFiles()
      }
    },

    // 获取文件图标
    getFileIcon(fileName) {
      const ext = fileName.split('.').pop()?.toLowerCase()
      const iconMap = {
        'jpg': '🖼️',
        'jpeg': '🖼️',
        'png': '🖼️',
        'gif': '🖼️',
        'mp4': '🎥',
        'avi': '🎥',
        'mov': '🎥',
        'mp3': '🎵',
        'wav': '🎵',
        'pdf': '📄',
        'txt': '📝',
        'log': '📝',
        'json': '📋',
        'zip': '📦',
        'rar': '📦'
      }
      return iconMap[ext] || '📄'
    },

    // 格式化文件大小
    formatFileSize(bytes) {
      if (!bytes) return '0 B'
      const k = 1024
      const sizes = ['B', 'KB', 'MB', 'GB']
      const i = Math.floor(Math.log(bytes) / Math.log(k))
      return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
    },

    // 格式化日期
    formatDate(dateString) {
      if (!dateString) return ''
      // 如果已经是格式化的字符串，直接返回
      if (typeof dateString === 'string' && dateString.includes('-')) {
        return dateString
      }
      // 如果是时间戳，转换为日期
      const date = new Date(dateString)
      return date.toLocaleDateString('zh-CN')
    },

    // 处理文件点击
    handleFileClick(file) {
      // 如果是.ts文件，打开播放器
      if (file.name.endsWith('.ts')) {
        this.playVideoFile(file)
      } else {
        this.showFileMenu(file)
      }
    },

    // 播放视频文件
    playVideoFile(file) {
      if (!this.filesAPI) return
      
      try {
        const filePath = this.currentPath === '/' 
          ? '/' + file.name 
          : this.currentPath + '/' + file.name
        const playerUrl = this.filesAPI.getPlayerUrl(filePath)
        
        // #ifdef MP-WEIXIN
        // 微信小程序使用web-view
        uni.navigateTo({
          url: `/pages/player/player?url=${encodeURIComponent(playerUrl)}`
        })
        // #endif
        
        // #ifdef APP-PLUS
        // APP使用内置浏览器
        plus.runtime.openURL(playerUrl)
        // #endif
        
        // #ifdef H5
        window.open(playerUrl, '_blank')
        // #endif
      } catch (error) {
        console.error('打开播放器失败:', error)
        uni.showToast({
          title: '打开播放器失败',
          icon: 'none'
        })
      }
    },

    // 显示文件菜单
    showFileMenu(file) {
      this.currentFile = file
      this.showFileMenu = true
      this.preventBodyScroll(true)
    },

    // 关闭文件菜单
    closeFileMenu() {
      this.showFileMenu = false
      this.currentFile = null
      this.preventBodyScroll(false)
    },

    // 显示文件夹菜单
    showFolderMenu(folder) {
      this.currentFolder = folder
      this.showFolderMenu = true
      this.preventBodyScroll(true)
    },

    // 关闭文件夹菜单
    closeFolderMenu() {
      this.showFolderMenu = false
      this.currentFolder = null
      this.preventBodyScroll(false)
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

    // 下载文件
    async downloadFile() {
      if (!this.currentFile || !this.filesAPI) return

      uni.showLoading({
        title: '准备下载...'
      })

      try {
        // 构建文件路径
        const filePath = this.currentPath === '/' 
          ? '/' + this.currentFile.name 
          : this.currentPath + '/' + this.currentFile.name
        const downloadUrl = await this.filesAPI.downloadFile(filePath)
        
        // #ifdef MP-WEIXIN
        // 微信小程序复制链接到剪贴板
        uni.setClipboardData({
          data: downloadUrl,
          success: () => {
            uni.showToast({
              title: '链接已复制',
              icon: 'success'
            })
          }
        })
        // #endif

        // #ifdef APP-PLUS
        uni.downloadFile({
          url: downloadUrl,
          success: (res) => {
            if (res.statusCode === 200) {
              uni.saveFile({
                tempFilePath: res.tempFilePath,
                success: () => {
                  uni.showToast({
                    title: '下载成功',
                    icon: 'success'
                  })
                }
              })
            }
          },
          fail: (error) => {
            console.error('下载失败:', error)
            uni.showToast({
              title: '下载失败',
              icon: 'none'
            })
          }
        })
        // #endif

        // #ifdef H5
        window.open(downloadUrl, '_blank')
        // #endif

        this.closeFileMenu()
      } catch (error) {
        console.error('下载文件失败:', error)
        uni.showToast({
          title: '下载失败',
          icon: 'none'
        })
      } finally {
        uni.hideLoading()
      }
    },

    // 删除文件
    async deleteFile() {
      if (!this.currentFile || !this.filesAPI) return

      uni.showModal({
        title: '确认删除',
        content: `确定要删除文件 "${this.currentFile.name}" 吗？`,
        confirmText: '删除',
        cancelText: '取消',
        confirmColor: '#f56565',
        success: async (res) => {
          if (res.confirm) {
            uni.showLoading({
              title: '删除中...'
            })

            try {
              const filePath = this.currentPath === '/' 
                ? '/' + this.currentFile.name 
                : this.currentPath + '/' + this.currentFile.name
              await this.filesAPI.deleteFile(filePath)
              uni.showToast({
                title: '删除成功',
                icon: 'success'
              })
              this.closeFileMenu()
              this.loadFiles()
            } catch (error) {
              console.error('删除文件失败:', error)
              uni.showToast({
                title: '删除失败',
                icon: 'none'
              })
            } finally {
              uni.hideLoading()
            }
          }
        }
      })
    },

    // 删除文件夹
    async deleteFolder() {
      if (!this.currentFolder || !this.filesAPI) return

      uni.showModal({
        title: '确认删除',
        content: `确定要删除文件夹 "${this.currentFolder.name}" 吗？`,
        confirmText: '删除',
        cancelText: '取消',
        confirmColor: '#f56565',
        success: async (res) => {
          if (res.confirm) {
            uni.showLoading({
              title: '删除中...'
            })

            try {
              const folderPath = this.currentPath === '/' 
                ? '/' + this.currentFolder.name 
                : this.currentPath + '/' + this.currentFolder.name
              await this.filesAPI.deleteFile(folderPath)
              uni.showToast({
                title: '删除成功',
                icon: 'success'
              })
              this.closeFolderMenu()
              this.loadFiles()
            } catch (error) {
              console.error('删除文件夹失败:', error)
              uni.showToast({
                title: '删除失败',
                icon: 'none'
              })
            } finally {
              uni.hideLoading()
            }
          }
        }
      })
    },

    // 处理上传
    handleUpload() {
      if (!this.filesAPI) return
      
      // 直接选择文件并上传
      uni.chooseFile({
        count: 1,
        success: async (res) => {
          const selectedFile = res.tempFiles[0]
          if (!selectedFile) return

          this.uploading = true
          uni.showLoading({
            title: '上传中...'
          })

          try {
            await this.filesAPI.uploadFile(selectedFile.path, this.currentPath)
            uni.showToast({
              title: '上传成功',
              icon: 'success'
            })
            this.loadFiles()
          } catch (error) {
            console.error('上传文件失败:', error)
            uni.showToast({
              title: '上传失败',
              icon: 'none'
            })
          } finally {
            this.uploading = false
            uni.hideLoading()
          }
        },
        fail: (error) => {
          console.error('选择文件失败:', error)
          uni.showToast({
            title: '选择文件失败',
            icon: 'none'
          })
        }
      })
    },

    // 处理创建文件夹
    handleCreateFolder() {
      if (!this.filesAPI) return
      
      // 使用uni.showModal的输入框
      uni.showModal({
        title: '新建文件夹',
        editable: true,
        placeholderText: '请输入文件夹名称',
        confirmText: '创建',
        cancelText: '取消',
        success: async (res) => {
          if (res.confirm && res.content && res.content.trim()) {
            const folderName = res.content.trim()
            
            uni.showLoading({
              title: '创建中...'
            })

            try {
              const folderPath = this.currentPath === '/' 
                ? '/' + folderName 
                : this.currentPath + '/' + folderName
              
              await this.filesAPI.createFolder(folderPath)
              uni.showToast({
                title: '创建成功',
                icon: 'success'
              })
              this.loadFiles()
            } catch (error) {
              console.error('创建文件夹失败:', error)
              uni.showToast({
                title: '创建失败',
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
  width: 100%;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: #1a202c;
  overflow: hidden;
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

.path-bar {
  display: flex;
  align-items: center;
  padding: 12px 20px;
  background-color: #2d3748;
  border-bottom: 1px solid #4a5568;
  
  .path-scroll {
    flex: 1;
    white-space: nowrap;
  }
  
  .path-items {
    display: flex;
    align-items: center;
  }
  
  .path-item {
    display: flex;
    align-items: center;
    
    .path-name {
      font-size: 14px;
      color: #4299e1;
      padding: 4px 8px;
      border-radius: 4px;
      transition: background-color 0.2s;
      
      &:active {
        background-color: rgba(66, 153, 225, 0.2);
      }
    }
    
    .path-separator {
      font-size: 14px;
      color: #a0aec0;
      margin: 0 4px;
    }
  }
  
  .refresh-btn {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: none;
    background-color: transparent;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-left: 8px;
    
    .refresh-icon {
      font-size: 18px;
    }
  }
}

.files-content {
  flex: 1;
  height: 0; // 强制flex子元素正确计算高度
  min-height: 0; // 允许flex子元素收缩
  padding-bottom: calc(140px + env(safe-area-inset-bottom)); // 为底部操作栏和TabBar留出空间
}

.loading-container {
  padding: 40px 20px;
  text-align: center;
}

.files-list {
  padding: 12px 20px;
  padding-bottom: 20px; // 额外的底部间距
}

.file-item {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  background-color: #2d3748;
  border-radius: 8px;
  margin-bottom: 8px;
  transition: background-color 0.2s;
  
  &:active {
    background-color: #4a5568;
  }
  
  &.parent-item {
    border-left: 3px solid #a0aec0;
    background-color: rgba(74, 85, 104, 0.3);
    
    .file-icon .icon-text {
      font-size: 20px;
    }
  }
  
  &.folder-item {
    border-left: 3px solid #4299e1;
  }
  
  &.video-file {
    border-left: 3px solid #48bb78;
    
    .file-icon {
      position: relative;
      
      .play-icon {
        position: absolute;
        bottom: -2px;
        right: -2px;
        font-size: 12px;
        color: #48bb78;
        background-color: rgba(0, 0, 0, 0.6);
        border-radius: 50%;
        width: 16px;
        height: 16px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
    }
  }
  
  .file-icon {
    width: 40px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-right: 12px;
    position: relative;
    
    .icon-text {
      font-size: 24px;
    }
  }
  
  .file-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    
    .file-name {
      font-size: 16px;
      font-weight: 500;
      color: #ffffff;
      margin-bottom: 4px;
    }
    
    .file-meta {
      font-size: 12px;
      color: #a0aec0;
    }
  }
  
  .file-actions {
    .action-icon-btn {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: none;
      background-color: transparent;
      display: flex;
      align-items: center;
      justify-content: center;
      
      .action-icon {
        font-size: 18px;
        color: #a0aec0;
      }
    }
  }
}

.empty-container {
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

.menu-overlay {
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

.menu-popup {
  background-color: #1a202c;
  border-radius: 20px 20px 0 0;
  width: 100%;
  max-height: 50vh;
  animation: slideUp 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.3);
  padding-bottom: env(safe-area-inset-bottom);
  
  .menu-handle {
    width: 40px;
    height: 4px;
    background-color: #4a5568;
    border-radius: 2px;
    margin: 8px auto 4px;
  }
}

.menu-header {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 12px 20px;
  position: relative;
  border-bottom: 1px solid rgba(74, 85, 104, 0.3);
  
  .menu-title {
    font-size: 17px;
    font-weight: 600;
    color: #ffffff;
    letter-spacing: 0.3px;
    text-align: center;
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding: 0 40px;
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

.menu-items {
  padding: 8px 0;
}

.menu-item {
  display: flex;
  align-items: center;
  padding: 16px 20px;
  transition: background-color 0.2s;
  
  &:active {
    background-color: #4a5568;
  }
  
  &.danger {
    .menu-text {
      color: #f56565;
    }
  }
  
  .menu-icon {
    font-size: 20px;
    margin-right: 12px;
  }
  
  .menu-text {
    font-size: 16px;
    color: #e2e8f0;
  }
}

.bottom-actions {
  position: fixed;
  bottom: 60px; // 为TabBar留出空间
  left: 0;
  right: 0;
  display: flex;
  gap: 8px;
  padding: 10px 16px;
  background-color: #2d3748;
  border-top: 1px solid #4a5568;
  padding-bottom: calc(10px + env(safe-area-inset-bottom));
  z-index: 100; // 确保在内容之上
  box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.3);
}

.action-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 8px;
  border: none;
  background-color: #4299e1;
  color: #ffffff;
  font-size: 14px;
  font-weight: 500;
  min-height: 44px; // 确保触摸区域足够大
  
  &:active {
    background-color: #3182ce;
  }
  
  &:disabled {
    opacity: 0.5;
    pointer-events: none;
  }
  
  .btn-icon {
    font-size: 16px;
    line-height: 1;
  }
  
  .btn-text {
    font-size: 14px;
    line-height: 1;
  }
}

</style>

