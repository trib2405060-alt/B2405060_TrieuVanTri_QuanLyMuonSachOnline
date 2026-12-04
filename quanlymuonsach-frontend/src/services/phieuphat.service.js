import api from './api.service.js';
import { authConfig } from './auth.service.js';

const endpoint = '/phieuphat';
const managerEndpoint = endpoint + '/quan-ly';

class PhieuPhatService {
    async getAll() {
        const { data } = await api.get(endpoint, authConfig());
        return data;
    }

    async get(id) {
        const { data } = await api.get(endpoint + '/' + encodeURIComponent(id), authConfig());
        return data;
    }

    async getAllForManager(params) {
        const { data } = await api.get(managerEndpoint, { ...authConfig(), params });
        return data;
    }

    async getForManager(id) {
        const { data } = await api.get(managerEndpoint + '/' + encodeURIComponent(id), authConfig());
        return data;
    }

    async resolve(id, ghiChu) {
        const url = managerEndpoint + '/' + encodeURIComponent(id) + '/xu-ly';
        const body = ghiChu ? { GhiChu: ghiChu } : {};
        const { data } = await api.patch(url, body, authConfig());
        return data;
    }
}

export default new PhieuPhatService();
