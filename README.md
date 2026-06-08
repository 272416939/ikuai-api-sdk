# 爱快软路由 API SDK & 文档

<div align="center">

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![iKuai](https://img.shields.io/badge/iKuai-3.x-FF6600?logo=router&logoColor=white)](https://www.ikuai8.com)

**iKuai Router — Local API SDK, explorer, and interactive documentation**

[SDK 使用文档](#-快速开始) · [API 文档](ikuai-api-docs.html) · [探测脚本](#-探测脚本)

</div>

---

## 概述

本项目提供爱快软路由本地 API 的完整 Node.js SDK、自动化 API 探测工具以及可视化 API 文档页面。支持通过 HTTP 接口对爱快路由器进行管理和配置。

### 主要功能

- **Node.js SDK** — 轻量、零依赖的 API 客户端封装，支持登录、查询、新增、编辑、删除等操作
- **API 探测器** — 自动扫描 78 个功能模块，识别可用接口并执行读写测试
- **交互式文档** — 美观的可视化 HTML 文档，支持搜索、分类导航、明暗主题切换

## 快速开始

### 安装

将 SDK 文件 (`ikuai-sdk.js` / `ikuai-sdk.mjs`) 复制到你的项目中即可使用。**无需任何 npm 依赖**。

### 使用示例

```javascript
// ESM 项目（package.json 配置 "type": "module"）
import { IKuaiClient } from './ikuai-sdk.js';

// CommonJS 项目（动态 import，推荐使用 .mjs 文件）
// const { IKuaiClient } = await import('./ikuai-sdk.mjs');

// 创建客户端
const router = new IKuaiClient('http://192.168.1.1');

// 登录
await router.login('admin', 'your_password');

// 查询数据
const leases = await router.show('dhcp_lease');
console.log('DHCP 租约:', leases.Data.data);

// 新增数据
const result = await router.add('simple_qos', {
  ip_addr: '192.168.1.100',
  upload: '512',
  download: '2048',
  comment: '限速规则',
  enabled: 'yes',
  week: '1234567',
  time: '00:00-23:59'
});

// 删除数据
await router.del('simple_qos', { id: result.RowId });
```

详细使用方法请参考 [SDK 使用说明](SDK-使用说明.md)。

## 项目文件

| 文件 | 说明 |
|------|------|
| [`ikuai-sdk.js`](ikuai-sdk.js) | ES 模块版 SDK（适用于 `"type": "module"` 项目） |
| [`ikuai-sdk.mjs`](ikuai-sdk.mjs) | 通用 ES 模块版 SDK（适用于 CommonJS 项目） |
| [`SDK-使用说明.md`](SDK-使用说明.md) | SDK 详细使用文档 |
| [`ikuai-api-docs.html`](ikuai-api-docs.html) | 可视化 API 文档（浏览器直接打开） |
| [`explore-apis.js`](explore-apis.js) | API 自动探测脚本 |
| [`api-data.json`](api-data.json) | 探测结果数据（API 文档的数据源） |

## 探测脚本

`explore-apis.js` 可自动探测爱快路由器的 API 接口：

```bash
# 配置环境变量（或直接修改脚本中的默认值）
export IKUAI_URL=http://192.168.1.1
export IKUAI_USER=admin
export IKUAI_PASS=your_password

# 运行探测
node explore-apis.js
```

**安全策略：**
- 仅 `show` 操作自动遍历所有模块
- 写入测试（add/edit/del）需要预先定义测试参数
- 所有测试数据标记 `__TEST_API__` 前缀，测试完毕自动清理
- 最终验证确保无残留测试数据

## 已探测 API 模块

| 类别 | 模块数 | 可用 |
|------|--------|------|
| 系统 | 15 | 2 |
| 网络 | 25 | 8 |
| 流控 | 7 | 1 |
| 安全 | 8 | 2 |
| VPN | 9 | 2 |
| 认证 | 4 | 1 |
| 应用 | 10 | 2 |

详细 API 列表请打开 [`ikuai-api-docs.html`](ikuai-api-docs.html) 查看。

## 技术说明

- 所有操作通过 HTTP POST 到 `/Action/call`，请求体为 JSON 格式
- 认证方式：MD5 密码加密（自动处理 Cookie 会话）
- 支持的操作：`show`（查询）、`add`（新增）、`edit`（编辑）、`del`（删除）

## 许可证

[MIT](LICENSE)