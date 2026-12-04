import api from './api.service.js';
import { authConfig } from './auth.service.js';

const endpoint = '/docgia';

class DocGiaService {
    async getAll(query) {
        const params = query ? { q: query } : {};
        const { data } = await api.get(endpoint, { ...authConfig(), params });
        return data;
    }

    async get(maDocGia) {
        const { data } = await api.get(endpoint + '/' + encodeURIComponent(maDocGia), authConfig());
        return data;
    }

    async update(maDocGia, profile) {
        const { data } = await api.put(endpoint + '/' + encodeURIComponent(maDocGia), profile, authConfig());
        return data;
    }
}

export default new DocGiaService();
