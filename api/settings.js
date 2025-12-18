// 设置API接口
import { request } from '@/utils/request'

class SettingsAPI {
  constructor(baseIP) {
    this.baseURL = `http://${baseIP}:5088`
  }

  // 获取设置配置
  async getConfig() {
    try {
      const response = await request({
        url: `${this.baseURL}/api/settings/config`,
        method: 'GET',
        timeout: 5000
      })
      return response.data
    } catch (error) {
      console.error('获取设置配置失败:', error)
      throw error
    }
  }

  // 获取设置项元数据（配置信息）
  async getSettingsMeta() {
    try {
      const response = await request({
        url: `${this.baseURL}/api/settings/meta`,
        method: 'GET',
        timeout: 5000
      })
      // 返回的数据结构应该是 { settings: [...] }
      return response.data
    } catch (error) {
      console.error('获取设置项元数据失败:', error)
      // 如果接口不存在，返回 null，使用默认配置
      return null
    }
  }

  // 保存设置
  async saveSetting(key, value) {
    try {
      const response = await request({
        url: `${this.baseURL}/api/settings/save`,
        method: 'POST',
        data: {
          [key]: value
        }
      })
      return response.data
    } catch (error) {
      console.error('保存设置失败:', error)
      throw error
    }
  }

  // 批量保存设置
  async saveSettings(settings) {
    try {
      const response = await request({
        url: `${this.baseURL}/api/settings/save`,
        method: 'POST',
        data: settings
      })
      return response.data
    } catch (error) {
      console.error('批量保存设置失败:', error)
      throw error
    }
  }

  // 获取本地存储的设置
  getLocalSettings() {
    try {
      const settings = uni.getStorageSync('dashySettings')
      return settings ? JSON.parse(settings) : {}
    } catch (error) {
      console.error('获取本地设置失败:', error)
      return {}
    }
  }

  // 保存设置到本地
  saveLocalSettings(settings) {
    try {
      uni.setStorageSync('dashySettings', JSON.stringify(settings))
      return true
    } catch (error) {
      console.error('保存本地设置失败:', error)
      return false
    }
  }

  // 更新单个本地设置
  updateLocalSetting(key, value) {
    try {
      const settings = this.getLocalSettings()
      settings[key] = value
      return this.saveLocalSettings(settings)
    } catch (error) {
      console.error('更新本地设置失败:', error)
      return false
    }
  }
}

export default SettingsAPI