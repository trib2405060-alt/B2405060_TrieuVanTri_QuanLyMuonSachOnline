import api from './api.service.js';
import { authConfig } from './auth.service.js';

const endpoint = '/sach';

class SachService {
    async getAll(params = {}) {
        const { data } = await api.get(endpoint, { params });
        return data;
    }

    async get(id) {
        const { data } = await api.get(endpoint + '/' + encodeURIComponent(id));
        return data;
    }

    async create(payload) {
        const { data } = await api.post(endpoint, payload, authConfig());
        return data;
    }

    async update(id, payload) {
        const { data } = await api.put(endpoint + '/' + encodeURIComponent(id), payload, authConfig());
        return data;
    }

    async delete(id) {
        await api.delete(endpoint + '/' + encodeURIComponent(id), authConfig());
    }
}

export default new SachService();
