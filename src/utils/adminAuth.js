/**
 * Admin girişi veritabanında doğrulanır (supabase/secure-analytics-1-admin-login.sql).
 * Dönen oturum anahtarı, paneldeyken her veritabanı isteğine "x-admin-token" olarak eklenir (lib/supabase.js).
 */
import { clearAdminToken, readAdminToken } from '../lib/adminToken';

export const adminLogin = async (supabase, username, password) => {
  const { data, error } = await supabase.rpc('admin_login', { p_username: username, p_password: password });
  if (error) {
    console.error('Admin login error:', error);
    return { success: false, error: 'Bir hata oluştu. Lütfen tekrar deneyin.' };
  }
  return data;
};

/** Kayıtlı oturum hâlâ geçerli mi? Bağlantı hatasında oturum düşürülmez. */
export const hasValidAdminSession = async (supabase) => {
  if (!readAdminToken()) return false;
  const { data, error } = await supabase.rpc('is_admin_request');
  return error ? true : data === true;
};

export const adminLogout = async (supabase) => {
  try {
    if (readAdminToken()) await supabase.rpc('admin_logout');
  } finally {
    clearAdminToken();
  }
};
