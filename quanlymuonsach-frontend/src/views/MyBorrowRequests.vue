<template>
    <section class="container site-container book-page" aria-labelledby="requests-title">
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
            <h1 id="requests-title" class="book-heading mb-0">Yêu cầu mượn sách của tôi</h1>
            <RouterLink class="btn btn-outline-secondary" :to="{ name: 'book-search' }">Tra cứu sách</RouterLink>
        </div>

        <div v-if="notice" class="alert alert-success" role="status">{{ notice }}</div>
        <div v-if="actionError" class="alert alert-danger" role="alert">{{ actionError }}</div>
        <p v-if="action === 'detail'" class="book-state book-surface mb-4" role="status">Đang tải chi tiết yêu cầu…</p>

        <section v-if="detail" ref="detailPanel" class="book-surface p-3 p-md-4 mb-4" tabindex="-1"
                 aria-labelledby="request-detail-title">
            <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
                <h2 id="request-detail-title" class="h5 mb-0">Chi tiết yêu cầu {{ detail.MaYeuCau }}</h2>
                <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="Boolean(action)" @click="detail = null">Đóng</button>
            </div>
            <dl class="book-detail-fields row g-3 mb-0 px-2">
                <div class="col-sm-6">
                    <dt>Sách</dt>
                    <dd class="catalog-text">
                        <RouterLink class="book-back" :to="{ name: 'book-detail', params: { maSach: detail.MaSach } }">
                            {{ detailBookName || detail.MaSach }}
                        </RouterLink>
                    </dd>
                </div>
                <div class="col-sm-6"><dt>Mã sách</dt><dd>{{ detail.MaSach }}</dd></div>
                <div class="col-sm-6">
                    <dt>Trạng thái</dt>
                    <dd>
                        <span class="badge" :class="statuses[detail.TrangThai]?.badge">
                            {{ statuses[detail.TrangThai]?.label || detail.TrangThai }}
                        </span>
                    </dd>
                </div>
                <div class="col-sm-6"><dt>Ngày đăng ký</dt><dd>{{ formatDate(detail.NgayDangKy) }}</dd></div>
                <div v-if="detail.NgayXuLy" class="col-sm-6"><dt>Ngày xử lý</dt><dd>{{ formatDate(detail.NgayXuLy) }}</dd></div>
                <div v-if="detail.NgayHuy" class="col-sm-6"><dt>Ngày hủy</dt><dd>{{ formatDate(detail.NgayHuy) }}</dd></div>
                <div v-if="detail.LyDoTuChoi" class="col-12">
                    <dt>Lý do từ chối</dt><dd class="book-description">{{ detail.LyDoTuChoi }}</dd>
                </div>
            </dl>
            <button v-if="detail.TrangThai === 'CHO_DUYET'" type="button" class="btn btn-outline-danger mt-3"
                    :disabled="loading || Boolean(action)" @click="cancelRequest(detail)">Hủy yêu cầu</button>
        </section>

        <section class="catalog-card" aria-labelledby="request-list-title">
            <div class="catalog-toolbar d-flex flex-wrap align-items-end justify-content-between gap-3">
                <h2 id="request-list-title" class="h5 mb-0">Danh sách yêu cầu</h2>
                <div>
                    <label for="request-status" class="form-label">Trạng thái</label>
                    <select id="request-status" v-model="selectedStatus" class="form-select"
                            :disabled="loading || Boolean(action)" @change="changeStatus">
                        <option value="">Tất cả trạng thái</option>
                        <option v-for="(status, code) in statuses" :key="code" :value="code">{{ status.label }}</option>
                    </select>
                </div>
            </div>
            <p v-if="loading" class="catalog-state" role="status">Đang tải danh sách yêu cầu…</p>
            <div v-else-if="listError" class="catalog-state text-danger" role="alert">
                {{ listError }}
                <button type="button" class="btn btn-sm btn-outline-danger ms-2" @click="loadRequests">Thử lại</button>
            </div>
            <p v-else-if="!requests.length" class="catalog-state" role="status">
                {{ selectedStatus ? 'Không có yêu cầu nào ở trạng thái này.' : 'Bạn chưa có yêu cầu mượn sách nào.' }}
            </p>
            <div v-else class="table-responsive">
                <p class="table-scroll-hint d-sm-none">Cuộn ngang nếu chưa thấy hết các cột.</p>
                <table class="table catalog-table align-middle mb-0">
                    <thead>
                        <tr>
                            <th scope="col" class="text-nowrap">Mã yêu cầu</th>
                            <th scope="col">Sách</th>
                            <th scope="col" class="text-nowrap">Ngày đăng ký</th>
                            <th scope="col" class="text-nowrap">Trạng thái</th>
                            <th scope="col">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="request in requests" :key="request.MaYeuCau">
                            <td>{{ request.MaYeuCau }}</td>
                            <td class="fw-semibold catalog-text">{{ bookNames.get(request.MaSach) || request.MaSach }}</td>
                            <td class="text-nowrap">{{ formatDate(request.NgayDangKy) }}</td>
                            <td>
                                <span class="badge" :class="statuses[request.TrangThai]?.badge">
                                    {{ statuses[request.TrangThai]?.label || request.TrangThai }}
                                </span>
                            </td>
                            <td>
                                <div class="d-flex gap-2 text-nowrap">
                                    <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="Boolean(action)"
                                            @click="openDetail(request.MaYeuCau)">Chi tiết</button>
                                    <button v-if="request.TrangThai === 'CHO_DUYET'" type="button" class="btn btn-sm btn-outline-danger"
                                            :disabled="Boolean(action)" @click="cancelRequest(request)">Hủy yêu cầu</button>
                                </div>
                            </td>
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
import bookService from '../services/sach.service.js';
import { authSession } from '../services/auth.service.js';

