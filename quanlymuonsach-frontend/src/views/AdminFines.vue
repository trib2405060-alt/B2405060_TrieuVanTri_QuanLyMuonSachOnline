<template>
    <section class="container site-container book-page" aria-labelledby="admin-fines-title">
        <h1 id="admin-fines-title" class="book-heading mb-4">Quản lý phiếu phạt</h1>

        <div v-if="notice" class="alert alert-success" role="status">{{ notice }}</div>
        <div v-if="actionError" class="alert alert-danger" role="alert">{{ actionError }}</div>
        <div v-if="detailError" class="alert alert-danger" role="alert">
            {{ detailError }}
            <button class="btn btn-sm btn-outline-danger ms-2" type="button" :disabled="busy"
                    @click="openDetail(selectedCode)">Thử lại</button>
        </div>
        <p v-if="loadingDetail" class="book-state book-surface mb-4" role="status">Đang tải chi tiết phiếu phạt…</p>
        <FineDetails v-else-if="detail" ref="detailPanel" :fine="detail" :busy="busy" @close="closeDetail">
            <button v-if="detail.TrangThai === 'CHUA_XU_LY'" class="btn btn-library" type="button" :disabled="busy"
                    @click="resolveFine">Xác nhận đã xử lý</button>
            <p v-if="resolving" class="mt-3 mb-0 text-body-secondary" role="status">Đang gửi xác nhận…</p>
        </FineDetails>

        <section class="catalog-card" aria-label="Danh sách phiếu phạt">
            <form class="catalog-toolbar" @submit.prevent="search">
                <fieldset class="row g-2 align-items-end" :disabled="busy">
                    <div class="col-md">
                        <label for="fine-query" class="form-label">Từ khóa</label>
                        <input id="fine-query" v-model.trim="query" type="search" class="form-control" maxlength="255"
                               placeholder="Mã phiếu, mã yêu cầu, độc giả, sách">
                    </div>
                    <div class="col-sm-6 col-md-3">
                        <label for="fine-status" class="form-label">Trạng thái</label>
                        <select id="fine-status" v-model="status" class="form-select">
                            <option value="">Tất cả trạng thái</option>
                            <option v-for="code in statuses" :key="code" :value="code">{{ fineStatusLabel(code) }}</option>
                        </select>
                    </div>
                    <div class="col-sm-6 col-md-3">
                        <label for="fine-type" class="form-label">Loại vi phạm</label>
                        <select id="fine-type" v-model="violation" class="form-select">
                            <option value="">Tất cả vi phạm</option>
                            <option v-for="code in violations" :key="code" :value="code">{{ violationLabel(code) }}</option>
                        </select>
                    </div>
                    <div class="col-auto"><button type="submit" class="btn btn-library">Tìm kiếm</button></div>
                </fieldset>
            </form>
            <p v-if="loading" class="catalog-state" role="status">Đang tải danh sách phiếu phạt…</p>
            <div v-else-if="listError" class="catalog-state text-danger" role="alert">
                {{ listError }}
                <button class="btn btn-sm btn-outline-danger ms-2" type="button" :disabled="busy" @click="loadFines">
                    Thử lại
                </button>
            </div>
            <p v-else-if="!fines.length" class="catalog-state" role="status">
                {{ Object.keys(filters).length ? 'Không có phiếu phạt phù hợp.' : 'Chưa có phiếu phạt nào.' }}
            </p>
            <div v-else class="table-responsive">
                <p class="table-scroll-hint d-sm-none">Cuộn ngang nếu chưa thấy hết các cột.</p>
                <table class="table catalog-table align-middle mb-0">
                    <thead>
                        <tr>
                            <th scope="col" class="text-nowrap">Mã phiếu</th>
                            <th scope="col">Độc giả</th>
                            <th scope="col">Sách</th>
                            <th scope="col">Loại vi phạm</th>
                            <th scope="col" class="text-end text-nowrap">Số tiền phạt</th>
                            <th scope="col" class="text-nowrap">Ngày lập</th>
                            <th scope="col">Trạng thái</th>
                            <th scope="col">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="fine in fines" :key="fine.MaPhieuPhat">
                            <td>{{ fine.MaPhieuPhat }}</td>
                            <td class="catalog-text">{{ readerName(fine) }}</td>
                            <td class="catalog-text">{{ fine.sach?.TenSach || fine.luotMuon?.MaSach || '—' }}</td>
                            <td>{{ violationLabel(fine.LoaiViPham) }}</td>
                            <td class="text-end text-nowrap">{{ formatMoney(fine.SoTienPhat) }}</td>
                            <td class="text-nowrap">{{ formatDateTime(fine.NgayLap) }}</td>
                            <td>
                                <span class="badge" :class="fine.TrangThai === 'DA_XU_LY' ? 'text-bg-success' : 'text-bg-warning'">
                                    {{ fineStatusLabel(fine.TrangThai) }}
                                </span>
                            </td>
                            <td>
                                <button class="btn btn-sm btn-outline-secondary text-nowrap" type="button" :disabled="busy"
                                        @click="openDetail(fine.MaPhieuPhat)">Chi tiết</button>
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
import FineDetails from '../components/FineDetails.vue';
import fineService from '../services/phieuphat.service.js';
import { authSession } from '../services/auth.service.js';
import { fineStatusLabel, formatDateTime, formatMoney, violationLabel } from '../utils/loan-display.js';

