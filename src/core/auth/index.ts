export { AuthProvider } from './AuthProvider';
export { listSignInMethods, registerSignOutTask, signOut, type SignInMethod } from './account';
export { linkEmail, normalizeCode, normalizeEmail, sendEmailCode, verifyEmailCode } from './email';
export { classifyAuthError, type AuthErrorCode, type AuthResult } from './errors';
export { linkGoogle, signInWithGoogle } from './google';
export { useAuthStore, useUserId, type AuthStatus } from './store';
export { useAccountEmail } from './useAccountEmail';
export { getSupabase } from './supabase';
export { secureBackend } from './secureStore';
