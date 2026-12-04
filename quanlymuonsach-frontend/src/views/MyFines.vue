<template>
    <section class="container site-container book-page" aria-labelledby="my-fines-title">
        <h1 id="my-fines-title" class="book-heading mb-4">Phiếu phạt của tôi</h1>

        <div v-if="detailError" class="alert alert-danger" role="alert">
            {{ detailError }}
            <button class="btn btn-sm btn-outline-danger ms-2" type="button" :disabled="loadingDetail"
                    @click="openDetail(selectedCode)">Thử lại</button>
        </div>
        <p v-if="loadingDetail" class="book-state book-surface mb-4" role="status">Đang tải chi tiết phiếu phạt…</p>
        <FineDetails v-else-if="detail" ref="detailPanel" :fine="detail" @close="closeDetail">
            <p v-if="detail.TrangThai === 'CHUA_XU_LY'" class="mb-0 text-body-secondary">
                Phiếu phạt được xử lý trực tiếp tại thư viện.
            </p>
        </FineDetails>

        <section class="catalog-card" aria-label="Danh sách phiếu phạt của tôi">
            <p v-if="loading" class="catalog-state" role="status">Đang tải danh sách phiếu phạt…</p>
            <div v-else-if="listError" class="catalog-state text-danger" role="alert">
                {{ listError }}
                <button class="btn btn-sm btn-outline-danger ms-2" type="button" @click="loadFines">Thử lại</button>
            </div>
            <p v-else-if="!fines.length" class="catalog-state" role="status">Bạn chưa có phiếu phạt nào.</p>
            <div v-else class="table-responsive">
                <p class="table-scroll-hint d-sm-none">Cuộn ngang nếu chưa thấy hết các cột.</p>
                <table class="table catalog-table align-middle mb-0">
                    <thead>
                        <tr>
                            <th scope="col" class="text-nowrap">Mã phiếu</th>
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
                                <button class="btn btn-sm btn-outline-secondary text-nowrap" type="button"
                                        :disabled="loadingDetail" @click="openDetail(fine.MaPhieuPhat)">Chi tiết</button>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
    </section>
</template>

<script>
import FineDetails from '../components/FineDetails.vue';
import fineService from '../services/phieuphat.service.js';
import { fineStatusLabel, formatDateTime, formatMoney, violationLabel } from '../utils/loan-display.js';

export default {
    components: { FineDetails },
    data() {
        return {
            fines: [],
            detail: null,
            selectedCode: '',
            loading: false,
            loadingDetail: false,
            listError: '',
            detailError: '',
        };
    },
    mounted() {
        this.loadFines();
    },
    methods: {
        fineStatusLabel,
        formatDateTime,
        formatMoney,
        violationLabel,
        async loadFines() {
            this.loading = true;
            this.listError = '';
            try {
                this.fines = await fineService.getAll();
            } catch (error) {
                this.listError = error.response?.data?.message || 'Chưa tải được danh sách phiếu phạt.';
            } finally {
                this.loading = false;
            }
        },
        async openDetail(code) {
            if (this.loadingDetail) return;
            this.selectedCode = code;
            this.loadingDetail = true;
            this.detailError = '';
            try {
                this.detail = await fineService.get(code);
            } catch (error) {
                this.detail = null;
                this.detailError = error.response?.data?.message || 'Chưa tải được chi tiết phiếu phạt.';
            } finally {
                this.loadingDetail = false;
            }
            await this.$nextTick();
            this.$refs.detailPanel?.focus();
        },
        closeDetail() {
            this.detail = null;
            this.selectedCode = '';
        },
    },
};
</script>
