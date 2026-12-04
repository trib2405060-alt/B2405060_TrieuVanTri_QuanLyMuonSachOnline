import api from './api.service.js';
import { authConfig } from './auth.service.js';

const endpoint = '/theodoimuonsach';
const managerEndpoint = endpoint + '/quan-ly';

class TheoDoiMuonSachService {
    async getAll(params) {
        const { data } = await api.get(endpoint, { ...authConfig(), params });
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

    async returnBook(id, tinhTrang) {
        const url = managerEndpoint + '/' + encodeURIComponent(id) + '/tra-sach';
        const { data } = await api.patch(url, { TinhTrangKhiTra: tinhTrang }, authConfig());
        return data;
    }

    async reportLost(id) {
        const url = managerEndpoint + '/' + encodeURIComponent(id) + '/mat-sach';
        const { data } = await api.patch(url, {}, authConfig());
        return data;
    }
}

export default new TheoDoiMuonSachService();
