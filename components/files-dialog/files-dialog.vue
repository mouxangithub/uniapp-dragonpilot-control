<template>
  <view class="files-dialog-container">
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
        <!-- 返回上级目录 -->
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

    <!-- 文件操作菜单 -->
    <view v-if="showFileMenu" class="menu-overlay" @click="closeFileMenu" @touchmove.prevent>
      <view class="menu-popup" @click.stop>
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
  </view>
</template>

<script>
import FilesAPI from '@/api/files'

export default {
  name: 'FilesDialog',
  props: {
    deviceIP: {
      type: String,
      required: true
    }
  },
  data() {
    return {
      loading: false,
      refreshing: false,
      currentPath: '/',
      files: [],
      showFileMenu: false,
      showFolderMenu: false,
      currentFile: null,
      currentFolder: null,
      filesAPI: null
    }
  },
  computed: {
    pathItems() {
      if (this.currentPath === '/') {
        return [{ name: '根目录' }]
      }
      const parts = this.currentPath.split('/').filter(p => p)
      const items = [{ name: '根目录' }]
      let path = ''
      parts.forEach(part => {
        path += '/' + part
        items.push({ name: part, path })
      })
      return items
    },
    folders() {
      return this.files.filter(f => f.type === 'directory')
    },
    fileList() {
      return this.files.filter(f => f.type === 'file')
    }
  },
  watch: {
    deviceIP: {
      handler() {
        this.initAPI()
        this.loadFiles()
      },
      immediate: true
    }
  },
  methods: {
    initAPI() {
      if (this.deviceIP) {
        this.filesAPI = new FilesAPI(this.deviceIP)
      }
    },
    async loadFiles() {
      if (!this.filesAPI) return
      
      this.loading = true
      try {
        const response = await this.filesAPI.getFiles(this.currentPath)
        if (response.success) {
          this.files = response.data || []
        } else {
          uni.showToast({
            title: response.message || '加载文件列表失败',
            icon: 'none'
          })
        }
      } catch (error) {
        console.error('加载文件列表失败:', error)
        uni.showToast({
          title: '加载文件列表失败',
          icon: 'none'
        })
      } finally {
        this.loading = false
        this.refreshing = false
      }
    },
    async onRefresh() {
      this.refreshing = true
      await this.loadFiles()
    },
    loadMore() {
      // 可以在这里实现分页加载
    },
    navigateToPath(index) {
      if (index === 0) {
        this.currentPath = '/'
      } else {
        this.currentPath = this.pathItems[index].path
      }
      this.loadFiles()
    },
    goBack() {
      const parts = this.currentPath.split('/').filter(p => p)
      if (parts.length > 0) {
        parts.pop()
        this.currentPath = parts.length > 0 ? '/' + parts.join('/') : '/'
        this.loadFiles()
      }
    },
    enterFolder(folderName) {
      this.currentPath = this.currentPath === '/' 
        ? '/' + folderName 
        : this.currentPath + '/' + folderName
      this.loadFiles()
    },
    handleFileClick(file) {
      if (file.name.endsWith('.ts')) {
        // 处理视频文件
        this.$emit('play-video', file)
      } else {
        this.showFileMenu(file)
      }
    },
    showFileMenu(file) {
      this.currentFile = file
      this.showFileMenu = true
    },
    closeFileMenu() {
      this.showFileMenu = false
      this.currentFile = null
    },
    showFolderMenu(folder) {
      this.currentFolder = folder
      this.showFolderMenu = true
    },
    closeFolderMenu() {
      this.showFolderMenu = false
      this.currentFolder = null
    },
    async downloadFile() {
      if (!this.currentFile) return
      // 实现下载逻辑
      this.closeFileMenu()
    },
    async deleteFile() {
      if (!this.currentFile) return
      // 实现删除逻辑
      this.closeFileMenu()
    },
    async deleteFolder() {
      if (!this.currentFolder) return
      // 实现删除逻辑
      this.closeFolderMenu()
    },
    handleUpload() {
      // 实现上传逻辑
    },
    handleCreateFolder() {
      // 实现新建文件夹逻辑
    },
    getFileIcon(filename) {
      const ext = filename.split('.').pop().toLowerCase()
      const icons = {
        'ts': '🎬',
        'mp4': '🎥',
        'jpg': '🖼️',
        'png': '🖼️',
        'pdf': '📄',
        'txt': '📝'
      }
      return icons[ext] || '📄'
    },
    formatFileSize(bytes) {
      if (!bytes) return '0 B'
      const k = 1024
      const sizes = ['B', 'KB', 'MB', 'GB']
      const i = Math.floor(Math.log(bytes) / Math.log(k))
      return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
    },
    formatDate(timestamp) {
      if (!timestamp) return ''
      const date = new Date(timestamp * 1000)
      return date.toLocaleDateString('zh-CN')
    }
  }
}
</script>

