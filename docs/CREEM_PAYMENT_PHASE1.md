# Creem 订阅支付第一阶段

> 分支：`feature/creem-subscription`  
> 状态：本地测试闭环已实现。**未合并 main，未改 Vercel 生产变量，未开启 Creem Live。**  
> 更新：2026-11-02

本阶段是个人练习，不开展真实收费。Pro 只表示订阅身份，不增加聊天次数、积分或自拍权益。

## 0. 上线前必须知道的平台限制

Creem 官方说明把 **AI companion chatbot** 列为不支持品类，生成式图像产品还要求 Moderation API。  
《纸片女友》属于虚拟陪伴聊天，并会生成自拍。因此：

- 当前只允许 **Test Mode** 练习支付闭环。
- 代码在 `CREEM_ENV=live` 或非 `creem_test_` 密钥时直接拒绝启动支付。
- **不要**把这次接入当成可以正式收款的许可。正式售卖前必须先得到 Creem 书面确认；在此之前不要切换 Live Mode。

## 1. 官方资料

| 资料 | 地址 |
|------|------|
| Creem Skill | https://creem.io/SKILL.md |
| 项目内 API Skill | `.cursor/skills/creem-api/`（degit 自 `armitage-labs/creem`） |
| 文档 | https://docs.creem.io/ |
| Better Auth 插件 | https://docs.creem.io/code/sdks/better-auth |
| 快速开始 / 配置 / Webhook / 客户端 / 服务端 | 同目录 `quickstart`、`configuration`、`webhooks`、`client`、`server` |
| 测试模式 | https://docs.creem.io/getting-started/test-mode |

仓库 Skill 把 `subscription.canceled` 简写成“周期末撤销”。已安装插件 **2.0.4** 与最新插件文档一致：`subscription.scheduled_cancel` 保留到 `periodEnd`，`subscription.canceled` 表示订阅已经结束。实现以插件源码和 docs.creem.io 为准。

## 2. 采用的版本

| 包 | 版本 | 说明 |
|----|------|------|
| `better-auth` | `^1.7.15`（未升级） | 插件要求 `^1.5.6`，现有版本满足 |
| `@creem_io/better-auth` | `2.0.4` | 官方 Better Auth 插件 |
| 持久化 | `persistSubscriptions: true` | 使用插件表，不另写一套会员系统 |
| API | 仅 `https://test-api.creem.io` | `testMode: true` 写死，不看 `NODE_ENV` |

现有测试产品：`prod_OkXvdQmLQZ93hsy0vFCp1`（Pro Plan，$9.90/月）。不要新建产品。

## 3. 实现

插件负责：Checkout 创建、客户关联、签名 Webhook、`creem_subscription` 同步、Customer Portal、取消订阅。

因为插件 2.0.4 的下列端点信任客户端传入的 ID，已用 `src/middleware.ts` 关闭，不能直接调用：

| 端点 | 问题 |
|------|------|
| `POST /api/auth/creem/create-checkout` | 可不登录；客户端决定 `productId` 和 customer email |
| `POST /api/auth/creem/create-portal` | `customerId` 可覆盖成别人的客户 |
| `POST /api/auth/creem/cancel-subscription` | 没有本地有效订阅时，`id` 可以指向别人的订阅 |
| `POST /api/auth/creem/retrieve-subscription` | 同上 |
| `POST /api/auth/creem/search-transactions` | `customerId` 可覆盖 |

站内接口只使用服务端 Session：

| 路径 | 作用 |
|------|------|
| `POST /api/billing/checkout` | 固定 `CREEM_PRODUCT_ID`，`referenceId` = 当前用户，已是 Pro 则 409 |
| `POST /api/billing/portal` | 只用数据库里该用户自己的 `creemCustomerId` |
| `POST /api/billing/cancel` | 只取消该用户、该产品的订阅；忽略请求体里的 id |
| `GET /api/billing/status` | 会员身份唯一展示来源 |
| `POST /api/auth/creem/webhook` | 先验签并返回 400，再交给插件持久化 |

