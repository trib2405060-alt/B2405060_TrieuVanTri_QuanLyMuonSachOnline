<template>
    <section class="container site-container book-page" aria-labelledby="history-title">
        <h1 id="history-title" class="book-heading mb-4">Lịch sử mượn sách</h1>

        <div v-if="detailError" class="alert alert-danger" role="alert">
            {{ detailError }}
            <button type="button" class="btn btn-sm btn-outline-danger ms-2" :disabled="busy"
                    @click="openDetail(selectedId)">Thử tải lại chi tiết</button>
        </div>
        <p v-if="loadingDetail" class="book-state book-surface mb-4" role="status">Đang tải chi tiết lượt mượn…</p>
        <section v-if="detail && !loadingDetail" ref="detailPanel" class="catalog-panel book-surface p-3 p-md-4 mb-4"
                 tabindex="-1" aria-labelledby="history-detail-title">
            <div class="d-flex justify-content-between align-items-start gap-2 mb-3">
                <h2 id="history-detail-title" class="h5 mb-0">Chi tiết lượt mượn</h2>
                <button type="button" class="btn btn-sm btn-outline-secondary" @click="closeDetail">Đóng</button>
            </div>
            <LoanDetail :loan="detail" />
        </section>

        <section class="catalog-card" aria-label="Danh sách lượt mượn của bạn">
            <form class="catalog-toolbar" @submit.prevent="search">
                <fieldset class="row g-2 align-items-end" :disabled="busy">
                    <div class="col-sm-5 col-lg-4">
                        <label for="history-status" class="form-label">Trạng thái</label>
                        <select id="history-status" v-model="status" class="form-select">
                            <option value="">Tất cả trạng thái</option>
                            <option value="DANG_MUON">Đang mượn</option>
                            <option value="DA_TRA">Đã trả</option>
                            <option value="MAT_SACH">Mất sách</option>
                        </select>
                    </div>
                    <div class="col-sm-5 col-lg-4">
                        <label for="history-overdue" class="form-label">Tình trạng hạn trả</label>
                        <select id="history-overdue" v-model="overdue" class="form-select">
                            <option value="">Tất cả lượt mượn</option>
                            <option value="true">Đang quá hạn</option>
                            <option value="false">Còn hạn hoặc đã kết thúc</option>
                        </select>
                    </div>
                    <div class="col-auto"><button type="submit" class="btn btn-library">Lọc</button></div>
                </fieldset>
            </form>

            <p v-if="loadingList" class="catalog-state" role="status">Đang tải lịch sử mượn sách…</p>
            <div v-else-if="listError" class="catalog-state text-danger" role="alert">
                {{ listError }}
                <button type="button" class="btn btn-sm btn-outline-danger ms-2" :disabled="busy" @click="loadLoans">Thử lại</button>
            </div>
            <p v-else-if="!loans.length" class="catalog-state" role="status">
                {{ Object.keys(filters).length ? 'Không có lượt mượn phù hợp với bộ lọc.' : 'Bạn chưa có lượt mượn sách nào.' }}
            </p>
            <div v-else class="table-responsive">
                <p class="table-scroll-hint d-sm-none">Cuộn ngang nếu chưa thấy hết các cột.</p>
                <table class="table catalog-table align-middle mb-0">
                    <thead>
                        <tr>
                            <th scope="col">Sách</th>
                            <th scope="col" class="text-nowrap">Ngày mượn</th>
                            <th scope="col" class="text-nowrap">Hạn trả</th>
                            <th scope="col">Trạng thái</th>
                            <th scope="col">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="loan in loans" :key="loan._id">
                            <td class="fw-semibold catalog-text">{{ loan.sach?.TenSach || loan.MaSach }}</td>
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
import LoanDetail from '../components/LoanDetail.vue';
import loanService from '../services/theodoimuonsach.service.js';
import { formatDate, formatDateTime, loanStatusLabel } from '../utils/loan-display.js';

export default {
    components: { LoanDetail },
    data() {
        return {
            status: '',
            overdue: '',
            filters: {},
            loans: [],
            detail: null,
            selectedId: '',
            loadingList: false,
            loadingDetail: false,
            listError: '',
            detailError: '',
        };
    },
    computed: {
        busy() {
            return this.loadingList || this.loadingDetail;
        },
    },
    mounted() {
        this.loadLoans();
    },
    methods: {
        formatDate,
        formatDateTime,
        loanStatusLabel,
        search() {
            if (this.busy) return;
            this.filters = {};
            if (this.status) this.filters.TrangThai = this.status;
            if (this.overdue) this.filters.DangQuaHan = this.overdue;
            this.closeDetail();
            this.loadLoans();
        },
        async loadLoans() {
            this.loadingList = true;
            this.listError = '';
            try {
                this.loans = await loanService.getAll(this.filters);
            } catch (error) {
                this.listError = error.response?.data?.message || 'Chưa tải được lịch sử mượn sách.';
            } finally {
                this.loadingList = false;
            }
        },
        async openDetail(id) {
            if (this.busy) return;
            this.selectedId = id;
            this.loadingDetail = true;
            this.detail = null;
            this.detailError = '';
            try {
                this.detail = await loanService.get(id);
            } catch (error) {
                this.detailError = error.response?.data?.message || 'Chưa tải được chi tiết lượt mượn.';
            } finally {
                this.loadingDetail = false;
            }
            await this.$nextTick();
            this.$refs.detailPanel?.focus();
        },
        closeDetail() {
            this.detail = null;
            this.selectedId = '';
            this.detailError = '';
        },
    },
};
</script>
