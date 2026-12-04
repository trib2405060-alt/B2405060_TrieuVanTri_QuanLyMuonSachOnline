<template>
    <section class="container site-container book-page" aria-labelledby="review-title">
        <h1 id="review-title" class="book-heading mb-4">Xét duyệt yêu cầu mượn sách</h1>

        <div v-if="notice" class="alert alert-success" role="status">{{ notice }}</div>
        <div v-if="reviewError" class="alert alert-danger" role="alert">{{ reviewError }}</div>
        <div v-if="detailError" class="alert alert-danger" role="alert">
            {{ detailError }}
            <button class="btn btn-sm btn-outline-danger ms-2" type="button" :disabled="busy"
                    @click="openDetail(selectedCode)">Thử tải lại chi tiết</button>
        </div>
        <p v-if="loadingDetail" class="book-state book-surface mb-4" role="status">Đang tải chi tiết yêu cầu…</p>

        <section v-if="detail && !loadingDetail" ref="detailPanel" class="book-surface p-3 p-md-4 mb-4"
                 tabindex="-1" aria-labelledby="review-detail-title">
            <div class="d-flex justify-content-between align-items-start gap-2 mb-3">
                <h2 id="review-detail-title" class="h5 mb-0">Chi tiết yêu cầu {{ detail.MaYeuCau }}</h2>
                <button class="btn btn-sm btn-outline-secondary" type="button" :disabled="busy" @click="detail = null">Đóng</button>
            </div>
            <dl class="book-detail-fields row g-3 mx-0 mb-3">
                <div class="col-sm-6"><dt>Độc giả</dt><dd>{{ readerName(detail) }} <small v-if="detail.docGia">({{ detail.MaDocGia }})</small></dd></div>
                <div class="col-sm-6"><dt>Sách</dt><dd>{{ detail.sach?.TenSach || detail.MaSach }} <small v-if="detail.sach">({{ detail.MaSach }})</small></dd></div>
                <div v-if="detail.sach" class="col-sm-6"><dt>Số quyển còn</dt><dd>{{ detail.sach.SoQuyenCon }}</dd></div>
                <div class="col-sm-6"><dt>Ngày đăng ký</dt><dd>{{ formatDate(detail.NgayDangKy) }}</dd></div>
                <div class="col-sm-6"><dt>Trạng thái</dt><dd>{{ statuses[detail.TrangThai].label }}</dd></div>
                <div v-if="detail.NgayXuLy" class="col-sm-6"><dt>Ngày xử lý</dt><dd>{{ formatDate(detail.NgayXuLy) }}</dd></div>
                <div v-if="detail.MSNVXetDuyet" class="col-sm-6"><dt>Mã nhân viên xét duyệt</dt><dd>{{ detail.MSNVXetDuyet }}</dd></div>
                <div v-if="detail.NgayHuy" class="col-sm-6"><dt>Ngày hủy</dt><dd>{{ formatDate(detail.NgayHuy) }}</dd></div>
                <div v-if="detail.LyDoTuChoi" class="col-12"><dt>Lý do từ chối</dt><dd class="book-description">{{ detail.LyDoTuChoi }}</dd></div>
            </dl>

            <div v-if="loan?.MaYeuCau === detail.MaYeuCau">
                <h3 class="h6">Lượt mượn</h3>
                <dl class="row g-2 mb-0">
                    <div class="col-sm-6"><dt>Ngày mượn</dt><dd>{{ formatDate(loan.NgayMuon) }}</dd></div>
                    <div class="col-sm-6"><dt>Hạn trả</dt><dd>{{ dueDateFormat.format(new Date(loan.HanTra)) }}</dd></div>
                    <div class="col-sm-6"><dt>Quy định áp dụng</dt><dd>{{ loan.MaQuyDinh }}</dd></div>
                    <div class="col-sm-6"><dt>Tình trạng khi giao</dt><dd class="book-description">{{ loan.TinhTrangKhiMuon }}</dd></div>
                </dl>
            </div>
            <div v-if="detail.TrangThai === 'CHO_DUYET'" class="d-flex flex-wrap gap-2">
                <button class="btn btn-library" type="button" :disabled="busy" @click="review(true)">Chấp nhận và giao sách</button>
                <button class="btn btn-outline-danger" type="button" :disabled="busy" @click="review(false)">Từ chối</button>
            </div>
            <p v-if="reviewing" class="mb-0 mt-3 text-body-secondary" role="status">Đang gửi kết quả xét duyệt…</p>
        </section>

        <section class="catalog-card" aria-label="Danh sách yêu cầu">
            <form class="catalog-toolbar" @submit.prevent="search">
                <fieldset class="row g-2 align-items-end" :disabled="busy">
                    <div class="col-md">
                        <label class="form-label" for="review-query">Từ khóa</label>
                        <input id="review-query" v-model.trim="query" type="search" class="form-control" maxlength="255"
                               placeholder="Mã yêu cầu, độc giả, sách">
                    </div>
                    <div class="col-md-4">
                        <label class="form-label" for="review-status">Trạng thái</label>
                        <select id="review-status" v-model="status" class="form-select">
                            <option value="">Tất cả trạng thái</option>
                            <option v-for="(item, code) in statuses" :key="code" :value="code">{{ item.label }}</option>
                        </select>
                    </div>
                    <div class="col-auto"><button class="btn btn-library" type="submit">Tìm kiếm</button></div>
                </fieldset>
            </form>
            <p v-if="loading" class="catalog-state" role="status">Đang tải danh sách yêu cầu…</p>
            <div v-else-if="listError" class="catalog-state text-danger" role="alert">
                {{ listError }}
                <button class="btn btn-sm btn-outline-danger ms-2" type="button" :disabled="busy" @click="loadRequests">Thử lại</button>
            </div>
            <p v-else-if="!requests.length" class="catalog-state" role="status">Không có yêu cầu phù hợp.</p>
            <div v-else class="table-responsive">
                <p class="table-scroll-hint d-sm-none">Cuộn ngang nếu chưa thấy hết các cột.</p>
                <table class="table catalog-table align-middle mb-0">
                    <thead>
                        <tr>
                            <th scope="col">Mã yêu cầu</th><th scope="col">Độc giả</th><th scope="col">Sách</th>
                            <th scope="col">Ngày đăng ký</th><th scope="col">Trạng thái</th><th scope="col">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="request in requests" :key="request.MaYeuCau">
                            <td>{{ request.MaYeuCau }}</td>
                            <td class="catalog-text">{{ readerName(request) }}</td>
                            <td class="catalog-text">{{ request.sach?.TenSach || request.MaSach }}</td>
                            <td class="text-nowrap">{{ formatDate(request.NgayDangKy) }}</td>
                            <td><span class="badge" :class="statuses[request.TrangThai].badge">{{ statuses[request.TrangThai].label }}</span></td>
                            <td><button class="btn btn-sm btn-outline-secondary text-nowrap" type="button" :disabled="busy"
                                        @click="openDetail(request.MaYeuCau)">Chi tiết</button></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
    </section>
