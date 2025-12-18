# DragonPilot 控制端 - UniApp实现方案

## 项目概述
基于UniApp开发的DragonPilot控制端，支持安卓APP和微信小程序，通过局域网控制DragonPilot设备。

## 功能特性
- 🚗 车型选择与配置
- 🎥 实时视频流显示  
- ⚙️ 参数设置与调整
- 📊 设备状态监控
- 🔧 文件管理
- 🎮 HUD模式控制

## 技术架构

### 安卓APP
- HTTP API: `uni.request()`
- WebRTC视频: `plus.video.LivePusher`
- WebSocket: `uni.connectSocket()`

### 微信小程序  
- HTTP API: `wx.request()`
- 视频流: `<live-player>`组件
- WebSocket: `wx.connectSocket()`

## API接口映射

### 设备初始化
```
GET http://[设备IP]:5088/api/init
```

### 车型管理
```
GET http://[设备IP]:5088/api/models
POST http://[设备IP]:5088/api/models/select
```

### 设置管理
```
GET http://[设备IP]:5088/api/settings/config
POST http://[设备IP]:5088/api/settings/save
```

### 文件管理
```
GET http://[设备IP]/api/files?path=[路径]
GET http://[设备IP]/download/[文件路径]
```

## 开发步骤

### 1. 创建UniApp项目
```bash
vue create -p dcloudio/uni-preset-vue dragonpilot-control
```

### 2. 配置项目结构
```
src/
├── pages/
│   ├── index/          # 主控制页面
│   ├── settings/       # 设置页面
│   ├── files/          # 文件管理
│   └── hud/           # HUD页面
├── components/
│   ├── video-player/   # 视频播放组件
│   ├── model-selector/ # 车型选择组件
│   └── settings-panel/ # 设置面板组件
├── api/
│   ├── device.js       # 设备API
│   ├── settings.js     # 设置API
│   └── files.js        # 文件API
└── utils/
    ├── network.js      # 网络工具
    └── storage.js      # 存储工具
```

### 3. 核心组件开发

#### 视频播放组件 (video-player)
```vue
<template>
  <view class="video-container">
    <!-- 微信小程序 -->
    <live-player 
      v-if="platform === 'mp-weixin'"
      :src="videoUrl"
      mode="live"
      autoplay
      @statechange="onVideoStateChange"
    />
    
    <!-- 安卓APP -->
    <video
      v-else
      :src="videoUrl"
      autoplay
      controls
      @error="onVideoError"
    />
  </view>
</template>
```

#### 车型选择组件 (model-selector)
```vue
<template>
  <view class="model-selector">
    <uni-search-bar 
      v-model="searchText"
      placeholder="搜索车型"
      @input="onSearch"
    />
    
    <scroll-view scroll-y class="model-list">
      <view 
        v-for="brand in filteredModels"
        :key="brand.name"
        class="brand-section"
      >
        <view class="brand-title">{{ brand.name }}</view>
        <view 
          v-for="model in brand.models"
          :key="model"
          class="model-item"
          :class="{ active: model === selectedModel }"
          @click="selectModel(model)"
        >
          {{ model }}
        </view>
      </view>
    </scroll-view>
  </view>
</template>
```

## 平台差异处理

### 网络请求封装
```javascript
// utils/request.js
export const request = (options) => {
  // #ifdef MP-WEIXIN
  return wx.request({
    ...options,
    success: options.success,
    fail: options.fail
  })
  // #endif
  
  // #ifdef APP-PLUS
  return uni.request(options)
  // #endif
}
```

### 视频流适配
```javascript
// utils/video.js
export const getVideoStream = (deviceIP) => {
  // 微信小程序使用live-player
  if (process.env.UNI_PLATFORM === 'mp-weixin') {
    return `webrtc://live:${deviceIP}:5001/stream`
  }
  
  // 安卓APP使用标准视频流
  return `http://${deviceIP}:5001/stream`
}
```

## 部署配置

### 安卓APP
1. 配置AndroidManifest.xml权限
2. 打包APK文件
3. 支持热更新

### 微信小程序
1. 配置服务器域名白名单
2. 申请live-player组件权限
3. 提交微信审核

## 使用说明

### 连接设备
1. 确保手机与DragonPilot设备在同一局域网
2. 扫描二维码或手动输入设备IP
3. 建立连接

### 控制功能
- 实时查看车载摄像头画面
- 调整各项参数设置
- 管理设备文件
- 切换HUD模式

## 注意事项

1. **网络要求**: 必须在同一个局域网内
2. **性能优化**: 视频流可能占用较大带宽
3. **权限申请**: 微信小程序需要申请相应权限
4. **兼容性**: 不同设备可能有API差异

## 扩展功能

- [ ] 远程OTA升级
- [ ] 多设备管理
- [ ] 历史数据查看
- [ ] 自定义快捷操作
- [ ] 语音控制集成