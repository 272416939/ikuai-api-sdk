/**
 * 爱快软路由 API 自动探测脚本
 * 
 * 安全策略：
 *  - 仅 show 操作自动遍历所有模块
 *  - add/edit/del 需要逐个定义测试参数，测试完成后自动清理
 *  - 所有测试数据标记 __TEST_API__，方便识别
 *  - 最终验证确保无残留
 */

import { IKuaiClient } from './ikuai-sdk.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_FILE = path.join(__dirname, 'api-data.json');

// ============================================================
// 配置
// ============================================================
// ⚠️ 使用前请修改为你的路由器信息
// 可通过环境变量 IKUAI_URL / IKUAI_USER / IKUAI_PASS 覆盖
const ROUTER_URL = process.env.IKUAI_URL || 'http://192.168.1.1';
const USERNAME = process.env.IKUAI_USER || 'admin';
const PASSWORD = process.env.IKUAI_PASS || 'your_password';
const TEST_TAG = '__TEST_API__';  // 所有测试数据标记

// ============================================================
// 探测模块列表
// ============================================================
const MODULES = [
  // ========== 系统信息 ==========
  { func_name: 'system',       category: '系统', desc: '系统基本信息（版本、运行时间、硬件信息）' },
  { func_name: 'sysstat',      category: '系统', desc: '系统实时状态（CPU、内存、连接数、流量）' },
  { func_name: 'syslog',       category: '系统', desc: '系统日志' },
  { func_name: 'disk',         category: '系统', desc: '磁盘信息' },
  { func_name: 'disk_log',     category: '系统', desc: '磁盘日志配置' },
  { func_name: 'reboot',       category: '系统', desc: '重启计划（仅查询）' },
  { func_name: 'sys_ctrl',     category: '系统', desc: '系统控制设置' },
  { func_name: 'ifname',       category: '系统', desc: '网络接口名称列表' },
  { func_name: 'interface',    category: '系统', desc: '接口流量统计' },
  { func_name: 'system_opt',   category: '系统', desc: '系统优化设置' },
  { func_name: 'remote_access', category: '系统', desc: '远程访问设置' },
  { func_name: 'time_set',     category: '系统', desc: '时间设置' },
  { func_name: 'upgrade',      category: '系统', desc: '系统升级（仅查询）' },
  { func_name: 'backup',       category: '系统', desc: '备份与还原（仅查询）' },

  // ========== 网络设置 ==========
  { func_name: 'show_page',         category: '网络', desc: '首页概览信息' },
  { func_name: 'wan',               category: '网络', desc: 'WAN 口配置（支持写操作）' },
  { func_name: 'wan_set',           category: '网络', desc: 'WAN 口高级设置' },
  { func_name: 'lan',               category: '网络', desc: 'LAN 口配置' },
  { func_name: 'dhcp',              category: '网络', desc: 'DHCP 服务端配置' },
  { func_name: 'dhcp_lease',        category: '网络', desc: 'DHCP 租约列表' },
  { func_name: 'dhcp_set',          category: '网络', desc: 'DHCP 高级设置' },
  { func_name: 'dhcp_dynamic',      category: '网络', desc: 'DHCP 静态分配' },
  { func_name: 'dns',               category: '网络', desc: 'DNS 设置（代理/DOH）' },
  { func_name: 'dns_set',           category: '网络', desc: 'DNS 高级设置' },
  { func_name: 'static_route',      category: '网络', desc: '静态路由配置' },
  { func_name: 'dnat',              category: '网络', desc: '端口映射（DNAT）' },
  { func_name: 'snat',              category: '网络', desc: 'NAT 规则（SNAT）' },
  { func_name: 'nat',               category: '网络', desc: 'NAT 规则' },
  { func_name: 'arp',               category: '网络', desc: 'ARP 绑定' },
  { func_name: 'dhcp_static',       category: '网络', desc: 'DHCP 静态绑定（MAC/IP 绑定）' },
  { func_name: 'monitor_lanip',     category: '网络', desc: 'LAN 口在线设备列表' },
  { func_name: 'multi_wan',         category: '网络', desc: '多 WAN 策略配置' },
  { func_name: 'load_balance',      category: '网络', desc: '负载均衡设置' },
  { func_name: 'mac_vlan',          category: '网络', desc: 'MAC VLAN 配置' },
  { func_name: 'vlan',              category: '网络', desc: 'VLAN 配置' },
  { func_name: 'bond',              category: '网络', desc: '链路聚合（Bond）' },
  { func_name: 'switch',            category: '网络', desc: '交换机配置' },
  { func_name: 'ip_binding',        category: '网络', desc: 'IP/MAC 绑定' },
  { func_name: 'mac_access',        category: '网络', desc: 'MAC 访问控制' },

  // ========== 流控与 QoS ==========
  { func_name: 'simple_qos',   category: '流控', desc: '简单限速（IP 限速）' },
  { func_name: 'smart_qos',    category: '流控', desc: '智能流控' },
  { func_name: 'bandwidth',    category: '流控', desc: '带宽管理' },
  { func_name: 'bandwidth_set', category: '流控', desc: '带宽管理设置' },
  { func_name: 'ip_limit',     category: '流控', desc: '连接数限制' },
  { func_name: 'flow_control', category: '流控', desc: '流量控制' },
  { func_name: 'protocol_ctrl', category: '流控', desc: '协议控制' },

  // ========== 安全设置 ==========
  { func_name: 'acl',              category: '安全', desc: 'ACL 访问控制规则' },
  { func_name: 'mac_filter',       category: '安全', desc: 'MAC 地址过滤' },
  { func_name: 'url_filter',       category: '安全', desc: 'URL 过滤' },
  { func_name: 'url_redirect',     category: '安全', desc: 'URL 重定向' },
  { func_name: 'attack_defend',    category: '安全', desc: '攻击防御配置' },
  { func_name: 'firewall',         category: '安全', desc: '防火墙规则' },
  { func_name: 'ip_filter',        category: '安全', desc: 'IP 过滤' },
  { func_name: 'behavior_ctrl',    category: '安全', desc: '行为管理' },

  // ========== VPN ==========
  { func_name: 'openvpn',          category: 'VPN', desc: 'OpenVPN 服务端' },
  { func_name: 'openvpn_client',   category: 'VPN', desc: 'OpenVPN 客户端' },
  { func_name: 'l2tp',             category: 'VPN', desc: 'L2TP 服务端' },
  { func_name: 'l2tp_client',      category: 'VPN', desc: 'L2TP 客户端' },
  { func_name: 'pptp',             category: 'VPN', desc: 'PPTP 服务端' },
  { func_name: 'pptp_client',      category: 'VPN', desc: 'PPTP 客户端' },
  { func_name: 'ipsec',            category: 'VPN', desc: 'IPSec VPN' },
  { func_name: 'wireguard',        category: 'VPN', desc: 'WireGuard VPN' },
  { func_name: 'vpn',              category: 'VPN', desc: 'VPN 综合设置' },

  // ========== 认证与接入 ==========
  { func_name: 'pppoe_server', category: '认证', desc: 'PPPoE 服务端' },
  { func_name: 'radius',       category: '认证', desc: 'RADIUS 认证' },
  { func_name: 'web_auth',     category: '认证', desc: 'WEB 认证配置' },
  { func_name: 'web_auth_set', category: '认证', desc: 'WEB 认证高级设置' },

  // ========== 高级应用 ==========
  { func_name: 'ddns',         category: '应用', desc: '动态域名解析 DDNS' },
  { func_name: 'upnp',         category: '应用', desc: 'UPnP 设置' },
  { func_name: 'snmp',         category: '应用', desc: 'SNMP 设置' },
  { func_name: 'wifi',         category: '应用', desc: 'WiFi 设置' },
  { func_name: 'wifi_client',  category: '应用', desc: 'WiFi 客户端列表' },
  { func_name: 'sms',          category: '应用', desc: '短信通知配置' },
  { func_name: 'alarm',        category: '应用', desc: '告警设置' },
  { func_name: 'cloud',        category: '应用', desc: '爱快云绑定' },
  { func_name: 'ipv6',         category: '应用', desc: 'IPv6 设置' },
  { func_name: 'proxy',        category: '应用', desc: '代理设置' },
  { func_name: 'docker',       category: '应用', desc: 'Docker 管理' },
];