成功页 `/billing/success` 只显示“确认中”，轮询 status。没有签名 Webhook 前不会显示 Pro。

会员规则：

- `active` / `trialing` / `paid`：Pro
- `scheduled_cancel` 且 `periodEnd` 未到：仍是 Pro，并标记已取消自动续费
- `expired` / `canceled` / `unpaid` / `past_due`：Free（失败扣款不会显示成 Pro）
- `productId` 不是 `CREEM_PRODUCT_ID`：不计为 Pro

## 4. 数据库

继续使用现有 Neon。原表 `user` / `session` / `account` / `verification` 保留。

新增（`docs/creem-subscription-migration.sql`，已在本地执行，只加列和空表）：

`user` 增加可空列：

- `creemCustomerId` TEXT
- `hadTrial` BOOLEAN

`creem_subscription`：插件字段 `productId`、`referenceId`、`creemCustomerId`、`creemSubscriptionId`、`creemOrderId`、`status`、`periodStart`、`periodEnd`、`cancelAtPeriodEnd`。

`creem_billing_event`：插件不保存退款、争议和拒绝原因。用 webhook id 做主键，重复投递 `ON CONFLICT DO NOTHING`。

回滚：

```sql
ALTER TABLE "user" DROP COLUMN IF EXISTS "creemCustomerId";
ALTER TABLE "user" DROP COLUMN IF EXISTS "hadTrial";
DROP TABLE IF EXISTS creem_billing_event;
DROP TABLE IF EXISTS creem_subscription;
```

未删除原有用户。验收时临时注册的 `creem_*@test.local` 账号已删掉，原有用户仍在。聊天仍在 Cloudflare D1，本次没有迁移匿名记录。

## 5. 环境变量

写入 `.env.local`，不要提交：

| 变量 | 作用 |
|------|------|
| `CREEM_ENV=test` | 只能是 test。`live` 会拒绝启动 |
| `CREEM_API_KEY` | Dashboard → Developers → API Keys，Test，前缀 `creem_test_` |
| `CREEM_WEBHOOK_SECRET` | Test webhook 的签名密钥 |
| `CREEM_PRODUCT_ID` | `prod_OkXvdQmLQZ93hsy0vFCp1` |

不要把密钥发到聊天、日志或 Git。当前 `.env.local` 只有产品和 `CREEM_ENV`，**API Key 与 Webhook Secret 仍为空**。

Webhook 地址：

```text
https://<可公网访问的 HTTPS>/api/auth/creem/webhook
```

本地需要隧道时再用：

```bash
cloudflared tunnel --url http://127.0.0.1:3000
```

把给出的 `https://*.trycloudflare.com/api/auth/creem/webhook` 填到 Creem **Test** webhook。隧道会临时暴露本机站点，用完即关，不要把地址公开。  
生产站点仍开着 Vercel Authentication，Creem 服务器进不去。**不要为了 webhook 关闭整站访问保护。** 这次也没有改生产环境变量。

## 6. 支付流程

1. 未登录访问 `/account`，只能看到登录入口。
2. 登录后点击升级。服务端用 Session 和固定产品创建 Test Checkout。
3. 浏览器进入 Creem 托管页。测试卡可用 `4111 1111 1111 1111`。
4. 回跳 `/billing/success` 时显示确认中。
5. Creem 向 webhook 发送事件。签名失败返回 400，不写会员。
6. `checkout.completed` 写入 `creem_subscription`，并把 `creemCustomerId` 记到当前用户。
7. `/account` 显示 Pro、状态、周期结束时间和是否取消续费。
8. 管理订阅走该用户自己的 Customer Portal。取消自动续费后，插件把状态写成 `scheduled_cancel`，周期结束前仍是 Pro。
9. `subscription.expired` 之后恢复 Free。

## 7. 测试记录（2026-11-02 本地）

真实 Creem Checkout **没有跑通**：缺少 `CREEM_API_KEY`。T03 不能当成端到端付款通过。  
订阅状态用**签名后的测试 Webhook** 写入 Neon，性质是受控模拟，不是 Creem 托管页付款。

