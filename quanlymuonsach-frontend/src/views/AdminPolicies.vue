<template>
    <section class="container site-container book-page" aria-labelledby="policies-title">
        <div class="d-flex flex-wrap align-items-start justify-content-between gap-3 mb-4">
            <h1 id="policies-title" class="book-heading mb-0">Quản lý quy định mượn sách</h1>
            <button class="btn btn-library" type="button" :disabled="busy || Boolean(form) || !latestOpen"
                    @click="openForm">Ban hành phiên bản</button>
        </div>
        <p v-if="notice" class="alert alert-success" role="status">{{ notice }}</p>
        <p v-if="loadingDetail" class="book-state book-surface mb-4" role="status">Đang tải phiên bản…</p>
        <div v-else-if="detailError" class="alert alert-danger" role="alert">
            {{ detailError }}
            <button class="btn btn-sm btn-outline-danger ms-2" type="button" :disabled="busy"
                    @click="openDetail(selectedCode)">Thử lại</button>
        </div>

        <section v-if="form" ref="panel" tabindex="-1" class="book-surface p-3 p-md-4 mb-4"
                 aria-labelledby="publish-title">
            <h2 id="publish-title" class="h5 mb-2">Ban hành phiên bản mới</h2>
            <p class="text-body-secondary">
                Chọn ngày trong tương lai, sau ngày bắt đầu của phiên bản gần nhất.
                {{ versions.length ? 'Phiên bản ' + versions[0].MaQuyDinh + ' hết hiệu lực vào ngày đã chọn.' : '' }}
            </p>
            <p v-if="formError" class="alert alert-danger" role="alert">{{ formError }}</p>
            <form @submit.prevent="publish">
                <fieldset class="row g-3" :disabled="busy">
                    <div class="col-md-8">
                        <label class="form-label" for="policy-name">Tên quy định</label>
                        <input id="policy-name" v-model.trim="form.TenQuyDinh" class="form-control" maxlength="150" required>
                    </div>
                    <div class="col-md-4">
                        <label class="form-label" for="policy-start">Ngày áp dụng</label>
                        <input id="policy-start" v-model="form.NgayApDung" type="date" class="form-control" required>
                    </div>
                    <div v-for="field in terms" :key="field.key" class="col-sm-6 col-lg-4">
                        <label class="form-label" :for="'policy-' + field.key">{{ field.label }}{{ field.unit }}</label>
                        <input :id="'policy-' + field.key" v-model.number="form[field.key]" type="number" class="form-control"
                               :min="field.min" :max="field.max" :step="field.step" required>
                    </div>
                    <div class="col-12 d-flex flex-wrap gap-2 mt-4">
                        <button class="btn btn-library" type="submit" :disabled="!latestOpen">
                            {{ submitting ? 'Đang ban hành…' : 'Ban hành' }}
                        </button>
                        <button class="btn btn-outline-secondary" type="button" @click="form = null">Hủy</button>
                    </div>
                </fieldset>
            </form>
        </section>

        <section v-else-if="displayPolicy && !loadingDetail" ref="panel" tabindex="-1"
                 class="book-surface p-3 p-md-4 mb-4" aria-labelledby="policy-detail-title">
            <div class="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-3">
                <div>
                    <h2 id="policy-detail-title" class="h5 mb-2">{{ detail ? 'Chi tiết phiên bản' : 'Quy định hiện hành' }}</h2>
                    <p class="fw-semibold mb-0 catalog-text">{{ displayPolicy.TenQuyDinh }}</p>
                </div>
                <button v-if="detail" class="btn btn-sm btn-outline-secondary" type="button"
                        :disabled="busy" @click="detail = null">Về quy định hiện hành</button>
            </div>
            <dl class="book-detail-fields row g-3 mx-0 mb-0">
                <div class="col-sm-6"><dt>Mã quy định</dt><dd>{{ displayPolicy.MaQuyDinh }}</dd></div>
                <div class="col-sm-6"><dt>Trạng thái</dt><dd>{{ statuses[displayPolicy.TrangThai].label }}</dd></div>
                <div class="col-sm-6"><dt>Ngày áp dụng</dt><dd>{{ formatDate(displayPolicy.NgayApDung) }}</dd></div>
                <div class="col-sm-6"><dt>Ngày hết hiệu lực</dt><dd>{{ formatDate(displayPolicy.NgayKetThuc) }}</dd></div>
                <div v-for="field in terms" :key="field.key" class="col-sm-6">
                    <dt>{{ field.label }}</dt><dd>{{ formatTerm(field, displayPolicy[field.key]) }}</dd>
                </div>
            </dl>
        </section>
        <p v-else-if="!loading && !listError && !loadingDetail && !form && !current" class="book-state book-surface mb-4"
           role="status">Chưa có quy định hiện hành.</p>

        <section class="catalog-card" aria-labelledby="policy-history-title">
            <div class="catalog-toolbar">
                <h2 id="policy-history-title" class="h5 mb-0">Lịch sử phiên bản</h2>
            </div>
            <p v-if="loading" class="catalog-state" role="status">Đang tải danh sách phiên bản…</p>
            <div v-else-if="listError" class="catalog-state text-danger" role="alert">
                {{ listError }}
                <button class="btn btn-sm btn-outline-danger ms-2" type="button" :disabled="busy"
                        @click="loadPolicies">Thử lại</button>
            </div>
            <p v-else-if="!versions.length" class="catalog-state" role="status">
                Chưa có phiên bản quy định. Cần một phiên bản đang mở để ban hành bản kế tiếp.
            </p>
            <div v-else class="table-responsive">
                <p class="table-scroll-hint d-sm-none">Cuộn ngang nếu chưa thấy hết các cột.</p>
                <table class="table catalog-table align-middle mb-0">
                    <thead>
                        <tr>
                            <th scope="col">Phiên bản</th><th scope="col">Ngày áp dụng</th><th scope="col">Ngày hết hiệu lực</th>
                            <th scope="col">Trạng thái</th><th scope="col">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="policy in versions" :key="policy.MaQuyDinh">
                            <td class="catalog-text">
                                <strong>{{ policy.TenQuyDinh }}</strong>
                                <small class="d-block text-body-secondary">{{ policy.MaQuyDinh }}</small>
                            </td>
                            <td class="text-nowrap">{{ formatDate(policy.NgayApDung) }}</td>
                            <td class="text-nowrap">{{ formatDate(policy.NgayKetThuc) }}</td>
                            <td><span class="badge" :class="statuses[policy.TrangThai].badge">{{ statuses[policy.TrangThai].label }}</span></td>
                            <td>
                                <button class="btn btn-sm btn-outline-secondary text-nowrap" type="button" :disabled="busy || Boolean(form)"
                                        @click="openDetail(policy.MaQuyDinh)">Chi tiết</button>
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
import { authSession } from '../services/auth.service.js';
import policyService from '../services/quydinhmuonsach.service.js';
import { formatDate, formatMoney } from '../utils/loan-display.js';

