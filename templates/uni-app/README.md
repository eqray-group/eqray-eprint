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

## 当前页面

工程已清空历史页面，**只保留首页**，用于重新设计信息架构：

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 首页 | `pages/index/index` | 门店列表（审核通过且营业中），按当前位置距离排序并显示距离 |

- 底部导航已关闭（`src/tabbar/config.ts` 改为 `NO_TABBAR`），只有一个页面时不需要 tabbar；
- 路由白名单 `src/router/config.ts` 暂时只放行首页；登录页 `/pages/login/index` 路径常量已预留，
  重新加登录页时把文件补回、白名单登记即可，拦截逻辑不用改；
- 拦截器（`router/interceptor.ts`、`router/permission.ts`）、API 层（`src/api/*`）、
  token 与会员 store、支付封装（`src/service/payment.ts`）都保留，新增页面可以直接复用；
- 原登录、门店详情、下单、订单、钱包、我的等页面的实现已在 git 历史中，需要时可按提交找回。

## 关键约定

- 令牌存 Pinia（持久化），`Authorization: Bearer <accessToken>` 由 `src/http/interceptor.ts` 自动加；
  401 时 `src/http/http.ts` 自动用 refreshToken 续期并重放请求；
- 接口统一 `src/api/*.ts`，页面不直接写 URL；后端成功码是 `0`，已被 `isSuccessResultCode` 覆盖；
- 业务字段：金额一律「分」，展示时 `/100` 保留两位；ID 是雪花 ID，前端一律按字符串处理；
- 底部导航当前关闭（`NO_TABBAR`），新增 tabbar 页面时在 `src/tabbar/config.ts` 补配置并切换策略。

## 支付说明

下单 / 重新支付 / 充值都由服务端创建支付单并返回调起参数，前端按渠道处理：

| 渠道 | 场景 | 处理方式 |
| --- | --- | --- |
| `wechat_mini` | 微信小程序 | `uni.requestPayment` 调起微信支付（**需要会员已绑定微信 openid**） |
| `wechat_h5` | 手机浏览器 | 返回 `mwebUrl`，直接跳转微信收银台 |
| `alipay_wap` | 手机浏览器 | 返回 `mwebUrl`，跳转支付宝 |
| `balance` | 全部 | 服务端直接扣余额，`paid = true` 即成功 |

H5 跳出收银台后应由订单详情页轮询订单状态兜底，避免回调延迟导致误显示未支付
（订单相关页面当前已清空，`src/api/order.ts`、`src/api/pay.ts` 与支付封装仍可直接复用）。

小程序支付依赖 openid：下单 / 重新支付前会静默 `uni.login` + `social/bind` 完成绑定，
后端创建支付单时自动取会员绑定的 openid，失败不阻断流程（仅余额支付可用）。

## 取消订单

`POST /client/print/orders/{orderNo}/cancel`（`body: { reason? }`）：

| 订单状态 | 行为 |
| --- | --- |
| 待支付（0） | 直接置「已取消」并取消未派发的任务 |
| 待打印（1，已支付未开始打印） | 发起全额原路退款，订单转「退款中」，回调后转「已退款」 |
| 打印中 / 待取件 / 已完成 | 拒绝，提示「订单已开始打印，无法取消，请联系门店处理」 |

接口与文案已就绪，订单相关页面当前已清空，重新接入时在详情页调用 `cancelOrder()` 即可；
退款场景取消后建议轮询到「已退款」再提示。

## 距离与折扣

- 首页在拿到 `uni.getLocation` 定位后，用 Haversine 在前端算距离并升序排列；用户拒绝授权或浏览器不支持时
  静默降级为按名称排序（工具函数在 `src/utils/geo.ts`）。门店经纬度是 GCJ-02，与微信/高德坐标系一致。
- 会员卡折扣来自 `GET /api/v1/client/member/card`（`discountPercent` 95 = 9.5 折）：
  会员卡接口（`src/api/member.ts`）已就绪，页面重新接入时展示卡名、折扣与有效期即可，
下单页可按折扣展示折后预估价，**最终金额以服务端结算为准**。

## 待办

- 模板自带的示例代码（`api/foo*`、`service/*`、`.agents`、`hermes` 等）可以继续清理，
  当前保留是为了不破坏 unibest 的目录约定；
- 按新的信息架构重新设计页面，登录、门店详情、下单、订单、钱包等实现可在 git 历史中找回。