export default {
    components: { FineDetails },
    data() {
        return {
            query: '',
            status: '',
            violation: '',
            filters: {},
            statuses: ['CHUA_XU_LY', 'DA_XU_LY'],
            violations: ['QUA_HAN', 'RACH', 'HU_HONG', 'MAT_SACH'],
            fines: [],
            detail: null,
            selectedCode: '',
            loading: false,
            loadingDetail: false,
            confirming: false,
            resolving: false,
            notice: '',
            listError: '',
            detailError: '',
            actionError: '',
        };
    },
    computed: {
        busy() {
            return this.loading || this.loadingDetail || this.confirming || this.resolving;
        },
    },
    mounted() {
        this.loadFines();
    },
    beforeUnmount() {
        if (this.confirming) Swal.close();
    },
    methods: {
        fineStatusLabel,
        formatDateTime,
        formatMoney,
        violationLabel,
        readerName(fine) {
            if (fine.docGia) return [fine.docGia.HoLot, fine.docGia.Ten].filter(Boolean).join(' ');
            return fine.luotMuon?.MaDocGia || '—';
        },
        search() {
            if (this.busy) return;
            this.filters = {};
            if (this.query) this.filters.q = this.query;
            if (this.status) this.filters.TrangThai = this.status;
            if (this.violation) this.filters.LoaiViPham = this.violation;
            this.closeDetail();
            this.loadFines();
        },
        async loadFines() {
            this.loading = true;
            this.listError = '';
            try {
                this.fines = await fineService.getAllForManager(this.filters);
            } catch (error) {
                this.listError = error.response?.data?.message || 'Chưa tải được danh sách phiếu phạt.';
            } finally {
                this.loading = false;
            }
        },
        async loadDetail(code) {
            this.selectedCode = code;
            this.loadingDetail = true;
            this.detailError = '';
            try {
                this.detail = await fineService.getForManager(code);
            } catch (error) {
                this.detailError = error.response?.data?.message || 'Chưa tải được chi tiết phiếu phạt.';
            } finally {
                this.loadingDetail = false;
            }
        },
        async openDetail(code) {
            if (this.busy) return;
            this.closeDetail();
            await this.loadDetail(code);
            this.$refs.detailPanel?.focus();
        },
        closeDetail() {
            this.detail = null;
            this.selectedCode = '';
            this.notice = '';
            this.detailError = '';
            this.actionError = '';
        },
        async resolveFine() {
            if (this.busy || this.detail?.TrangThai !== 'CHUA_XU_LY') return;
            const code = this.detail.MaPhieuPhat;
            const route = this.$route;
            const manager = authSession.user;
            this.confirming = true;
            this.notice = '';
            this.actionError = '';

            try {
                const answer = await Swal.fire({
                    title: 'Xác nhận xử lý phiếu ' + code,
                    text: 'Chỉ xác nhận sau khi phiếu được xử lý trực tiếp tại thư viện.',
                    input: 'textarea',
                    inputLabel: 'Ghi chú (không bắt buộc)',
                    showCancelButton: true,
                    confirmButtonText: 'Xác nhận đã xử lý',
                    cancelButtonText: 'Quay lại',
                    confirmButtonColor: '#1b4435',
                    inputValidator: (value) => {
                        if ([...value.trim().normalize('NFC')].length > 500) return 'Ghi chú tối đa 500 ký tự.';
                    },
                });
                if (!answer.isConfirmed || this.$route !== route || authSession.user !== manager) return;
                this.confirming = false;
                this.resolving = true;
                const note = answer.value.trim().normalize('NFC');
                const result = await fineService.resolve(code, note || undefined);
                if (this.$route !== route || authSession.user !== manager) return;
                this.detail = { ...this.detail, ...result };
                this.notice = 'Đã xác nhận xử lý phiếu ' + code + '.';
                await this.refreshFine(code);
            } catch (error) {
                if (this.$route !== route || authSession.user !== manager) return;
                this.actionError = error.response?.data?.message || 'Chưa xác nhận được kết quả xử lý phiếu phạt.';
                if ([404, 409].includes(error.response?.status)) {
                    this.detail = null;
                    await this.refreshFine(code);
                }
            } finally {
                this.confirming = false;
                this.resolving = false;
            }
        },
        async refreshFine(code) {
            await Promise.all([this.loadFines(), this.loadDetail(code)]);
            this.$refs.detailPanel?.focus();
        },
    },
};
</script>
