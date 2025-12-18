// 网络请求工具类

class RequestUtils {
  constructor() {
    this.baseConfig = {
      timeout: 10000,
      header: {
        'Content-Type': 'application/json'
      }
    }
  }

  // 统一请求方法
  request(options) {
    // 合并配置
    const config = {
      ...this.baseConfig,
      ...options
    }

    return new Promise((resolve, reject) => {
      // #ifdef MP-WEIXIN
      wx.request({
        url: config.url,
        method: config.method || 'GET',
        data: config.data,
        header: config.header,
        timeout: config.timeout,
        success: (res) => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(res)
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${res.data.message || '请求失败'}`))
          }
        },
        fail: (error) => {
          console.error('请求失败:', error)
          reject(new Error(error.errMsg || '网络请求失败'))
        }
      })
      // #endif

      // #ifdef APP-PLUS
      uni.request({
        url: config.url,
        method: config.method || 'GET',
        data: config.data,
        header: config.header,
        timeout: config.timeout,
        success: (res) => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(res)
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${res.data.message || '请求失败'}`))
          }
        },
        fail: (error) => {
          console.error('请求失败:', error)
          reject(new Error(error.errMsg || '网络请求失败'))
        }
      })
      // #endif

      // #ifdef H5
      uni.request({
        url: config.url,
        method: config.method || 'GET',
        data: config.data,
        header: config.header,
        timeout: config.timeout,
        success: (res) => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(res)
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${res.data.message || '请求失败'}`))
          }
        },
        fail: (error) => {
          console.error('请求失败:', error)
          reject(new Error(error.errMsg || '网络请求失败'))
        }
      })
      // #endif
    })
  }

  // GET请求
  get(url, params = {}, config = {}) {
    const queryString = Object.keys(params)
      .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
      .join('&')
    
    const fullUrl = queryString ? `${url}?${queryString}` : url
    
    return this.request({
      url: fullUrl,
      method: 'GET',
      ...config
    })
  }

  // POST请求
  post(url, data = {}, config = {}) {
    return this.request({
      url,
      method: 'POST',
      data,
      ...config
    })
  }

  // PUT请求
  put(url, data = {}, config = {}) {
    return this.request({
      url,
      method: 'PUT',
      data,
      ...config
    })
  }

  // DELETE请求
  delete(url, config = {}) {
    return this.request({
      url,
      method: 'DELETE',
      ...config
    })
  }

  // 上传文件
  uploadFile(filePath, url, formData = {}) {
    return new Promise((resolve, reject) => {
      uni.uploadFile({
        url,
        filePath,
        name: 'file',
        formData,
        success: (res) => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              const data = JSON.parse(res.data)
              resolve({ ...res, data })
            } catch (error) {
              resolve(res)
            }
          } else {
            reject(new Error(`上传失败: ${res.statusCode}`))
          }
        },
        fail: (error) => {
          console.error('上传失败:', error)
          reject(new Error(error.errMsg || '文件上传失败'))
        }
      })
    })
  }

  // 下载文件
  downloadFile(url, savePath = '') {
    return new Promise((resolve, reject) => {
      uni.downloadFile({
        url,
        success: (res) => {
          if (res.statusCode === 200) {
            resolve(res)
          } else {
            reject(new Error(`下载失败: ${res.statusCode}`))
          }
        },
        fail: (error) => {
          console.error('下载失败:', error)
          reject(new Error(error.errMsg || '文件下载失败'))
        }
      })
    })
  }

  // 设置默认配置
  setConfig(config) {
    this.baseConfig = {
      ...this.baseConfig,
      ...config
    }
  }

  // 获取当前配置
  getConfig() {
    return { ...this.baseConfig }
  }
}

// 创建实例
const requestUtils = new RequestUtils()

// 导出便捷方法
export const request = requestUtils.request.bind(requestUtils)
export const get = requestUtils.get.bind(requestUtils)
export const post = requestUtils.post.bind(requestUtils)
export const put = requestUtils.put.bind(requestUtils)
export const del = requestUtils.delete.bind(requestUtils)
export const uploadFile = requestUtils.uploadFile.bind(requestUtils)
export const downloadFile = requestUtils.downloadFile.bind(requestUtils)
export const setConfig = requestUtils.setConfig.bind(requestUtils)
export const getConfig = requestUtils.getConfig.bind(requestUtils)

export default requestUtils