const dateFormat = new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});

export default {
    data() {
        return {
            selectedStatus: '',
            statuses: {
                CHO_DUYET: { label: 'Chờ duyệt', badge: 'text-bg-warning' },
                CHAP_NHAN: { label: 'Chấp nhận', badge: 'text-bg-success' },
                TU_CHOI: { label: 'Từ chối', badge: 'text-bg-danger' },
                DA_HUY: { label: 'Đã hủy', badge: 'text-bg-secondary' },
            },
            requests: [],
            bookNames: new Map(),
            detail: null,
            detailBookName: '',
            loading: true,
            action: '',
            listError: '',
            actionError: '',
            notice: '',
        };
    },
    mounted() {
        this.loadRequests();
    },
    methods: {
        formatDate(value) {
            return dateFormat.format(new Date(value));
        },
        changeStatus() {
            this.detail = null;
            this.actionError = '';
            this.notice = '';
            this.loadRequests();
        },
        async loadRequests() {
            this.loading = true;
            this.listError = '';
            try {
                const requests = await requestService.getAll(this.selectedStatus);
                // Một đầu sách có thể xuất hiện trong nhiều yêu cầu.
                const codes = [...new Set(requests.map((request) => request.MaSach))];
                const books = await Promise.all(codes.map((code) => bookService.get(code).catch(() => null)));
                const names = new Map();
                for (const book of books) {
                    if (book) names.set(book.MaSach, book.TenSach);
                }
                this.bookNames = names;
                this.requests = requests;
            } catch (error) {
                this.listError = error.response?.data?.message || 'Chưa tải được danh sách yêu cầu. Vui lòng thử lại.';
            } finally {
                this.loading = false;
            }
        },
        async openDetail(maYeuCau) {
            if (this.action) return;
            this.action = 'detail';
            this.detail = null;
            this.actionError = '';
            try {
                const request = await requestService.get(maYeuCau);
                let name = this.bookNames.get(request.MaSach);
                if (!name) {
                    const book = await bookService.get(request.MaSach).catch(() => null);
                    name = book?.TenSach;
                }
                this.detailBookName = name || '';
                this.detail = request;
                this.$nextTick(() => this.$refs.detailPanel?.focus());
            } catch (error) {
                this.actionError = error.response?.data?.message || 'Chưa tải được chi tiết yêu cầu.';
            } finally {
                this.action = '';
            }
        },
        async cancelRequest(request) {
            if (this.action || this.loading || request.TrangThai !== 'CHO_DUYET') return;
            const reader = authSession.user;
            const route = this.$route;
            this.action = 'cancel';
            this.notice = '';
            this.actionError = '';
            try {
                const answer = await Swal.fire({
                    title: 'Hủy yêu cầu mượn sách?',
                    text: this.bookNames.get(request.MaSach) || request.MaYeuCau,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Hủy yêu cầu',
                    cancelButtonText: 'Quay lại',
                    confirmButtonColor: '#a13b33',
                });
                if (!answer.isConfirmed || this.$route !== route || authSession.user !== reader) return;
                const canceled = await requestService.cancel(request.MaYeuCau);
                if (this.$route !== route || authSession.user !== reader) return;
                if (this.detail?.MaYeuCau === canceled.MaYeuCau) this.detail = canceled;
                this.notice = 'Đã hủy yêu cầu mượn sách.';
                await this.loadRequests();
            } catch (error) {
                this.actionError = error.response?.data?.message || 'Chưa hủy được yêu cầu. Vui lòng thử lại.';
            } finally {
                this.action = '';
            }
        },
    },
};
</script>
