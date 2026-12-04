<template>
    <section class="container site-container book-page" aria-labelledby="readers-title">
        <h1 id="readers-title" class="book-heading mb-4">Quản lý độc giả</h1>

        <p v-if="loadingDetail" class="book-state book-surface mb-4" role="status">Đang tải hồ sơ độc giả…</p>
        <div v-else-if="detailError" class="alert alert-danger" role="alert">
            {{ detailError }}
            <button class="btn btn-sm btn-outline-danger ms-2" type="button" :disabled="busy"
                    @click="openReader(selectedCode)">Thử lại</button>
        </div>

        <section v-if="reader" ref="panel" tabindex="-1" class="book-surface p-3 p-md-4 mb-4"
                 aria-labelledby="reader-detail-title">
            <div class="d-flex justify-content-between align-items-start gap-3 mb-3">
                <div>
                    <h2 id="reader-detail-title" class="h5 catalog-text mb-1">{{ fullName(reader) }}</h2>
                    <p class="text-body-secondary mb-0">{{ reader.MaDocGia }} · {{ accountStatus(reader) }}</p>
                </div>
                <button class="btn btn-sm btn-outline-secondary" type="button" :disabled="busy"
                        @click="clearReader">Đóng</button>
            </div>
            <nav class="d-flex flex-wrap gap-2 mb-3" aria-label="Thông tin độc giả">
                <button v-for="section in sections" :key="section.id" class="btn btn-sm"
                        :class="activeSection === section.id ? 'btn-library' : 'btn-outline-secondary'"
                        type="button" :aria-pressed="activeSection === section.id"
                        :disabled="busy || Boolean(form)" @click="selectSection(section.id)">{{ section.label }}</button>
            </nav>

            <template v-if="activeSection === 'profile'">
                <template v-if="!form">
                    <dl class="book-detail-fields row g-3 mx-0 mb-3">
                        <div class="col-sm-6"><dt>Họ lót</dt><dd>{{ reader.HoLot }}</dd></div>
                        <div class="col-sm-6"><dt>Tên</dt><dd>{{ reader.Ten }}</dd></div>
                        <div class="col-sm-6"><dt>Ngày sinh</dt><dd>{{ formatDate(reader.NgaySinh) }}</dd></div>
                        <div class="col-sm-6"><dt>Giới tính</dt><dd>{{ reader.Phai }}</dd></div>
                        <div class="col-sm-6"><dt>Số điện thoại</dt><dd>{{ reader.DienThoai }}</dd></div>
                        <div class="col-sm-6"><dt>Địa chỉ</dt><dd class="catalog-text">{{ reader.DiaCHi }}</dd></div>
                    </dl>
                    <button class="btn btn-library" type="button" :disabled="busy" @click="startEdit">Chỉnh sửa hồ sơ</button>
                </template>
                <form v-else @submit.prevent="save">
                    <div v-if="formError" class="alert alert-danger" role="alert">{{ formError }}</div>
                    <fieldset :disabled="busy">
                        <div class="row g-3">
                            <div class="col-sm-6">
                                <label class="form-label" for="reader-family-name">Họ lót</label>
                                <input id="reader-family-name" v-model.trim="form.HoLot" class="form-control" maxlength="60" required>
                            </div>
                            <div class="col-sm-6">
                                <label class="form-label" for="reader-given-name">Tên</label>
                                <input id="reader-given-name" v-model.trim="form.Ten" class="form-control" maxlength="30" required>
                            </div>
                            <div class="col-sm-6">
                                <label class="form-label" for="reader-birth-date">Ngày sinh</label>
                                <input id="reader-birth-date" v-model="form.NgaySinh" class="form-control" type="date" required>
                            </div>
                            <div class="col-sm-6">
                                <label class="form-label" for="reader-sex">Giới tính</label>
                                <select id="reader-sex" v-model="form.Phai" class="form-select" required>
                                    <option>Nam</option><option>Nữ</option><option>Khác</option>
                                </select>
                            </div>
                            <div class="col-sm-6">
                                <label class="form-label" for="reader-phone">Số điện thoại</label>
                                <input id="reader-phone" v-model.trim="form.DienThoai" class="form-control" type="tel" maxlength="15" required>
                            </div>
                            <div class="col-sm-6">
                                <label class="form-label" for="reader-address">Địa chỉ</label>
                                <input id="reader-address" v-model.trim="form.DiaCHi" class="form-control" maxlength="255" required>
                            </div>
                        </div>
                        <div class="d-flex gap-2 mt-3">
                            <button class="btn btn-library" type="submit">{{ saving ? 'Đang lưu…' : 'Lưu hồ sơ' }}</button>
                            <button class="btn btn-outline-secondary" type="button" @click="form = null">Hủy</button>
                        </div>
                    </fieldset>
                </form>
            </template>

            <template v-else>
                <p v-if="loadingRelated" role="status" class="mb-0">Đang tải dữ liệu của độc giả…</p>
                <div v-else-if="relatedError" class="alert alert-danger mb-0" role="alert">
                    {{ relatedError }}
                    <button class="btn btn-sm btn-outline-danger ms-2" type="button" @click="loadRelated">Thử lại</button>
                </div>
                <p v-else-if="!related.length" class="text-body-secondary mb-0" role="status">
                    {{ activeSection === 'loans' ? 'Độc giả chưa có lượt mượn.' : 'Độc giả chưa có phiếu phạt.' }}
                </p>
                <template v-else-if="activeSection === 'loans'">
                    <ul class="list-group mb-3">
                        <li v-for="loan in related" :key="loan._id"
                            class="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2">
                            <div class="catalog-text">
                                <strong>{{ loan.sach?.TenSach || loan.MaSach }}</strong>
                                <small class="d-block text-body-secondary">{{ formatDate(loan.NgayMuon) }} · {{ loanStatusLabel(loan.TrangThai) }}</small>
                            </div>
                            <button class="btn btn-sm btn-outline-secondary" type="button" @click="relatedDetail = loan">Chi tiết</button>
                        </li>
                    </ul>
                    <section v-if="relatedDetail" class="border rounded-3 p-3" aria-labelledby="reader-loan-title">
                        <div class="d-flex justify-content-between align-items-center gap-2 mb-3">
                            <h3 id="reader-loan-title" class="h6 mb-0">Chi tiết lượt mượn</h3>
                            <button class="btn btn-sm btn-outline-secondary" type="button" @click="relatedDetail = null">Đóng</button>
                        </div>
                        <LoanDetail :loan="relatedDetail" />
                    </section>
                </template>
                <template v-else>
                    <ul class="list-group mb-3">
                        <li v-for="fine in related" :key="fine.MaPhieuPhat"
                            class="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2">
                            <div class="catalog-text">
                                <strong>{{ fine.MaPhieuPhat }} · {{ violationLabel(fine.LoaiViPham) }} · {{ formatMoney(fine.SoTienPhat) }}</strong>
                                <small class="d-block text-body-secondary">{{ formatDate(fine.NgayLap) }} · {{ fineStatusLabel(fine.TrangThai) }}</small>
                            </div>
                            <button class="btn btn-sm btn-outline-secondary" type="button" @click="relatedDetail = fine">Chi tiết</button>
                        </li>
                    </ul>
                    <FineDetails v-if="relatedDetail" :fine="relatedDetail" @close="relatedDetail = null" />
                </template>
            </template>
        </section>

        <section class="catalog-card" aria-label="Danh sách độc giả">
            <form class="catalog-toolbar" @submit.prevent="search">
                <fieldset :disabled="busy || Boolean(form)" class="d-flex flex-wrap gap-2">
                    <label for="reader-query" class="visually-hidden">Tìm độc giả</label>
                    <input id="reader-query" v-model.trim="query" type="search" class="form-control catalog-search"
                           maxlength="255" placeholder="Mã, họ tên hoặc số điện thoại">
                    <button class="btn btn-library" type="submit">Tìm kiếm</button>
                </fieldset>
            </form>
            <p v-if="loadingList" class="catalog-state" role="status">Đang tải danh sách độc giả…</p>
            <div v-else-if="listError" class="catalog-state text-danger" role="alert">
                {{ listError }}
                <button class="btn btn-sm btn-outline-danger ms-2" type="button" :disabled="busy"
                        @click="loadReaders">Thử lại</button>
            </div>
            <p v-else-if="!readers.length" class="catalog-state" role="status">
                {{ appliedQuery ? 'Không tìm thấy độc giả phù hợp.' : 'Chưa có độc giả nào.' }}
            </p>
            <div v-else class="table-responsive">
                <p class="table-scroll-hint d-sm-none">Cuộn ngang nếu chưa thấy hết các cột.</p>
                <table class="table catalog-table align-middle mb-0">
                    <thead>
                        <tr>
                            <th scope="col">Mã độc giả</th><th scope="col">Họ tên</th><th scope="col">Số điện thoại</th>
                            <th scope="col">Tài khoản</th><th scope="col">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="item in readers" :key="item.MaDocGia">
                            <td>{{ item.MaDocGia }}</td>
                            <td class="fw-semibold catalog-text">{{ fullName(item) }}</td>
                            <td>{{ item.DienThoai }}</td>
                            <td>{{ accountStatus(item) }}</td>
                            <td>
                                <button class="btn btn-sm btn-outline-secondary text-nowrap" type="button"
                                        :disabled="busy || Boolean(form)" @click="openReader(item.MaDocGia)">Chi tiết</button>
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
import FineDetails from '../components/FineDetails.vue';
import readerService from '../services/docgia.service.js';
import loanService from '../services/theodoimuonsach.service.js';
import fineService from '../services/phieuphat.service.js';
import { formatDate, formatMoney, loanStatusLabel, fineStatusLabel, violationLabel } from '../utils/loan-display.js';

