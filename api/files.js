// 文件管理API接口
import { request } from '@/utils/request'

class FilesAPI {
  constructor(baseIP) {
    this.baseURL = `http://${baseIP}:5088`
  }

  // 获取文件列表
  async getFiles(path = '/') {
    try {
      const queryPath = encodeURIComponent(path)
      const response = await request({
        url: `${this.baseURL}/api/files?path=${queryPath}`,
        method: 'GET',
        timeout: 10000
      })
      return response.data
    } catch (error) {
      console.error('获取文件列表失败:', error)
      throw error
    }
  }

  // 下载文件
  async downloadFile(filePath) {
    try {
      // 确保路径以/开头，如果不是则添加
      const normalizedPath = filePath.startsWith('/') ? filePath.substring(1) : filePath
      const downloadUrl = `${this.baseURL}/download/${encodeURIComponent(normalizedPath)}`
      return downloadUrl
    } catch (error) {
      console.error('获取下载链接失败:', error)
      throw error
    }
  }

  // 获取播放器页面URL（用于.ts文件）
  getPlayerUrl(filePath) {
    try {
      const normalizedPath = filePath.startsWith('/') ? filePath.substring(1) : filePath
      return `${this.baseURL}/api/play?file=${encodeURIComponent(normalizedPath)}`
    } catch (error) {
      console.error('获取播放器URL失败:', error)
      throw error
    }
  }

  // 删除文件
  async deleteFile(filePath) {
    try {
      const response = await request({
        url: `${this.baseURL}/api/files/delete`,
        method: 'POST',
        data: {
          path: filePath
        },
        timeout: 10000
      })
      return response.data
    } catch (error) {
      console.error('删除文件失败:', error)
      throw error
    }
  }

  // 上传文件
  async uploadFile(filePath, uploadPath) {
    try {
      const uploadUrl = `${this.baseURL}/api/files/upload`
      // 使用uni.uploadFile上传
      return new Promise((resolve, reject) => {
        uni.uploadFile({
          url: uploadUrl,
          filePath: filePath,
          name: 'file',
          formData: {
            path: uploadPath
          },
          success: (res) => {
            try {
              const data = JSON.parse(res.data)
              resolve(data)
            } catch (error) {
              resolve(res)
            }
          },
          fail: (error) => {
            reject(error)
          }
        })
      })
    } catch (error) {
      console.error('上传文件失败:', error)
      throw error
    }
  }

  // 创建文件夹
  async createFolder(folderPath) {
    try {
      const response = await request({
        url: `${this.baseURL}/api/files/create`,
        method: 'POST',
        data: {
          path: folderPath
        },
        timeout: 10000
      })
      return response.data
    } catch (error) {
      console.error('创建文件夹失败:', error)
      throw error
    }
  }
}

export default FilesAPI

