<template>
  <view class="container">
    <!-- 设备信息栏 -->
    <view class="status-bar">
      <view class="device-info">
        <text class="device-name">文件管理</text>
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
        <!-- 文件夹 -->
        <view 
          v-for="folder in folders"
          :key="folder.name"
          class="file-item folder-item"
          @click="enterFolder(folder.name)"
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
          @click="handleFileClick(file)"
        >
          <view class="file-icon">
            <text class="icon-text">{{ getFileIcon(file.name) }}</text>
          </view>
          <view class="file-info">
            <text class="file-name">{{ file.name }}</text>
            <text class="file-meta">{{ formatFileSize(file.size) }} · {{ formatDate(file.modified) }}</text>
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
    <uni-popup ref="fileMenuPopup" type="bottom" :show="showFileMenu">
      <view class="menu-popup">
        <view class="menu-header">
          <text class="menu-title">{{ currentFile?.name }}</text>
          <button class="close-btn" @click="closeFileMenu">
            <text class="close-icon">×</text>
          </button>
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
    </uni-popup>

    <!-- 文件夹操作菜单 -->
    <uni-popup ref="folderMenuPopup" type="bottom" :show="showFolderMenu">
      <view class="menu-popup">
        <view class="menu-header">
          <text class="menu-title">{{ currentFolder?.name }}</text>
          <button class="close-btn" @click="closeFolderMenu">
            <text class="close-icon">×</text>
          </button>
        </view>
        <view class="menu-items">
          <view class="menu-item danger" @click="deleteFolder">
            <text class="menu-icon">🗑️</text>
            <text class="menu-text">删除文件夹</text>
          </view>
        </view>
      </view>
    </uni-popup>

    <!-- 底部操作栏 -->
    <view class="bottom-actions">
      <button class="action-btn" @click="showUploadDialog = true">
        <text class="btn-icon">📤</text>
        <text class="btn-text">上传</text>
      </button>
      <button class="action-btn" @click="showCreateFolderDialog = true">
        <text class="btn-icon">➕</text>
        <text class="btn-text">新建文件夹</text>
      </button>
    </view>

    <!-- 上传文件弹窗 -->
    <uni-popup ref="uploadPopup" type="center" :show="showUploadDialog">
      <view class="upload-dialog">
        <view class="dialog-header">
          <text class="dialog-title">上传文件</text>
        </view>
        <view class="dialog-content">
          <button class="upload-btn" @click="chooseFile">
            <text class="upload-icon">📁</text>
            <text class="upload-text">选择文件</text>
          </button>
          <view v-if="selectedFile" class="selected-file">
            <text class="file-name-text">{{ selectedFile.name }}</text>
            <text class="file-size-text">{{ formatFileSize(selectedFile.size) }}</text>
          </view>
        </view>
        <view class="dialog-actions">
          <button class="dialog-btn secondary" @click="cancelUpload">取消</button>
          <button 
            class="dialog-btn primary" 
            :disabled="!selectedFile || uploading"
            @click="uploadFile"
          >
            {{ uploading ? '上传中...' : '上传' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <!-- 创建文件夹弹窗 -->
    <uni-popup ref="createFolderPopup" type="center" :show="showCreateFolderDialog">
      <view class="create-dialog">
        <view class="dialog-header">
          <text class="dialog-title">新建文件夹</text>
        </view>
        <view class="dialog-content">
          <view class="input-group">
            <text class="input-label">文件夹名称</text>
            <input 
              v-model="newFolderName"
              class="text-input"
              type="text"
              placeholder="请输入文件夹名称"
            />
          </view>
        </view>
        <view class="dialog-actions">
          <button class="dialog-btn secondary" @click="cancelCreateFolder">取消</button>
          <button 
            class="dialog-btn primary" 
            :disabled="!newFolderName.trim()"
            @click="createFolder"
          >
            创建
          </button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script>
import FilesAPI from '@/api/files'

export default {
  name: 'Files',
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
      showUploadDialog: false,
      selectedFile: null,
      uploading: false,
      showCreateFolderDialog: false,
      newFolderName: ''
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
      return this.files.filter(item => item.type === 'directory')
    },
    fileList() {
      return this.files.filter(item => item.type === 'file')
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
        this.files = data.files || []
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
    formatDate(timestamp) {
      if (!timestamp) return ''
      const date = new Date(timestamp)
      return date.toLocaleDateString('zh-CN')
    },

    // 处理文件点击
    handleFileClick(file) {
      // 可以在这里实现文件预览或下载
      this.showFileMenu(file)
    },

    // 显示文件菜单
    showFileMenu(file) {
      this.currentFile = file
      this.showFileMenu = true
    },

    // 关闭文件菜单
    closeFileMenu() {
      this.showFileMenu = false
      this.currentFile = null
    },

    // 显示文件夹菜单
    showFolderMenu(folder) {
      this.currentFolder = folder
      this.showFolderMenu = true
    },

    // 关闭文件夹菜单
    closeFolderMenu() {
      this.showFolderMenu = false
      this.currentFolder = null
    },

    // 下载文件
    async downloadFile() {
      if (!this.currentFile || !this.filesAPI) return

      uni.showLoading({
        title: '准备下载...'
      })

      try {
        const downloadUrl = await this.filesAPI.downloadFile(this.currentFile.path)
        
        // #ifdef MP-WEIXIN
        uni.showToast({
          title: '请使用浏览器打开',
          icon: 'none'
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
              await this.filesAPI.deleteFile(this.currentFile.path)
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
              await this.filesAPI.deleteFile(this.currentFolder.path)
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

    // 选择文件
    chooseFile() {
      uni.chooseFile({
        count: 1,
        success: (res) => {
          this.selectedFile = res.tempFiles[0]
        },
        fail: (error) => {
          console.error('选择文件失败:', error)
        }
      })
    },

    // 上传文件
    async uploadFile() {
      if (!this.selectedFile || !this.filesAPI) return

      this.uploading = true
      uni.showLoading({
        title: '上传中...'
      })

      try {
        await this.filesAPI.uploadFile(this.selectedFile.path, this.currentPath)
        uni.showToast({
          title: '上传成功',
          icon: 'success'
        })
        this.cancelUpload()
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

    // 取消上传
    cancelUpload() {
      this.showUploadDialog = false
      this.selectedFile = null
    },

    // 创建文件夹
    async createFolder() {
      if (!this.newFolderName.trim() || !this.filesAPI) return

      uni.showLoading({
        title: '创建中...'
      })

      try {
        const folderPath = this.currentPath === '/' 
          ? '/' + this.newFolderName 
          : this.currentPath + '/' + this.newFolderName
        
        await this.filesAPI.createFolder(folderPath)
        uni.showToast({
          title: '创建成功',
          icon: 'success'
        })
        this.cancelCreateFolder()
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
    },

    // 取消创建文件夹
    cancelCreateFolder() {
      this.showCreateFolderDialog = false
      this.newFolderName = ''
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
}

.loading-container {
  padding: 40px 20px;
  text-align: center;
}

.files-list {
  padding: 12px 20px;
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
  
  &.folder-item {
    border-left: 3px solid #4299e1;
  }
  
  .file-icon {
    width: 40px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-right: 12px;
    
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

.menu-popup {
  background-color: #2d3748;
  border-radius: 16px 16px 0 0;
  padding-bottom: env(safe-area-inset-bottom);
}

.menu-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid #4a5568;
  
  .menu-title {
    font-size: 16px;
    font-weight: 600;
    color: #ffffff;
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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
  display: flex;
  gap: 12px;
  padding: 16px 20px;
  background-color: #2d3748;
  border-top: 1px solid #4a5568;
  padding-bottom: calc(16px + env(safe-area-inset-bottom));
}

.action-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 14px;
  border-radius: 8px;
  border: none;
  background-color: #4299e1;
  color: #ffffff;
  font-size: 16px;
  font-weight: 500;
  
  &:active {
    background-color: #3182ce;
  }
  
  &:disabled {
    opacity: 0.5;
    pointer-events: none;
  }
  
  .btn-icon {
    font-size: 18px;
  }
  
  .btn-text {
    font-size: 16px;
  }
}

.upload-dialog,
.create-dialog {
  background-color: #2d3748;
  border-radius: 12px;
  padding: 24px;
  margin: 40px 20px;
  max-width: 400px;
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
  
  .upload-btn {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 40px 20px;
    border: 2px dashed #4a5568;
    border-radius: 8px;
    background-color: #1a202c;
    
    .upload-icon {
      font-size: 48px;
      margin-bottom: 12px;
    }
    
    .upload-text {
      font-size: 16px;
      color: #4299e1;
    }
  }
  
  .selected-file {
    margin-top: 16px;
    padding: 12px;
    background-color: #1a202c;
    border-radius: 8px;
    
    .file-name-text {
      display: block;
      font-size: 14px;
      color: #ffffff;
      margin-bottom: 4px;
    }
    
    .file-size-text {
      font-size: 12px;
      color: #a0aec0;
    }
  }
  
  .input-group {
    .input-label {
      display: block;
      font-size: 14px;
      color: #a0aec0;
      margin-bottom: 8px;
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
    
    &:disabled {
      opacity: 0.5;
      pointer-events: none;
    }
  }
}
</style>