const terms = [
    { key: 'SoSachMuonToiDa', label: 'Số sách mượn tối đa', min: 1, max: 2147483647, step: 1 },
    { key: 'SoNgayMuonToiDa', label: 'Số ngày mượn tối đa', min: 1, max: 2147483647, step: 1 },
    { key: 'MucPhatQuaHan', label: 'Phạt quá hạn mỗi ngày', min: 0, max: 999999999999, step: 1, unit: ' (VNĐ)' },
    { key: 'TyLePhatRachSach', label: 'Phạt rách sách', min: 0, max: 999.99, step: 0.01, unit: ' (%)' },
    { key: 'TyLePhatHuHongSach', label: 'Phạt hư hỏng', min: 0, max: 999.99, step: 0.01, unit: ' (%)' },
    { key: 'TyLeBoiThuongMatSach', label: 'Bồi thường mất sách', min: 0, max: 999.99, step: 0.01, unit: ' (%)' },
];
const rateFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export default {
    data() {
        return {
            terms,
            statuses: {
                CHUA_AP_DUNG: { label: 'Chưa áp dụng', badge: 'text-bg-warning' },
                DANG_AP_DUNG: { label: 'Đang áp dụng', badge: 'text-bg-success' },
                HET_HIEU_LUC: { label: 'Hết hiệu lực', badge: 'text-bg-secondary' },
            },
            current: null, versions: [], detail: null, selectedCode: '', form: null,
            loading: false, loadingDetail: false, confirming: false, submitting: false,
            notice: '', listError: '', detailError: '', formError: '',
        };
    },
    computed: {
        busy() {
            return this.loading || this.loadingDetail || this.confirming || this.submitting;
        },
        displayPolicy() {
            return this.detail || this.current;
        },
        latestOpen() {
            return !this.listError && this.versions.length > 0 && !this.versions[0].NgayKetThuc;
        },
    },
    mounted() {
        this.loadPolicies();
    },
    beforeUnmount() {
        if (this.confirming) Swal.close();
    },
    methods: {
        formatDate,
        formatTerm(field, value) {
            if (field.key === 'MucPhatQuaHan') return formatMoney(value);
            if (field.step === 0.01) return rateFormat.format(value) + '%';
            return rateFormat.format(value);
        },
        async loadPolicies() {
            if (this.loading) return;
            this.loading = true;
            this.listError = '';
            try {
                const [versions, current] = await Promise.all([
                    policyService.getAll(),
                    policyService.getCurrent().catch((error) => {
                        if (error.response?.status === 404) return null;
                        throw error;
                    }),
                ]);
                this.versions = versions;
                this.current = current;
            } catch (error) {
                this.listError = error.response?.data?.message || 'Chưa tải được quy định mượn sách.';
            } finally {
                this.loading = false;
            }
        },
        async focusPanel() {
            await this.$nextTick();
            this.$refs.panel?.focus();
        },
        async openDetail(code) {
            if (this.busy || this.form) return;
            this.selectedCode = code;
            this.notice = '';
            this.detail = null;
            this.detailError = '';
            this.loadingDetail = true;
            try {
                this.detail = await policyService.get(code);
            } catch (error) {
                this.detailError = error.response?.data?.message || 'Chưa tải được phiên bản quy định.';
            } finally {
                this.loadingDetail = false;
            }
            await this.focusPanel();
        },
        openForm() {
            if (this.busy || !this.latestOpen) return;
            this.form = { TenQuyDinh: '', NgayApDung: '' };
            for (const field of this.terms) {
                this.form[field.key] = this.current?.[field.key] ?? '';
            }
            this.formError = '';
            this.detailError = '';
            this.notice = '';
            this.focusPanel();
        },
        async publish() {
            if (this.busy || !this.form || !this.latestOpen) return;
            const data = { ...this.form };
            const route = this.$route;
            const admin = authSession.user;
            this.confirming = true;
            this.formError = '';
            try {
                const answer = await Swal.fire({
                    title: 'Ban hành phiên bản mới?',
                    text: data.TenQuyDinh + ' · Ngày áp dụng ' + formatDate(data.NgayApDung),
                    icon: 'question', showCancelButton: true,
                    confirmButtonText: 'Xác nhận ban hành', cancelButtonText: 'Quay lại',
                    confirmButtonColor: '#1b4435',
                });
                if (!answer.isConfirmed || this.$route !== route || authSession.user !== admin) return;
                this.confirming = false;
                this.submitting = true;
                this.detail = await policyService.publish(data);
                if (this.$route !== route || authSession.user !== admin) return;
                this.form = null;
                this.notice = 'Đã ban hành phiên bản quy định.';
                await this.loadPolicies();
                await this.focusPanel();
            } catch (error) {
                if (this.$route !== route || authSession.user !== admin) return;
                this.formError = error.response?.data?.message || 'Chưa ban hành được phiên bản quy định.';
                if (error.response?.status === 409) await this.loadPolicies();
            } finally {
                this.confirming = false;
                this.submitting = false;
            }
        },
    },
};
</script>
