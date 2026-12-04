<template>
    <section class="container site-container book-page" aria-labelledby="loans-title">
        <h1 id="loans-title" class="book-heading mb-4">Quản lý mượn trả</h1>

        <p v-if="notice" class="alert alert-success" role="status">{{ notice }}</p>
        <p v-if="actionError" class="alert alert-danger" role="alert">{{ actionError }}</p>
        <div v-if="detailError" class="alert alert-danger" role="alert">
            {{ detailError }}
            <button type="button" class="btn btn-sm btn-outline-danger ms-2" :disabled="busy"
                    @click="retryDetail">Thử tải lại chi tiết</button>
        </div>
        <p v-if="loadingDetail" class="book-state book-surface mb-4" role="status">Đang tải chi tiết lượt mượn…</p>

        <section v-if="detail && !loadingDetail" ref="detailPanel" class="catalog-panel book-surface p-3 p-md-4 mb-4"
                 tabindex="-1" aria-labelledby="loan-detail-title">
            <div class="d-flex justify-content-between align-items-start gap-2 mb-3">
                <h2 id="loan-detail-title" class="h5 mb-0">Chi tiết lượt mượn</h2>
                <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="busy" @click="closeDetail">Đóng</button>
            </div>
            <LoanDetail :loan="detail" />
            <div v-if="detail.TrangThai === 'DANG_MUON'" class="d-flex flex-wrap gap-2 mt-3">
                <button type="button" class="btn btn-library" :disabled="busy" @click="closeLoan(false)">Trả sách</button>
                <button type="button" class="btn btn-outline-danger" :disabled="busy" @click="closeLoan(true)">Báo mất sách</button>
            </div>
            <p v-if="action === 'saving'" class="mt-3 mb-0 text-body-secondary" role="status">Đang lưu kết quả…</p>

            <div v-if="fines" class="mt-3">
                <h3 class="h6">Phiếu phạt phát sinh</h3>
                <ul v-if="fines.length" class="list-group">
                    <li v-for="fine in fines" :key="fine.MaPhieuPhat"
                        class="list-group-item d-flex flex-wrap justify-content-between gap-2">
                        <span>{{ fine.MaPhieuPhat }} · {{ violationLabel(fine.LoaiViPham) }}</span>
                        <strong>{{ formatMoney(fine.SoTienPhat) }}</strong>
                    </li>
                </ul>
                <p v-else class="mb-0 text-body-secondary">Lượt mượn này không phát sinh phiếu phạt.</p>
            </div>
        </section>

        <section class="catalog-card" aria-label="Danh sách lượt mượn">
            <form class="catalog-toolbar" @submit.prevent="search">
                <fieldset class="row g-2 align-items-end" :disabled="busy">
                    <div class="col-12 col-lg">
                        <label for="loans-query" class="form-label">Từ khóa</label>
                        <input id="loans-query" v-model.trim="query" type="search" class="form-control"
                               maxlength="255" placeholder="Mã hoặc tên độc giả, sách">
                    </div>
                    <div class="col-sm-5 col-lg-3">
                        <label for="loans-status" class="form-label">Trạng thái</label>
                        <select id="loans-status" v-model="status" class="form-select">
                            <option value="">Tất cả trạng thái</option>
                            <option value="DANG_MUON">Đang mượn</option>
                            <option value="DA_TRA">Đã trả</option>
                            <option value="MAT_SACH">Mất sách</option>
                        </select>
                    </div>
                    <div class="col-sm-5 col-lg-3">
                        <label for="loans-overdue" class="form-label">Tình trạng hạn trả</label>
                        <select id="loans-overdue" v-model="overdue" class="form-select">
                            <option value="">Tất cả lượt mượn</option>
                            <option value="true">Đang quá hạn</option>
                            <option value="false">Còn hạn hoặc đã kết thúc</option>
                        </select>
                    </div>
                    <div class="col-auto"><button type="submit" class="btn btn-library">Tìm kiếm</button></div>
                </fieldset>
            </form>

            <p v-if="loadingList" class="catalog-state" role="status">Đang tải danh sách lượt mượn…</p>
            <div v-else-if="listError" class="catalog-state text-danger" role="alert">
                {{ listError }}
                <button type="button" class="btn btn-sm btn-outline-danger ms-2" :disabled="busy" @click="loadLoans">Thử lại</button>
            </div>
            <p v-else-if="!loans.length" class="catalog-state" role="status">
                {{ Object.keys(filters).length ? 'Không có lượt mượn phù hợp.' : 'Chưa có lượt mượn nào.' }}
            </p>
            <div v-else class="table-responsive">
                <p class="table-scroll-hint d-sm-none">Cuộn ngang nếu chưa thấy hết các cột.</p>
                <table class="table catalog-table align-middle mb-0">
                    <thead>
                        <tr>
                            <th scope="col">Độc giả</th>
                            <th scope="col">Sách</th>
                            <th scope="col" class="text-nowrap">Ngày mượn</th>
                            <th scope="col" class="text-nowrap">Hạn trả</th>
                            <th scope="col">Trạng thái</th>
                            <th scope="col">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="loan in loans" :key="loan._id">
                            <td class="catalog-text">
                                <template v-if="loan.docGia">
                                    {{ loan.docGia.HoLot }} {{ loan.docGia.Ten }}
                                    <small class="d-block text-body-secondary">{{ loan.MaDocGia }}</small>
                                </template>
                                <template v-else>{{ loan.MaDocGia }}</template>
                            </td>
                            <td class="catalog-text">
                                <strong>{{ loan.sach?.TenSach || loan.MaSach }}</strong>
                                <small v-if="loan.sach" class="d-block text-body-secondary">{{ loan.MaSach }}</small>
                            </td>
                            <td class="text-nowrap">{{ formatDateTime(loan.NgayMuon) }}</td>
                            <td class="text-nowrap">{{ formatDate(loan.HanTra) }}</td>
                            <td>
                                <div class="d-flex flex-wrap gap-1">
                                    <span class="badge text-bg-light border">{{ loanStatusLabel(loan.TrangThai) }}</span>
                                    <span v-if="loan.DangQuaHan" class="badge text-bg-danger">Quá hạn</span>
                                </div>
                            </td>
                            <td>
                                <button type="button" class="btn btn-sm btn-outline-secondary text-nowrap"
                                        :disabled="busy" @click="openDetail(loan._id)">Chi tiết</button>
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
import LoanDetail from '../components/LoanDetail.vue';
import loanService from '../services/theodoimuonsach.service.js';
import { authSession } from '../services/auth.service.js';
import { formatDate, formatDateTime, formatMoney, loanStatusLabel, violationLabel } from '../utils/loan-display.js';

