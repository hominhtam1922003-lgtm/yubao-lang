/**
 * Cấu hình Firebase của app BaoBao — lấy từ Firebase Console
 * (project baobao-b23ad, Project settings → Your apps → BaoBao Web).
 * Đây là khoá công khai phía client, an toàn để nhúng trong mã
 * nguồn; dữ liệu được bảo vệ bằng Firestore Security Rules theo
 * uid của từng người dùng.
 */
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyB4NaZJcWGGJuLAa5AizJieIzZ4E7wZqic',
  authDomain: 'baobao-b23ad.firebaseapp.com',
  projectId: 'baobao-b23ad',
  storageBucket: 'baobao-b23ad.firebasestorage.app',
  messagingSenderId: '842379195464',
  appId: '1:842379195464:web:8e7ab82e3a88e56e1c947d',
};

export function isFirebaseConfigured(): boolean {
  return FIREBASE_CONFIG.apiKey !== 'CHUA-DIEN' && FIREBASE_CONFIG.projectId !== 'CHUA-DIEN';
}

/**
 * Cloudflare Turnstile — xác minh chống bot cho form ĐĂNG KÝ.
 * Site key là mã CÔNG KHAI (nhúng trong app được); secret key chỉ
 * nằm ở Worker xác minh, tuyệt đối không đưa vào app/repo.
 * - TURNSTILE_SITE_KEY đang để trống = CHƯA cấu hình: form đăng ký
 *   hiện dòng "xác minh chống bot đang được bật" và tạm cho đăng
 *   ký bình thường (trạng thái tạm — phải báo rõ khi phát hành).
 * - Khi đã có site key: widget Turnstile bắt buộc phải qua mới
 *   đăng ký được; token được gửi sang TURNSTILE_VERIFY_ENDPOINT
 *   (Worker) để xác minh phía máy chủ trước khi tạo tài khoản.
 */
export const TURNSTILE_SITE_KEY = '0x4AAAAAAGZ-G65L6608YRlo';
export const TURNSTILE_VERIFY_ENDPOINT = 'https://yubao-otp.yubao-app.workers.dev/verify-turnstile';

export function isTurnstileConfigured(): boolean {
  return TURNSTILE_SITE_KEY.trim() !== '';
}
