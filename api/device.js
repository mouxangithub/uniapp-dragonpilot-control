// 设备API接口
import { request } from '@/utils/request'

class DeviceAPI {
  constructor(baseIP = '192.168.1.100') {
    this.baseURL = `http://${baseIP}:5088`
    this.videoURL = `http://${baseIP}:5001`
  }

  // 设备初始化
  async init() {
    try {
      const response = await request({
        url: `${this.baseURL}/api/init`,
        method: 'GET',
        timeout: 5000
      })
      return response.data
    } catch (error) {
      console.error('设备初始化失败:', error)
      throw error
    }
  }

  // 获取车型列表
  async getModels() {
    try {
      const response = await request({
        url: `${this.baseURL}/api/models`,
        method: 'GET',
        timeout: 5000
      })
      return response.data
    } catch (error) {
      console.error('获取车型列表失败:', error)
      throw error
    }
  }

  // 选择车型
  async selectModel(model) {
    try {
      const response = await request({
        url: `${this.baseURL}/api/models/select`,
        method: 'POST',
        data: {
          selected_model: model
        }
      })
      return response.data
    } catch (error) {
      console.error('选择车型失败:', error)
      throw error
    }
  }

  // 重启设备
  async reboot() {
    try {
      const response = await request({
        url: `${this.baseURL}/api/settings/save`,
        method: 'POST',
        data: {
          DoReboot: true
        }
      })
      return response.data
    } catch (error) {
      console.error('重启设备失败:', error)
      throw error
    }
  }

  // 获取视频流URL
  getVideoStreamURL() {
    // #ifdef MP-WEIXIN
    return `webrtc://live:${this.baseIP}:5001/stream`
    // #endif
    
    // #ifdef APP-PLUS
    return `${this.videoURL}/stream`
    // #endif
  }

  // 设置设备IP
  setDeviceIP(ip) {
    const [host] = ip.split(':')
    this.baseIP = host
    this.baseURL = `http://${host}:5088`
    this.videoURL = `http://${host}:5001`
  }

  // 测试连接
  async testConnection() {
    try {
      await this.init()
      return { success: true, message: '连接成功' }
    } catch (error) {
      return { success: false, message: '连接失败: ' + error.message }
    }
  }
}

export default DeviceAPI