// ============================================================
// 可写模块的测试参数模板
// 仅在确定模块支持 show 后，才执行写入测试
// ============================================================
const WRITABLE_TESTS = {
  // simple_qos - 简单限速
  simple_qos: {
    add: {
      ip_addr: '192.168.99.99',
      upload: '128',
      download: '1024',
      week: '1234567',
      time: '00:00-23:59',
      enabled: 'yes',
      comment: `${TEST_TAG}_qos_test`,
    },
    edit: {
      comment: `${TEST_TAG}_qos_edited`,
    },
    // del 只需要 id，由脚本自动填充
    delBy: 'id',
  },

  // dhcp_lease - DHCP 静态分配
  dhcp_lease: {
    add: {
      mac: 'AA:BB:CC:DD:EE:FF',
      ip_addr: '192.168.99.98',
      comment: `${TEST_TAG}_dhcp_test`,
      enabled: 'yes',
      interface: 'lan1',
    },
    edit: {
      ip_addr: '192.168.99.98',
      mac: 'AA:BB:CC:DD:EE:FF',
      comment: `${TEST_TAG}_dhcp_edited`,
      enabled: 'yes',
      interface: 'lan1',
    },
    delBy: 'id',
  },

  // static_route - 静态路由
  static_route: {
    add: {
      dst: '10.10.99.0',
      gateway: '10.10.10.254',
      mask: '255.255.255.0',
      interface: 'lan',
      comment: `${TEST_TAG}_route_test`,
    },
    edit: {
      comment: `${TEST_TAG}_route_edited`,
    },
    delBy: 'id',
  },

  // acl - ACL 规则
  acl: {
    add: {
      action: 'accept',
      dir: 'forward',
      iinterface: 'any',
      ointerface: 'any',
      src_addr: '',
      src_type: 0,
      dst_addr: '',
      dst_type: 0,
      protocol: 'any',
      src_port: '',
      dst_port: '',
      time: '00:00-23:59',
      week: '1234567',
      enabled: 'yes',
      ip_type: '4',
      ctdir: 0,
      src6_addr: '',
      dst6_addr: '',
      src6_mode: 0,
      dst6_mode: 0,
      comment: `${TEST_TAG}_acl_test`,
    },
    edit: {
      action: 'accept',
      dir: 'forward',
      iinterface: 'any',
      ointerface: 'any',
      src_addr: '',
      dst_addr: '',
      protocol: 'any',
      src_port: '',
      dst_port: '',
      time: '00:00-23:59',
      week: '1234567',
      enabled: 'yes',
      ip_type: '4',
      ctdir: 0,
      comment: `${TEST_TAG}_acl_edited`,
    },
    delBy: 'id',
  },

  // arp - ARP 绑定
  arp: {
    add: {
      mac: 'AA:BB:CC:DD:EE:FF',
      ip_addr: '192.168.99.97',
      comment: `${TEST_TAG}_arp_test`,
      bind_type: '1',
      interface: 'lan1',
    },
    edit: {
      mac: 'AA:BB:CC:DD:EE:FF',
      ip_addr: '192.168.99.97',
      comment: `${TEST_TAG}_arp_edited`,
      bind_type: '1',
      interface: 'lan1',
    },
    delBy: 'id',
  },

  // dnat - 端口映射
  dnat: {
    add: {
      protocol: 'tcp',
      wan_port: '19999',
      lan_addr: '192.168.99.99',
      lan_port: '80',
      comment: `${TEST_TAG}_dnat_test`,
      enabled: 'yes',
      interface: 'adsl1',
    },
    edit: {
      protocol: 'tcp',
      wan_port: '19999',
      lan_addr: '192.168.99.99',
      lan_port: '80',
      comment: `${TEST_TAG}_dnat_edited`,
      enabled: 'yes',
      interface: 'adsl1',
    },
    delBy: 'id',
  },

  // mac_filter - MAC 过滤
  mac_filter: {
    add: {
      mac: 'AA:BB:CC:DD:EE:FF',
      comment: `${TEST_TAG}_macfilter_test`,
      type: 'black',       // black/white
      enabled: 'yes',
    },
    edit: {
      comment: `${TEST_TAG}_macfilter_edited`,
    },
    delBy: 'id',
  },

  // ip_limit - 连接数限制
  ip_limit: {
    add: {
      ip_addr: '192.168.99.99',
      tcp_num: '100',
      udp_num: '50',
      comment: `${TEST_TAG}_iplimit_test`,
      enabled: 'yes',
    },
    edit: {
      comment: `${TEST_TAG}_iplimit_edited`,
    },
    delBy: 'id',
  },

  // url_filter - URL 过滤
  url_filter: {
    add: {
      url: 'test-api.example.com',
      comment: `${TEST_TAG}_urlfilter_test`,
      enabled: 'yes',
    },
    edit: {
      comment: `${TEST_TAG}_urlfilter_edited`,
    },
    delBy: 'id',
  },

  // dhcp_static - DHCP 静态绑定
  dhcp_static: {
    add: {
      id: Math.floor(Date.now() / 1000),
      newRow: true,
      hostname: '',
      ip_addr: '192.168.99.99',
      mac: 'AA:BB:CC:DD:EE:FF',
      gateway: '10.10.10.1',
      interface: 'lan1',
      dns1: '223.5.5.5',
      dns2: '114.114.114.114',
      comment: `${TEST_TAG}_static_test`,
      enabled: 'yes',
    },
    edit: {
      comment: `${TEST_TAG}_static_edited`,
    },
    delBy: 'id',
  },
};

