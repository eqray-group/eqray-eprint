# 易云印 C 端（uni-app）

基于 [unibest](https://unibest.tech) 初始化的会员端工程，一套代码同时跑微信小程序与 H5。

技术栈：uni-app + Vue 3 + TypeScript + Vite 5 + UnoCSS + Pinia + unibest 4.x。

## 快速开始

```bash
cd templates/uni-app
pnpm install

# H5（默认 9000 端口）
pnpm dev:h5

# 微信小程序：编译后用微信开发者工具导入 dist/dev/mp-weixin
pnpm dev:mp
```

> `pnpm install` 的 `prepare` 脚本会执行 `git init && husky`，在模板里生成子仓库；
> 本工程已删除该 `.git`，重新安装后若再次生成，手动删掉 `templates/uni-app/.git` 即可。

常用校验：

```bash
pnpm type-check   # vue-tsc，需先生成过 src/types（跑一次 dev 或 build）
pnpm lint         # eslint
pnpm build:h5     # H5 生产构建
pnpm build:mp     # 小程序生产构建
```

## 后端地址

在 `env/.env` 配置，改完重启 dev：

```ini
VITE_SERVER_BASEURL = 'http://127.0.0.1:22222'
VITE_AUTH_MODE = 'double'
```

- 后端 `config/cors.go` 已放开 `allowed_origins = *`，H5 可直接跨域访问；
- 小程序真机/开发者工具需在「详情 → 本地设置」勾选 **不校验合法域名**，正式发布时把后端域名加到微信后台的 request 合法域名。

## 登录

H5 与小程序统一走 **手机号 + 短信验证码**：

| 接口 | 说明 |
| --- | --- |
| `POST /api/v1/client/member/auth/sms-code` | 发送验证码，同号 60 秒一次、每天 10 次 |
| `POST /api/v1/client/member/auth/sms-login` | 登录，手机号未注册时自动创建会员 |
| `POST /api/v1/client/member/auth/refresh` | 刷新令牌（双 token 模式） |
| `GET /api/v1/client/member/auth/me` | 当前会员信息 |
| `POST /api/v1/client/member/auth/logout` | 退出登录 |

注意短信要真的发得出来，需要后台先配好「基础设施 → 短信渠道」与「短信模板」，
登录模板 code 是 `member_sms_login`（参数名为 `code`）。

## 已实现页面

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 登录 | `pages/login/index` | 手机号 + 验证码，协议勾选、60 秒倒计时 |
| 首页 | `pages/index/index` | 门店列表（审核通过且营业中），点击进入下单 |
| 下单 | `pages/print/create` | 上传 PDF/DOCX/图片、按可售组合选参数、预估金额、提交并支付 |
| 我的订单 | `pages/order/index` | 订单列表、状态、取件码、金额 |
| 订单详情 | `pages/order/detail` | 取件码放大、打印明细、待支付重新付款、支付后轮询 |
| 钱包 | `pages/wallet/index` | 余额、收支流水、充值（快捷金额 + 自定义） |
| 我的 | `pages/me/me` | 会员昵称/手机号、订单与钱包入口、退出登录 |

未登录时统一由 `src/router/interceptor.ts`（跳转）与 `src/router/permission.ts`（H5 直连）
拦回登录页，白名单在 `src/router/config.ts` 的 `EXCLUDE_LOGIN_PATH_LIST`。

## 关键约定

- 令牌存 Pinia（持久化），`Authorization: Bearer <accessToken>` 由 `src/http/interceptor.ts` 自动加；
  401 时 `src/http/http.ts` 自动用 refreshToken 续期并重放请求；
- 接口统一 `src/api/*.ts`，页面不直接写 URL；后端成功码是 `0`，已被 `isSuccessResultCode` 覆盖；
- 业务字段：金额一律「分」，展示时 `/100` 保留两位；ID 是雪花 ID，前端一律按字符串处理；
- 底部导航只有「首页 / 我的」两项（`src/tabbar/config.ts`），订单页从首页或「我的」进入。

## 支付说明

下单 / 重新支付 / 充值都由服务端创建支付单并返回调起参数，前端按渠道处理：

| 渠道 | 场景 | 处理方式 |
| --- | --- | --- |
| `wechat_mini` | 微信小程序 | `uni.requestPayment` 调起微信支付（**需要会员已绑定微信 openid**） |
| `wechat_h5` | 手机浏览器 | 返回 `mwebUrl`，直接跳转微信收银台 |
| `alipay_wap` | 手机浏览器 | 返回 `mwebUrl`，跳转支付宝 |
| `balance` | 全部 | 服务端直接扣余额，`paid = true` 即成功 |

H5 跳出收银台后由订单详情页轮询订单状态兜底，避免回调延迟导致误显示未支付。

小程序支付依赖 openid：需要在会员中心完成微信绑定（`POST /client/member/auth/social/bind`），
后端创建支付单时才能拿到 `openid`；仅短信登录的会员暂时只能走余额支付。

## 待办

- 小程序微信绑定（`uni.login` 拿 code → `social/bind`），让小程序端也能走微信支付；
- 首页轮播图（`GET /client/print/shops/{id}/banners` 接口已备）与门店详情；
- 收货地址管理（`/client/member/addresses` 已实现，打印业务暂时用不到）；
- 模板自带的示例页（`pages/about`、`api/foo*`、`service/*`、`.agents`、`hermes` 等）可以删除，
  当前保留是为了不破坏 unibest 的目录约定。
