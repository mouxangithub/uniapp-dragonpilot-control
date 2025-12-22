# DragonPilot 控制端 - UniApp实现方案

## 项目概述
基于UniApp开发的DragonPilot控制端，支持安卓APP和微信小程序，通过局域网控制DragonPilot设备。

## 功能特性
- 🚗 车型选择与配置
- 🎥 实时视频流显示（支持WebRTC）
- ⚙️ 参数设置与调整（本地设置 + 远程设置）
- 📊 设备状态监控
- 🔧 文件管理（支持.ts视频文件播放）
- 🎮 HUD模式控制（视频流 + Canvas UI覆盖层）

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

### 3. 核心功能实现

#### HUD页面 (pages/hud/hud.vue)
- 支持WebRTC视频流播放
- Canvas UI覆盖层渲染
- HUD模式（镜像显示）
- 本地设置管理（HudModeEnabled, ShowVideoInHud）

#### 文件管理 (pages/files/files.vue)
- 文件列表浏览
- 支持.ts视频文件播放（调用HLS播放器）
- 文件下载、删除
- 文件夹导航

#### 设置页面 (pages/settings/settings.vue)
- 本地设置（HUD相关）
- 远程设置（设备参数）
- 设置项依赖关系处理
- 重启设备功能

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
2. 在主页面点击连接状态，输入设备IP地址
3. 建立连接后即可使用各项功能

### 主要功能

#### 主控制页面
- 实时查看车载摄像头画面
- 快速切换HUD模式
- 车型选择
- 快捷入口到设置和文件管理

#### HUD模式
- 全屏视频流显示
- Canvas UI覆盖层（可扩展）
- 双击屏幕显示/隐藏控制栏
- 支持镜像显示（HUD模式）

#### 文件管理
- 浏览设备文件系统
- 播放.ts视频文件（HLS流）
- 下载文件到本地
- 删除文件和文件夹

#### 设置管理
- **本地设置**（保存在手机）：
  - HUD模式开关
  - 视频显示开关
- **远程设置**（保存在设备）：
  - 设备参数配置
  - 车型相关设置
  - 重启设备

## 注意事项

1. **网络要求**: 必须在同一个局域网内
2. **性能优化**: 视频流可能占用较大带宽
3. **权限申请**: 微信小程序需要申请相应权限
4. **兼容性**: 不同设备可能有API差异

## 已实现功能

✅ 设备连接与初始化
✅ 车型选择与管理
✅ 实时视频流播放（WebRTC）
✅ HUD模式（视频流 + UI覆盖层）
✅ 文件管理（浏览、播放、下载、删除）
✅ 设置管理（本地设置 + 远程设置）
✅ 视频文件播放（.ts文件HLS流）

## 扩展功能

- [ ] Canvas UI完整渲染（ModelRenderer, HudRenderer, AlertRenderer）
- [ ] WebRTC数据通道（接收模型数据）
- [ ] 远程OTA升级
- [ ] 多设备管理
- [ ] 历史数据查看
- [ ] 自定义快捷操作
- [ ] 语音控制集成