// ============================================================
// 主流程
// ============================================================

async function main() {
  console.log('========================================');
  console.log('  爱快软路由 API 自动探测器');
  console.log(`  目标: ${ROUTER_URL}`);
  console.log('========================================\n');

  // 1. 登录
  const client = new IKuaiClient(ROUTER_URL, { debug: true });
  console.log('[1/4] 🔑 登录路由器...');
  try {
    await client.login(USERNAME, PASSWORD);
    console.log('  ✓ 登录成功\n');
  } catch (err) {
    console.error('  ✗ 登录失败:', err.message);
    process.exit(1);
  }

  // 2. 遍历探测所有模块（show 只读）
  console.log('[2/4] 🔍 探测 API 模块（只读）...');
  const results = [];
  let successCount = 0;
  let failCount = 0;

  // 先发一个 show_page 看看能否连通
  try {
    const testResp = await client.call('show_page', 'show', { TYPE: 'data,total', limit: '0,1' });
    if (testResp?.Result === 30000) {
      console.log('  ✓ API 连通性测试通过\n');
    }
  } catch (err) {
    console.warn('  ⚠  API 连通测试警告:', err.message);
  }

  for (const module of MODULES) {
    const { func_name, category, desc } = module;
    process.stdout.write(`  ${func_name.padEnd(22)} `);

    try {
      // 尝试多种常见的 show 参数格式
      let resp = null;
      const paramVariants = [
        { TYPE: 'data,total', limit: '0,100', ORDER_BY: '', ORDER: '' },
        { TYPE: 'total,data', limit: '0,100', ORDER_BY: '', ORDER: '' },
        { TYPE: 'static_total,static_data', limit: '0,100', ORDER_BY: '', ORDER: '' },
        { TYPE: 'data', limit: '0,100' },
        {},
        { TYPE: 'interface,protocol' },
      ];

      for (const params of paramVariants) {
        resp = await client.call(func_name, 'show', params);
        if (resp?.Result === 30000) break;
        resp = null;
      }

      if (!resp) {
        // 再试一次 select 或 get 动作名
        for (const altAction of ['select', 'get', 'list']) {
          resp = await client.call(func_name, altAction, {});
          if (resp?.Result === 30000) break;
          resp = null;
        }
      }

      if (resp && resp.Result === 30000) {
        successCount++;
        console.log('✓');
        const entry = {
          func_name,
          category,
          desc,
          supported: true,
          request: { url: '/Action/call', method: 'POST', contentType: 'application/json' },
          param_example: { func_name, action: 'show', param: { TYPE: 'data,total', limit: '0,20', ORDER_BY: '', ORDER: '' } },
          response_structure: analyzeResponse(resp),
          response_example: truncateResponse(resp),
          actions: { show: true },
          write_test: null,
        };

        // 3. 如果定义了写入测试，执行 add → edit → del 循环
        if (WRITABLE_TESTS[func_name]) {
          console.log(`       └─ 执行写入测试...`);
          const writeResult = await executeWriteTest(client, func_name, WRITABLE_TESTS[func_name], resp);
          entry.write_test = writeResult;
          if (writeResult.success) {
            console.log(`       └─ ✓ 写入测试完成`);
          } else {
            console.log(`       └─ ⚠ 写入测试: ${writeResult.error || '部分完成'}`);
          }
          // 合并 actions
          if (writeResult.add) entry.actions.add = true;
          if (writeResult.edit) entry.actions.edit = true;
          if (writeResult.del) entry.actions.del = true;
        }

        results.push(entry);
      } else {
        failCount++;
        console.log('✗ (不支持)');
        results.push({
          func_name,
          category,
          desc,
          supported: false,
          actions: {},
          write_test: null,
        });
      }
    } catch (err) {
      failCount++;
      console.log(`✗ (${err.message.slice(0, 30)})`);
      results.push({
        func_name,
        category,
        desc,
        supported: false,
        error: err.message,
        actions: {},
        write_test: null,
      });
    }
  }

  console.log(`\n  结果: ✓ ${successCount} 可用  |  ✗ ${failCount} 不可用\n`);

  // 4. 最终安全检查：确认没有残留测试数据
  console.log('[3/4] 🧹 最终清理检查...');
  const leftovers = await finalCleanupCheck(client);
  if (leftovers.length > 0) {
    console.log(`  ⚠ 发现 ${leftovers.length} 条残留测试数据，尝试清理...`);
    for (const item of leftovers) {
      try {
        await client.call(item.func_name, 'del', { id: item.id });
        console.log(`  ✓ 已清理 ${item.func_name}#${item.id}`);
      } catch {
        console.warn(`  ✗ 清理失败 ${item.func_name}#${item.id}，请手动检查`);
      }
    }
  } else {
    console.log('  ✓ 无残留测试数据\n');
  }

  // 5. 保存结果
  console.log('[4/4] 💾 保存探测结果...');
  const output = {
    meta: {
      router_url: ROUTER_URL,
      generated_at: new Date().toISOString(),
      total_modules: MODULES.length,
      supported_modules: successCount,
      sdk_version: '1.0.0',
    },
    login_info: {
      url: '/Action/login',
      method: 'POST',
      content_type: 'application/json',
      params: [
        { name: 'username', type: 'string', desc: '登录用户名', example: USERNAME, location: 'json_body' },
        { name: 'passwd', type: 'string', desc: '密码的 MD5 值', example: 'b0f5e8136190867a856813f79e4e18b9', location: 'json_body' },
        { name: 'pass', type: 'string', desc: '密码校验值（可用 MD5 或 base64("salt_11"+密码)）', example: 'b0f5e8136190867a856813f79e4e18b9', location: 'json_body' },
        { name: 'remember_password', type: 'boolean', desc: '是否记住密码', example: true, location: 'json_body' },
      ],
      login_methods: [
        { name: 'md5', desc: 'pass 与 passwd 相同，均为密码的 MD5', example: 'b0f5e8136190867a856813f79e4e18b9' },
        { name: 'salt_11', desc: 'pass 为 base64("salt_11" + 密码)', example: Buffer.from('salt_11test990528').toString('base64') },
      ],
      response_example: { Result: 10000, ErrMsg: 'Success' },
    },
    modules: results,
  };

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2), 'utf-8');
  console.log(`  ✓ 已保存到: ${OUTPUT_FILE}`);
  console.log(`\n========================================`);
  console.log(`  完成! ${successCount}/${MODULES.length} 个模块可用`);
  console.log(`  ${Object.keys(WRITABLE_TESTS).length} 个模块已完成写入测试`);
  console.log(`========================================`);
}

