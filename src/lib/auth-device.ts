/**
 * 登录用户会话存储键：与匿名 deviceId 隔离。
 * 格式固定，便于服务端强制校验，防止客户端伪造他人 userId。
 */
export function userScopedDeviceId(userId: string): string {
  return `u_${userId}`;
}

export function isUserScopedDeviceId(deviceId: string): boolean {
  return deviceId.startsWith("u_") && deviceId.length > 2;
}