export default {
    components: { LoanDetail },
    data() {
        return {
            query: '',
            status: '',
            overdue: '',
            filters: {},
            loans: [],
            detail: null,
            selectedId: '',
            fines: null,
            loadingList: false,
            loadingDetail: false,
            action: '',
            notice: '',
            listError: '',
            detailError: '',
            actionError: '',
        };
    },
    computed: {
        busy() {
            return this.loadingList || this.loadingDetail || Boolean(this.action);
        },
    },
    mounted() {
        this.loadLoans();
    },
    beforeUnmount() {
        if (this.action === 'confirming') Swal.close();
    },
    methods: {
        formatDate,
        formatDateTime,
        formatMoney,
        loanStatusLabel,
        violationLabel,
        search() {
            if (this.busy) return;
            this.filters = {};
            if (this.query) this.filters.q = this.query;
            if (this.status) this.filters.TrangThai = this.status;
            if (this.overdue) this.filters.DangQuaHan = this.overdue;
            this.closeDetail();
            this.loadLoans();
        },
        async loadLoans() {
            this.loadingList = true;
            this.listError = '';
            try {
                this.loans = await loanService.getAllForManager(this.filters);
            } catch (error) {
                this.listError = error.response?.data?.message || 'Chưa tải được danh sách lượt mượn.';
            } finally {
                this.loadingList = false;
            }
        },
        async loadDetail(id) {
            this.selectedId = id;
            this.loadingDetail = true;
            this.detailError = '';
            try {
                this.detail = await loanService.getForManager(id);
            } catch (error) {
                this.detailError = error.response?.data?.message || 'Chưa tải được chi tiết lượt mượn.';
            } finally {
                this.loadingDetail = false;
            }
        },
        async openDetail(id) {
            if (this.busy) return;
            this.closeDetail();
            await this.loadDetail(id);
            await this.focusDetail();
        },
        async retryDetail() {
            if (this.busy) return;
            await this.loadDetail(this.selectedId);
            await this.focusDetail();
        },
        closeDetail() {
            this.detail = null;
            this.selectedId = '';
            this.fines = null;
            this.notice = '';
            this.detailError = '';
            this.actionError = '';
        },
        async focusDetail() {
            await this.$nextTick();
            this.$refs.detailPanel?.focus();
        },
        confirmClose(lost) {
            const book = this.detail.sach?.TenSach || this.detail.MaSach;
            if (lost) {
                return Swal.fire({
                    title: 'Xác nhận mất sách?',
                    text: book,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Xác nhận mất sách',
                    cancelButtonText: 'Quay lại',
                    confirmButtonColor: '#a13b33',
                });
            }
            return Swal.fire({
                title: 'Xác nhận trả sách',
                text: book,
                input: 'select',
                inputLabel: 'Tình trạng sách khi trả',
                inputPlaceholder: 'Chọn tình trạng',
                inputOptions: {
                    BINH_THUONG: 'Bình thường',
                    RACH: 'Rách, vẫn sử dụng được',
                    HU_HONG: 'Hư hỏng, không sử dụng được',
                },
                inputValidator: (value) => value ? undefined : 'Vui lòng chọn tình trạng sách.',
                showCancelButton: true,
                confirmButtonText: 'Xác nhận trả sách',
                cancelButtonText: 'Quay lại',
                confirmButtonColor: '#1b4435',
            });
        },
        async closeLoan(lost) {
            if (this.busy || this.detail?.TrangThai !== 'DANG_MUON') return;
            const id = this.detail._id;
            const manager = authSession.user;
            const route = this.$route;
            this.action = 'confirming';
            this.actionError = '';
            try {
                const answer = await this.confirmClose(lost);
                if (!answer.isConfirmed || this.$route !== route || authSession.user !== manager) return;
                this.action = 'saving';
                const result = lost
                    ? await loanService.reportLost(id)
                    : await loanService.returnBook(id, answer.value);
                if (this.$route !== route || authSession.user !== manager) return;
                this.detail = { ...this.detail, ...result.luotMuon };
                this.fines = result.phieuPhat;
                this.notice = lost ? 'Đã xác nhận mất sách.' : 'Đã xác nhận trả sách.';
                await this.refreshLoan(id);
            } catch (error) {
                if (this.$route !== route || authSession.user !== manager) return;
                this.actionError = error.response?.data?.message || 'Chưa xử lý được lượt mượn. Vui lòng thử lại.';
                if ([404, 409].includes(error.response?.status)) {
                    this.detail = null;
                    await this.refreshLoan(id);
                }
            } finally {
                this.action = '';
            }
        },
        async refreshLoan(id) {
            await Promise.all([this.loadLoans(), this.loadDetail(id)]);
            await this.focusDetail();
        },
    },
};
</script>