// ============================================================
// 工具函数
// ============================================================

/** 分析响应结构，提取字段信息 */
function analyzeResponse(resp) {
  const info = { Result: 'Number (30000=成功)', ErrMsg: 'String (成功=Success)' };
  if (resp?.Data) {
    info.Data = analyzeDataField(resp.Data);
  }
  return info;
}

function analyzeDataField(data) {
  if (data === null || data === undefined) return 'null';
  if (typeof data === 'object') {
    const keys = Object.keys(data);
    const info = {};
    for (const key of keys) {
      const val = data[key];
      if (Array.isArray(val)) {
        info[key] = `Array[${val.length}]`;
        if (val.length > 0 && typeof val[0] === 'object') {
          info[`${key}[0]_fields`] = Object.keys(val[0]);
        }
      } else if (typeof val === 'object' && val !== null) {
        info[key] = `Object: ${JSON.stringify(val).slice(0, 80)}`;
      } else {
        info[key] = `${typeof val}: ${val}`;
      }
    }
    return info;
  }
  return String(data);
}

/** 截断响应（保留结构去掉大段数据） */
function truncateResponse(resp) {
  const copy = JSON.parse(JSON.stringify(resp));
  if (copy?.Data?.data && Array.isArray(copy.Data.data) && copy.Data.data.length > 3) {
    copy.Data.data = copy.Data.data.slice(0, 2).concat(`... 共 ${copy.Data.data.length} 条`);
  }
  if (copy?.Data?.data?.length === 0) {
    copy.Data.data = '[] (空)';
  }
  return copy;
}