</template>

<script>
import Swal from 'sweetalert2';
import requestService from '../services/yeucaumuonsach.service.js';
import { authSession } from '../services/auth.service.js';

const dateFormat = new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});
const dueDateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'UTC' });

export default {
    data() {
        return {
            query: '',
            status: 'CHO_DUYET',
            filters: { TrangThai: 'CHO_DUYET' },
            statuses: {
                CHO_DUYET: { label: 'Chờ duyệt', badge: 'text-bg-warning' },
                CHAP_NHAN: { label: 'Chấp nhận', badge: 'text-bg-success' },
                TU_CHOI: { label: 'Từ chối', badge: 'text-bg-danger' },
                DA_HUY: { label: 'Đã hủy', badge: 'text-bg-secondary' },
            },
            requests: [],
            detail: null,
            loan: null,
            selectedCode: '',
            loading: false,
            loadingDetail: false,
            confirming: false,
            reviewing: false,
            notice: '',
            listError: '',
            detailError: '',
            reviewError: '',
            dueDateFormat,
        };
    },
    computed: {
        busy() {
            return this.loading || this.loadingDetail || this.confirming || this.reviewing;
        },
    },
    mounted() {
        this.loadRequests();
    },
    methods: {
        readerName(request) {
            return request.docGia ? [request.docGia.HoLot, request.docGia.Ten].join(' ') : request.MaDocGia;
        },
        formatDate(value) {
            return dateFormat.format(new Date(value));
        },
        search() {
            if (this.busy) return;
            this.filters = {};
            if (this.query) this.filters.q = this.query;
            if (this.status) this.filters.TrangThai = this.status;
            this.loadRequests();
        },
        async loadRequests() {
            this.loading = true;
            this.listError = '';
            try {
                this.requests = await requestService.getAllForManager(this.filters);
            } catch (error) {
                this.listError = error.response?.data?.message || 'Chưa tải được danh sách yêu cầu.';
            } finally {
                this.loading = false;
            }
        },
        async loadDetail(maYeuCau) {
            this.selectedCode = maYeuCau;
            this.loadingDetail = true;
            this.detailError = '';
            try {
                this.detail = await requestService.getForManager(maYeuCau);
                // API chi tiết hiện chỉ trả yêu cầu. API chấp nhận trả kèm lượt mượn.
                if (this.detail.luotMuon) this.loan = this.detail.luotMuon;
            } catch (error) {
                this.detail = null;
                this.detailError = error.response?.data?.message || 'Chưa tải được chi tiết yêu cầu.';
            } finally {
                this.loadingDetail = false;
            }
        },
        async openDetail(maYeuCau) {
            if (this.busy) return;
            this.reviewError = '';
            this.notice = '';
            await this.loadDetail(maYeuCau);
            this.$refs.detailPanel?.focus();
        },
        async review(approve) {
            if (this.busy || this.detail?.TrangThai !== 'CHO_DUYET') return;
            const maYeuCau = this.detail.MaYeuCau;
            const manager = authSession.user;
            const route = this.$route;
            this.confirming = true;
            this.notice = '';
            this.reviewError = '';
            try {
                const label = approve ? 'Tình trạng sách khi giao' : 'Lý do từ chối';
                const maxLength = approve ? 255 : 500;
                const answer = await Swal.fire({
                    title: approve ? 'Chấp nhận và giao sách' : 'Từ chối yêu cầu',
                    text: approve ? 'Chỉ xác nhận khi bạn thực sự giao sách cho độc giả.' : undefined,
                    input: 'textarea',
                    inputLabel: label,
                    showCancelButton: true,
                    confirmButtonText: approve ? 'Xác nhận đã giao sách' : 'Xác nhận từ chối',
                    cancelButtonText: 'Quay lại',
                    confirmButtonColor: approve ? '#1b4435' : '#a13b33',
                    inputValidator: (value) => {
                        const text = value.trim().normalize('NFC');
                        if (!text) return 'Vui lòng nhập ' + label.toLowerCase() + '.';
                        if ([...text].length > maxLength) return 'Nội dung tối đa ' + maxLength + ' ký tự.';
                    },
                });
                if (!answer.isConfirmed || this.$route !== route || authSession.user !== manager) return;
                this.reviewing = true;
                const value = answer.value.trim().normalize('NFC');
                if (approve) {
                    const result = await requestService.approve(maYeuCau, value);
                    this.loan = result.luotMuon;
                    this.notice = 'Đã chấp nhận yêu cầu và ghi nhận giao sách.';
                } else {
                    await requestService.reject(maYeuCau, value);
                    this.notice = 'Đã từ chối yêu cầu mượn sách.';
                }
                if (this.$route !== route || authSession.user !== manager) return;
                await this.refreshReview(maYeuCau);
            } catch (error) {
                if (this.$route !== route || authSession.user !== manager) return;
                this.reviewError = error.response?.data?.message || 'Chưa xử lý được yêu cầu.';
                if ([404, 409].includes(error.response?.status)) await this.refreshReview(maYeuCau);
            } finally {
                this.confirming = false;
                this.reviewing = false;
            }
        },
        async refreshReview(maYeuCau) {
            await Promise.all([this.loadRequests(), this.loadDetail(maYeuCau)]);
            this.$refs.detailPanel?.focus();
        },
    },
};
</script>
