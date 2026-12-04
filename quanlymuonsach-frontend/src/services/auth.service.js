import { reactive } from 'vue';
import api from './api.service.js';

const tokenKey = 'library.token';
const userKey = 'library.user';
export const authSession = reactive({ user: null, restoring: false, notice: '' });

function bearer(token) {
    return { headers: { Authorization: 'Bearer ' + token } };
}

export function authConfig() {
    const token = sessionStorage.getItem(tokenKey);
    return token ? bearer(token) : {};
}

function saveSession(token, user) {
    const profile = user.profile;
    const displayName = profile.HoTenNV || [profile.HoLot, profile.Ten].filter(Boolean).join(' ');
    const summary = {
        MaTaiKhoan: user.MaTaiKhoan,
        TenDangNhap: user.TenDangNhap,
        VaiTro: user.VaiTro,
        displayName: displayName || user.TenDangNhap,
    };
    sessionStorage.setItem(tokenKey, token);
    sessionStorage.setItem(userKey, JSON.stringify(summary));
    authSession.user = summary;
    authSession.notice = '';
}

function clearSession(notice = '') {
    sessionStorage.removeItem(tokenKey);
    sessionStorage.removeItem(userKey);
    authSession.user = null;
    authSession.notice = notice;
}

export default {
    async register(form) {
        await api.post('/auth/register', form);
    },

    async login(credentials) {
        const { data } = await api.post('/auth/login', credentials);
        saveSession(data.token, data.user);
    },

    async restoreSession() {
        const token = sessionStorage.getItem(tokenKey);
        if (!token) {
            clearSession();
            return;
        }

        authSession.restoring = true;
        try {
            // Vai trò hiển thị lấy từ /me thay vì dữ liệu lưu trong trình duyệt.
            const { data } = await api.get('/auth/me', bearer(token));
            saveSession(token, data.user);
        } catch (error) {
            const status = error.response?.status;
            const message = error.response?.data?.message;
            if (status === 401) {
                clearSession('Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.');
            } else if (status === 403 && message === 'Tài khoản đã bị khóa.') {
                clearSession(message);
            } else {
                authSession.user = null;
                authSession.notice = message || 'Chưa kiểm tra được phiên đăng nhập. Vui lòng thử lại.';
            }
        } finally {
            authSession.restoring = false;
        }
    },

    async logout() {
        const token = sessionStorage.getItem(tokenKey);
        try {
            if (token) await api.post('/auth/logout', undefined, bearer(token));
        } finally {
            clearSession();
        }
    },
};
