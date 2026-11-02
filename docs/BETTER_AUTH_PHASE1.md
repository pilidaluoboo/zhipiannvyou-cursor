# Better Auth 第一阶段｜开发说明与交接

> 分支：`feature/better-auth` → 合并 `main` 后生产部署  
> 状态：**已部署 Vercel 生产（仍保留 Vercel Authentication SSO）**  
> 更新：2026-11-02

本文档供 Cursor / Codex 交替接手使用。**不要**把本阶段直接合入 main 或部署正式站；**不要**关闭 Vercel Authentication；**不要**迁移或删除现有匿名聊天数据。

---

## 1. 当前技术架构

| 层级 | 技术 | 说明 |
|------|------|------|
| Web | Next.js 16 App Router + React 19 | 现有聊天/自拍/TTS 不变 |
| 认证 | better-auth `^1.7.15` | 邮箱+密码；Cookie Session |
| 认证库 | Neon PostgreSQL（`DATABASE_URL`） | 仅存认证四表 |
| 聊天持久化 | Cloudflare Worker + D1（`CHAT_STORE_*`） | 仍按 `deviceId + girlfriendId` |
| 登录绑定 | `deviceId = u_<userId>` | 服务端强制覆盖客户端传入值 |
| 匿名演示 | 浏览器本地匿名 `deviceId` | 未登录可继续聊；与 `u_*` 隔离 |
| 生产门禁 | Vercel Authentication（SSO） | **保持开启**；与 Better Auth 正交 |

### 关键文件

```
src/lib/auth.ts                 # Better Auth 服务端（Pool + Neon）
src/lib/auth-client.ts          # 客户端 createAuthClient
src/lib/auth-device.ts          # userScopedDeviceId / isUserScopedDeviceId
src/app/api/auth/[...all]/route.ts
src/app/login/page.tsx
src/app/register/page.tsx
src/components/auth-bar.tsx
src/app/api/chat-session/route.ts   # Session 鉴权 + 强制 u_<userId>
src/app/chat/[id]/page.tsx          # useSession 决定 deviceId
docs/better-auth-migration-draft.sql
```

### 环境变量（仅本地 `.env.local`，勿提交）

| 变量 | 用途 |
|------|------|
| `DATABASE_URL` | Neon 连接串 |
| `BETTER_AUTH_SECRET` | ≥32 字符，签署 session |
| `BETTER_AUTH_URL` | 如 `http://localhost:3000` |

占位见 `.env.example`。生产未配置本阶段变量。

---

## 2. 本阶段已完成功能

- [x] 邮箱注册 / 登录 / 退出
- [x] Cookie Session 持久化（刷新后仍登录）
- [x] Neon 四张认证表迁移（Kysely / Better Auth schema）
- [x] 登录用户聊天绑定 `u_<userId>`（服务端强制，防伪造）
- [x] 匿名聊天继续可用；匿名禁止访问 `u_*`（403）
- [x] 账号间数据隔离（A 伪造 B 的 deviceId 仍只能读写自己的会话）
- [x] 不迁移、不删除历史匿名数据
- [x] 原有 `/api/chat` SSE 流式对话可用（本阶段未改鉴权）

未做（明确留给后续）：邮箱验证、密码重置、OAuth、生产部署、关闭 Vercel Auth、匿名→登录数据合并。

---

## 3. Neon 数据库表结构

已在 Neon 执行（与 `docs/better-auth-migration-draft.sql` 一致）：

| 表 | 作用 |
|----|------|
| `user` | 用户：id / name / email(unique) / emailVerified / image / timestamps |
| `session` | Cookie 会话：token(unique) / expiresAt / userId → user CASCADE |
| `account` | 凭据：providerId + password（邮箱密码）/ OAuth 预留字段 |
| `verification` | 验证码/令牌预留（本阶段未启用邮箱验证） |

**未改动**任何 D1 / R2 / 业务聊天表。聊天仍在 Chat Store Worker。

---

## 4. 数据隔离规则（实现要点）

