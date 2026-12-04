import { reactive } from 'vue';
import api from './api.service.js';
import { authConfig, authSession } from './auth.service.js';

const endpoint = '/thongbao';

class ThongBaoService {
    async getAll(filter) {
        const params = filter ? { DaDoc: filter } : {};
        const { data } = await api.get(endpoint, { ...authConfig(), params });
        return data;
    }

    async get(code) {
        const { data } = await api.get(endpoint + '/' + encodeURIComponent(code), authConfig());
        return data;
    }

    async countUnread() {
        const { data } = await api.get(endpoint + '/dem-chua-doc', authConfig());
        return data.SoChuaDoc;
    }

    async markRead(code) {
        const url = endpoint + '/' + encodeURIComponent(code) + '/da-doc';
        const { data } = await api.patch(url, {}, authConfig());
        return data;
    }

    async markAllRead() {
        const { data } = await api.patch(endpoint + '/doc-tat-ca', {}, authConfig());
        return data;
    }
}

const service = new ThongBaoService();
const inboxCount = reactive({ user: null, value: null });
let latestCountRequest = 0;

export function unreadCountFor(user) {
    return user && inboxCount.user === user ? inboxCount.value : null;
}

export async function refreshUnreadCount() {
    const user = authSession.user;
    const request = ++latestCountRequest;
    if (inboxCount.user !== user) {
        inboxCount.value = null;
        inboxCount.user = user;
    }
    if (user?.VaiTro !== 'DOC_GIA') return;

    let value = null;
    try {
        value = await service.countUnread();
    } catch {
        // Nếu API chưa sẵn sàng, lần điều hướng tiếp theo sẽ tải lại bộ đếm.
    }
    if (request === latestCountRequest && authSession.user === user) inboxCount.value = value;
}

export default service;
