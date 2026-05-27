import jwt from 'jsonwebtoken'

const SECRET = process.env.JWT_SECRET!

export type GuardianTokenPayload = {
  token_type: 'guardian'
  token_id: string
  guardian_id: string
  student_id: string
}

export type AuthorizationTokenPayload = {
  token_type: 'authorization'
  token_id: string
  authorization_id: string
  student_id: string
}

export type TokenPayload = GuardianTokenPayload | AuthorizationTokenPayload

export function signGuardianToken(payload: Omit<GuardianTokenPayload, 'token_type'>): string {
  return jwt.sign({ ...payload, token_type: 'guardian' }, SECRET)
  // No expiration — permanent physical card
}

export function signAuthorizationToken(
  payload: Omit<AuthorizationTokenPayload, 'token_type'>,
  expiresAt: Date,
): string {
  return jwt.sign({ ...payload, token_type: 'authorization' }, SECRET, {
    expiresIn: Math.floor((expiresAt.getTime() - Date.now()) / 1000),
  })
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, SECRET) as TokenPayload
}