export default {
    components: { LoanDetail, FineDetails },
    data() {
        return {
            readers: [], reader: null, selectedCode: '', query: '', appliedQuery: '',
            form: null, related: [], relatedDetail: null, activeSection: 'profile',
            loadingList: false, loadingDetail: false, loadingRelated: false, saving: false,
            listError: '', detailError: '', relatedError: '', formError: '',
            sections: [
                { id: 'profile', label: 'Hồ sơ' },
                { id: 'loans', label: 'Lịch sử mượn trả' },
                { id: 'fines', label: 'Phiếu phạt' },
            ],
        };
    },
    computed: {
        busy() {
            return this.loadingList || this.loadingDetail || this.loadingRelated || this.saving;
        },
    },
    mounted() {
        this.loadReaders();
    },
    methods: {
        formatDate, formatMoney, loanStatusLabel, fineStatusLabel, violationLabel,
        fullName(reader) {
            return [reader.HoLot, reader.Ten].join(' ');
        },
        accountStatus(reader) {
            const status = reader.taiKhoan?.TrangThai;
            if (status === 'HOAT_DONG') return 'Hoạt động';
            if (status === 'BI_KHOA') return 'Bị khóa';
            return 'Chưa có tài khoản liên kết';
        },
        search() {
            if (this.busy || this.form) return;
            this.appliedQuery = this.query;
            this.clearReader();
            this.loadReaders();
        },
        async loadReaders() {
            if (this.loadingList) return;
            this.loadingList = true;
            this.listError = '';
            try {
                this.readers = await readerService.getAll(this.appliedQuery);
            } catch (error) {
                this.listError = error.response?.data?.message || 'Chưa tải được danh sách độc giả.';
            } finally {
                this.loadingList = false;
            }
        },
        clearReader() {
            this.reader = null;
            this.selectedCode = '';
            this.activeSection = 'profile';
            this.form = null;
            this.related = [];
            this.relatedDetail = null;
            this.detailError = '';
            this.relatedError = '';
        },
        async openReader(code) {
            if (this.busy || this.form) return;
            this.clearReader();
            this.selectedCode = code;
            this.loadingDetail = true;
            try {
                this.reader = await readerService.get(code);
                await this.$nextTick();
                this.$refs.panel?.focus();
            } catch (error) {
                this.detailError = error.response?.data?.message || 'Chưa tải được hồ sơ độc giả.';
            } finally {
                this.loadingDetail = false;
            }
        },
        startEdit() {
            const { HoLot, Ten, NgaySinh, Phai, DiaCHi, DienThoai } = this.reader;
            this.formError = '';
            this.form = { HoLot, Ten, NgaySinh: NgaySinh.slice(0, 10), Phai, DiaCHi, DienThoai };
            this.$nextTick(() => this.$refs.panel?.querySelector('input')?.focus());
        },
        async save() {
            if (this.busy || !this.form) return;
            this.saving = true;
            this.formError = '';
            const route = this.$route;
            try {
                this.reader = await readerService.update(this.reader.MaDocGia, this.form);
                this.form = null;
                await this.loadReaders();
                if (this.$route === route) {
                    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Đã cập nhật hồ sơ',
                        showConfirmButton: false, timer: 2500 });
                }
            } catch (error) {
                this.formError = error.response?.data?.message || 'Chưa lưu được hồ sơ độc giả.';
            } finally {
                this.saving = false;
            }
        },
        selectSection(section) {
            if (this.busy || this.form || section === this.activeSection) return;
            this.activeSection = section;
            this.related = [];
            this.relatedDetail = null;
            if (section !== 'profile') this.loadRelated();
        },
        async loadRelated() {
            if (this.loadingRelated || !this.reader) return;
            this.loadingRelated = true;
            this.relatedError = '';
            const service = this.activeSection === 'loans' ? loanService : fineService;
            try {
                this.related = await service.getAllForManager({ MaDocGia: this.reader.MaDocGia });
            } catch (error) {
                this.relatedError = error.response?.data?.message || 'Chưa tải được dữ liệu của độc giả.';
            } finally {
                this.loadingRelated = false;
            }
        },
    },
};
</script>