1. **已登录**：`auth.api.getSession` 成功 → `deviceId` 强制为 `u_${user.id}`，忽略 body/query 中的伪造值。
2. **未登录**：使用客户端匿名 `deviceId`；若以 `u_` 开头 → **403**。
3. **Auth DB 短暂失败**：若客户端已带 `u_*` → **503**；纯匿名请求降级继续（避免 Neon 抖动拖垮演示聊天）。
4. **登录前后数据不自动合并**：匿名记录留在原 `deviceId`；登录后是新的 `u_*` 命名空间。

---

## 5. 验收测试结果（2026-11-02 本地）

环境：`pnpm dev` @ `http://127.0.0.1:3000`，Neon 已连通。

| # | 用例 | 结果 |
|---|------|------|
| 1 | 注册账号 A / B | 通过 |
| 2 | get-session 返回用户 | 通过 |
| 3 | A/B 分别 PUT 不同消息 | 通过 |
| 4 | A GET 仅见 A；B 仅见 B | 通过 |
| 5 | A 伪造 `deviceId=u_B` 仍读到 A 数据 | 通过（隔离） |
| 6 | 匿名 PUT/GET | 通过 |
| 7 | 匿名访问 `u_*` → 403 | 通过 |
| 8 | 退出后 get-session 为空 | 通过 |
| 9 | 再登录后仍能读到原 `u_*` 数据 | 通过 |
| 10 | 浏览器登录 → 回首页显示「退出」 | 通过 |
| 11 | 刷新首页仍保持登录 | 通过 |
| 12 | `/api/chat` SSE 流式回复 | 通过 |
| 13 | `/login` `/register` 页面 200 | 通过 |
| 14 | `tsc --noEmit` | 通过 |

自拍：本阶段未改生成链路；仅确认缺参仍 400。完整自拍 UI 回归依赖 Seedream/代理环境，未在本次强制跑通付费出图。

---

## 6. 已知剩余风险 / 技术债

1. **未开邮箱验证**（`requireEmailVerification: false`）— 仅适合内部测试。
2. **无密码重置 / 无注册限流** — 正式开放前需补。
3. **`trustedOrigins` 仅 localhost** — 上线 Preview/生产必须补域名。
4. **`pg.Pool` 常驻** — Serverless 冷启动/连接数需观察；可后续换 Neon serverless driver。
5. **`/api/chat`、`/api/generate-selfie` 等仍无登录强制** — 演示友好；防滥用仍靠现有 rate limit / 密钥，正式化时再收紧。
6. **生产仍靠 Vercel Authentication** — Better Auth 未上线；勿关 SSO。
7. **本地 Ark**：若走 Worker 反代且 `ARK_PROXY_SECRET` 为空会 401；本地可用官方 `ARK_BASE_URL=https://ark.cn-beijing.volces.com/api/v3`。

---

## 7. 后续待开发（建议顺序）

1. 邮箱验证 + 密码重置（接 Resend）
2. Preview/生产 `BETTER_AUTH_URL` / `trustedOrigins` / `DATABASE_URL`（**单独评审后再配，勿随手改生产**）
3. 可选：匿名会话在用户确认后「认领」到账号（需产品设计，禁止静默覆盖）
4. OAuth（Google 等）— `auth.ts` 已留注释位
5. 合并 main / 部署 — **仅在产品明确批准后**

---

## 8. 本地启动检查清单

1. `.env.local` 含 `DATABASE_URL`、`BETTER_AUTH_SECRET`、`BETTER_AUTH_URL`
2. `pnpm install`（含 `better-auth`、`pg`）
3. `pnpm dev --port 3000`
4. 打开 `/register` 或 `/login`；首页 AuthBar 可退出
5. 未登录直接进 `/chat/<id>` 仍可聊

---

## 9. Git 约定

- 工作分支：`feature/better-auth`
- **禁止**提交 `.env.local` / 密钥 / 数据库密码
- **禁止**本阶段擅自合并 `main` 或生产部署
