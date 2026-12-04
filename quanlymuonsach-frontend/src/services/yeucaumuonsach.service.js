import api from './api.service.js';
import { authConfig } from './auth.service.js';

const endpoint = '/yeucaumuonsach';
const managerEndpoint = endpoint + '/quan-ly';

class YeuCauMuonSachService {
    async create(maSach) {
        const { data } = await api.post(endpoint, { MaSach: maSach }, authConfig());
        return data;
    }

    async getAll(trangThai = '') {
        const params = trangThai ? { TrangThai: trangThai } : {};
        const { data } = await api.get(endpoint, { ...authConfig(), params });
        return data;
    }

    async get(maYeuCau) {
        const { data } = await api.get(endpoint + '/' + encodeURIComponent(maYeuCau), authConfig());
        return data;
    }

    async cancel(maYeuCau) {
        const { data } = await api.patch(endpoint + '/' + encodeURIComponent(maYeuCau) + '/huy', {}, authConfig());
        return data;
    }

    async getAllForManager(params) {
        const { data } = await api.get(managerEndpoint, { ...authConfig(), params });
        return data;
    }

    async getForManager(maYeuCau) {
        const { data } = await api.get(managerEndpoint + '/' + encodeURIComponent(maYeuCau), authConfig());
        return data;
    }

    async approve(maYeuCau, tinhTrang) {
        const url = managerEndpoint + '/' + encodeURIComponent(maYeuCau) + '/chap-nhan';
        const { data } = await api.patch(url, { TinhTrangKhiMuon: tinhTrang }, authConfig());
        return data;
    }

    async reject(maYeuCau, lyDo) {
        const url = managerEndpoint + '/' + encodeURIComponent(maYeuCau) + '/tu-choi';
        const { data } = await api.patch(url, { LyDoTuChoi: lyDo }, authConfig());
        return data;
    }
}

export default new YeuCauMuonSachService();
