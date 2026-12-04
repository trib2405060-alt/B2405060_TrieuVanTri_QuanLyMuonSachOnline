import api from './api.service.js';
import { authConfig } from './auth.service.js';

const endpoint = '/quydinhmuonsach';

class QuyDinhMuonSachService {
    async getAll() {
        const { data } = await api.get(endpoint, authConfig());
        return data;
    }

    async getCurrent() {
        const { data } = await api.get(endpoint + '/hien-hanh', authConfig());
        return data;
    }

    async get(code) {
        const { data } = await api.get(endpoint + '/' + encodeURIComponent(code), authConfig());
        return data;
    }

    async publish(policy) {
        const { data } = await api.post(endpoint, policy, authConfig());
        return data;
    }
}

export default new QuyDinhMuonSachService();
