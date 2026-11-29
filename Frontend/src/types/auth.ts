export interface AuthUser {
  fullName: string
  avatarUrl: string | null
  isOtpConfigured: boolean
}

export interface AuthSession {
  user: AuthUser
}