<style lang="scss" scoped>
.files-dialog-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: #1a202c;
}

.path-bar {
  display: flex;
  align-items: center;
  padding: 12px 16px;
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
    padding: 4px 8px;
    
    .path-name {
      font-size: 14px;
      color: #4299e1;
    }
    
    .path-separator {
      margin: 0 4px;
      color: #718096;
    }
  }
  
  .refresh-btn {
    width: 36px;
    height: 36px;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: transparent;
    border: none;
    border-radius: 8px;
    
    &:active {
      background-color: rgba(74, 85, 104, 0.3);
    }
    
    .refresh-icon {
      font-size: 18px;
    }
  }
}

.files-content {
  flex: 1;
  height: 0;
  min-height: 0;
}

.files-list {
  display: flex;
  flex-direction: column;
}

.file-item {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid rgba(45, 55, 72, 0.5);
  transition: background-color 0.15s;
  
  &:active {
    background-color: rgba(66, 153, 225, 0.1);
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
    
    .play-icon {
      position: absolute;
      bottom: 0;
      right: 0;
      font-size: 12px;
      color: #4299e1;
      background-color: rgba(0, 0, 0, 0.6);
      padding: 2px 4px;
      border-radius: 4px;
    }
  }
  
  .file-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    
    .file-name {
      font-size: 15px;
      color: #e2e8f0;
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
      display: flex;
      align-items: center;
      justify-content: center;
      background-color: transparent;
      border: none;
      border-radius: 8px;
      
      &:active {
        background-color: rgba(74, 85, 104, 0.3);
      }
      
      .action-icon {
        font-size: 18px;
        color: #a0aec0;
      }
    }
  }
}

.loading-container,
.empty-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  
  .empty-icon {
    font-size: 48px;
    margin-bottom: 16px;
    opacity: 0.5;
  }
  
  .empty-text {
    font-size: 16px;
    color: #a0aec0;
  }
}

.bottom-actions {
  display: flex;
  gap: 8px;
  padding: 10px 16px;
  background-color: #2d3748;
  border-top: 1px solid #4a5568;
  
  .action-btn {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 10px;
    background-color: #4299e1;
    color: #ffffff;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    
    &:active {
      background-color: #3182ce;
    }
    
    .btn-icon {
      font-size: 16px;
    }
  }
}

.menu-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.6);
  z-index: 2000;
}

.menu-popup {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background-color: #2d3748;
  border-radius: 16px 16px 0 0;
  max-height: 60vh;
  display: flex;
  flex-direction: column;
  
  .menu-handle {
    width: 40px;
    height: 4px;
    background-color: #4a5568;
    border-radius: 2px;
    margin: 8px auto;
  }
  
  .menu-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    border-bottom: 1px solid rgba(74, 85, 104, 0.3);
    
    .menu-title {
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
  
  .menu-items {
    padding: 8px 0;
    
    .menu-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 20px;
      transition: background-color 0.15s;
      
      &:active {
        background-color: rgba(74, 85, 104, 0.3);
      }
      
      &.danger {
        .menu-text {
          color: #f56565;
        }
      }
      
      .menu-icon {
        font-size: 20px;
      }
      
      .menu-text {
        font-size: 15px;
        color: #e2e8f0;
      }
    }
  }
}
</style>