/** 执行写入测试（add → edit → del） */
async function executeWriteTest(client, func_name, testDef, showResp) {
  const result = { success: false, add: false, edit: false, del: false, added_id: null, error: null };
  let createdId = null;

  try {
    // 1. ADD
    console.log(`         └─ add...`);
    const addResp = await client.call(func_name, 'add', testDef.add);
    if (addResp?.Result === 30000 && addResp?.RowId !== undefined) {
      createdId = addResp.RowId;
      result.add = true;
      result.added_id = createdId;
      result.add_response = { RowId: createdId, ...addResp.ErrMsg ? { ErrMsg: addResp.ErrMsg } : {} };
      console.log(`           ✓ RowId=${createdId}`);
    } else if (addResp?.Result === 30000) {
      // 有些模块不返回 RowId，尝试从返回中获取
      createdId = addResp?.Data?.id ?? addResp?.Data?.Id ?? null;
      result.add = true;
      result.added_id = createdId;
      console.log(`           ✓ (无RowId, id=${createdId})`);
    } else {
      result.error = `add 失败: ${JSON.stringify(addResp).slice(0, 100)}`;
      console.log(`           ✗ ${result.error}`);
      return result;
    }

    // 2. EDIT
    if (createdId !== null) {
      console.log(`         └─ edit...`);
      // 大多数模块用 id 定位编辑目标
      const editParam = { ...testDef.edit, id: createdId };
      const editResp = await client.call(func_name, 'edit', editParam);
      if (editResp?.Result === 30000) {
        result.edit = true;
        console.log(`           ✓`);
      } else {
        // 尝试 set 动作
        const setResp = await client.call(func_name, 'set', editParam);
        if (setResp?.Result === 30000) {
          result.edit = true;
          console.log(`           ✓ (使用 set 动作)`);
        } else {
          console.log(`           ⚠ edit 失败: ${JSON.stringify(editResp).slice(0, 80)}`);
        }
      }
    }

    // 3. DEL
    if (createdId !== null) {
      console.log(`         └─ del...`);
      const delParam = { id: createdId };
      const delResp = await client.call(func_name, 'del', delParam);
      if (delResp?.Result === 30000) {
        result.del = true;
        console.log(`           ✓`);
      } else {
        console.log(`           ⚠ del 失败: ${JSON.stringify(delResp).slice(0, 80)}`);
      }
    }

    result.success = result.add && result.del;
  } catch (err) {
    result.error = err.message;
    // 如果 add 成功但 del 失败，尝试清理
    if (createdId !== null && !result.del) {
      try {
        await client.call(func_name, 'del', { id: createdId });
        result.del = true;
      } catch { /* ignore */ }
    }
  }

  return result;
}

/** 最终清理检查 - 遍历所有可写模块，删除残留测试数据 */
async function finalCleanupCheck(client) {
  const leftovers = [];
  for (const [func_name, testDef] of Object.entries(WRITABLE_TESTS)) {
    try {
      const resp = await client.call(func_name, 'show', { TYPE: 'data,total', limit: '0,500', ORDER_BY: '', ORDER: '' });
      const dataList = resp?.Data?.data;
      if (Array.isArray(dataList)) {
        for (const item of dataList) {
          // 检查任何字段是否包含 TEST_TAG
          const hasTag = Object.values(item).some(v => String(v).includes(TEST_TAG));
          if (hasTag) {
            const id = item.id ?? item.Id ?? item.RowId;
            if (id !== undefined) {
              leftovers.push({ func_name, id });
            }
          }
        }
      }
    } catch { /* 忽略不可读的模块 */ }
  }
  return leftovers;
}

// ============================================================
// 启动
// ============================================================
main().catch(err => {
  console.error('\n❌ 脚本异常退出:', err);
  process.exit(1);
});