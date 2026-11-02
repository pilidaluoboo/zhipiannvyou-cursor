"use client";

import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  // 默认请求同源 /api/auth/*
});

export const { signIn, signUp, signOut, useSession } = authClient;