| 编号 | 结果 | 说明 |
|------|------|------|
| T01 | 通过 | 未登录购买返回 401 |
| T02 | 未完成 | 已登录调用 checkout，因没有 API Key 返回 503，没有创建 Creem 会话 |
| T03 | 未完成 | 没有进入 Creem 模拟付款页 |
| T04 | 通过 | 正确签名的 webhook 返回 200 |
| T05 | 通过 | Neon 写入 1 行订阅，并写上该用户的 `creemCustomerId` |
| T06 | 通过 | status 返回 Pro |
| T07 | 通过 | 再次读取仍是 Pro |
| T08 | 通过 | 退出再登录仍是 Pro |
| T09 | 通过 | B 账号为 Free；携带 A 的订阅 id 取消返回 404 |
| T10 | 通过 | 打开成功页不会把 Free 变成 Pro；页面写明还不是付款成功 |
| T11 | 通过 | 伪造签名返回 400，`Invalid signature` |
| T12 | 通过 | 同一事件再投递一次，订阅仍是 1 行 |
| T13 | 通过 | `scheduled_cancel` 后仍是 Pro，且 `cancelAtPeriodEnd=true` |
| T14 | 通过 | `expired` 后恢复 Free。随后补发的 `scheduled_cancel` 不会把已到期订阅改回去 |
| T15 | 通过 | 没有本地订阅时，`subscription.unpaid` 不会变成 Pro |
| T16 | 通过 | 退款和争议各记 1 行；重复退款事件不增加行。权限仍看订阅状态 |
| T17 | 通过 | 匿名读取聊天会话 200；匿名访问 `u_*` 返回 403 |
| T18 | 通过 | `/api/chat` SSE 返回 data |
| T19 | 通过 | 自拍缺参仍是 400。没有做真实出图 |
| T20 | 通过 | `tsc --noEmit` 与 `pnpm build` 通过 |
| T21 | 通过 | 提交不含 `.env.local` 和密钥 |
| T22 | 通过 | 未合并 main，未改生产变量，生产部署仍是 Better Auth 阶段 |

插件不安全端点均返回 403。其他产品的 `checkout.completed` 会记 `product_mismatch`，该用户仍显示 Free。

## 8. 安全检查

已核对插件 2.0.4 源码，不能只因为使用官方包就视为安全：

- Checkout、Portal、取消、查询、交易搜索存在资源归属问题，已关闭原端点。
- 产品 ID、用户 ID、客户 ID、订阅 ID 都由服务端决定。
- Webhook 使用原始 body 做 HMAC，错误签名在进入插件前返回 400。
- 成功页不能领取会员。
- `past_due` / `unpaid` 不显示 Pro，避免失败扣款被当成开通。
- 插件对 `scheduled_cancel` 迟到事件有保护：已经 `canceled` 或 `expired` 时不再改回。其他事件仍是后写覆盖，这是插件行为。

## 9. 已处理的问题

- 插件错误签名在 Better Auth 1.7 下实际返回 HTTP 200。增加了更具体的 webhook 路由，先返回 400。
- 取消接口在没有 API Key 时，对无订阅用户也返回 503。改为先判断是不是自己的 Pro，再检查密钥。

## 10. 还未完成

1. 用真实 Test API Key 创建 Checkout，并在 Creem 托管页完成一笔模拟付款。
2. 把 Test webhook 指到隧道或将来单独的预览地址，确认 Creem 主动推送的事件能更新会员。
3. 真实续费、退款、争议的 Creem 后台事件。本次是签名模拟。
4. 自拍真实出图未跑。
5. 正式环境和 Vercel webhook 放行方案。不要关闭整站 SSO。

## 11. 以后如何切换正式支付

只有在明确授权，并且 Creem 已允许这个品类之后，才可以考虑：

1. 使用另一套 Live API Key、Live Product ID、Live Webhook Secret。
2. 单独改代码里的 `testMode` 开关。不要用 `NODE_ENV === "production"` 推断。
3. 先在隔离环境验证，再谈生产变量。
4. 生成式图片若对外售卖，还要接 Creem Moderation API。

在那之前保持 `CREEM_ENV=test`。
