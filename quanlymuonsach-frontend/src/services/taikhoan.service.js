import api from './api.service.js';
import { authConfig } from './auth.service.js';

const endpoint = '/taikhoan';

class TaiKhoanService {
    async getAll(params) {
        const { data } = await api.get(endpoint, { ...authConfig(), params });
        return data;
    }

    async get(code) {
        const { data } = await api.get(endpoint + '/' + encodeURIComponent(code), authConfig());
        return data;
    }

    async create(account) {
        const { data } = await api.post(endpoint, account, authConfig());
        return data;
    }

    async update(code, profile) {
        const { data } = await api.put(endpoint + '/' + encodeURIComponent(code), { profile }, authConfig());
        return data;
    }

    async setLocked(code, locked) {
        const action = locked ? '/khoa' : '/mo-khoa';
        const { data } = await api.patch(endpoint + '/' + encodeURIComponent(code) + action, {}, authConfig());
        return data;
    }
}

export default new TaiKhoanService();
