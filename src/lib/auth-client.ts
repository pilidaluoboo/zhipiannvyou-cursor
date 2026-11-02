"use client";

import { creemClient } from "@creem_io/better-auth/client";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  // 默认请求同源 /api/auth/*
  // 插件端点里不安全的 checkout/portal/cancel 已由 middleware 关闭
  plugins: [creemClient()],
});

export const { signIn, signUp, signOut, useSession } = authClient;
