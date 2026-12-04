<template>
    <section class="container site-container book-page" aria-labelledby="accounts-title">
        <div class="d-flex flex-wrap align-items-start justify-content-between gap-3 mb-4">
            <h1 id="accounts-title" class="book-heading mb-0">Quản lý tài khoản</h1>
            <button class="btn btn-library" type="button" :disabled="busy || Boolean(form)" @click="startCreate">Tạo tài khoản</button>
        </div>
        <p v-if="notice" class="alert alert-success" role="status">{{ notice }}</p>
        <p v-if="actionError" class="alert alert-danger" role="alert">{{ actionError }}</p>
        <p v-if="loadingDetail" class="book-state book-surface mb-4" role="status">Đang tải chi tiết tài khoản…</p>
        <div v-else-if="detailError" class="alert alert-danger" role="alert">
            {{ detailError }}
            <button class="btn btn-sm btn-outline-danger ms-2" type="button" :disabled="busy"
                    @click="openAccount(selectedCode)">Thử lại</button>
        </div>

        <section v-if="form" ref="panel" tabindex="-1" class="book-surface p-3 p-md-4 mb-4" aria-labelledby="account-form-title">
            <h2 id="account-form-title" class="h5 mb-3">{{ creating ? 'Tạo tài khoản' : 'Cập nhật hồ sơ' }}</h2>
            <p v-if="!creating" class="text-body-secondary">{{ account.TenDangNhap }} · {{ roleLabels[account.VaiTro] }}</p>
            <p v-if="formError" class="alert alert-danger" role="alert">{{ formError }}</p>
            <form @submit.prevent="save">
                <fieldset :disabled="busy" class="row g-3">
                    <template v-if="creating">
                        <div class="col-sm-6">
                            <label class="form-label" for="account-form-role">Vai trò</label>
                            <select id="account-form-role" v-model="form.VaiTro" class="form-select" @change="resetProfile">
                                <option value="DOC_GIA">Độc giả</option>
                                <option value="QUAN_LY">Quản lý thư viện</option>
                            </select>
                        </div>
                        <div class="col-sm-6">
                            <label class="form-label" for="account-username">Tên đăng nhập</label>
                            <input id="account-username" v-model.trim="form.TenDangNhap" class="form-control"
                                   autocomplete="off" maxlength="50" required>
                        </div>
                        <div class="col-sm-6">
                            <label class="form-label" for="account-password">Mật khẩu ban đầu</label>
                            <input id="account-password" v-model="form.Password" type="password" class="form-control"
                                   minlength="8" autocomplete="new-password" required>
                        </div>
                        <div class="col-sm-6">
                            <label class="form-label" for="account-confirm-password">Nhập lại mật khẩu</label>
                            <input id="account-confirm-password" v-model="form.ConfirmPassword" type="password"
                                   class="form-control" minlength="8" autocomplete="new-password" required>
                        </div>
                    </template>
                    <div v-for="field in formFields" :key="field.key" class="col-sm-6">
                        <label class="form-label" :for="'account-' + field.key">{{ field.label }}</label>
                        <select v-if="field.key === 'Phai'" :id="'account-' + field.key" v-model="form.profile.Phai"
                                class="form-select" required>
                            <option value="" disabled>Chọn giới tính</option>
                            <option>Nam</option><option>Nữ</option><option>Khác</option>
                        </select>
                        <input v-else :id="'account-' + field.key" v-model.trim="form.profile[field.key]"
                               class="form-control" :type="field.type || 'text'" :maxlength="field.max" required>
                    </div>
                    <div class="col-12 d-flex gap-2">
                        <button class="btn btn-library" type="submit">{{ saving ? 'Đang lưu…' : 'Lưu tài khoản' }}</button>
                        <button class="btn btn-outline-secondary" type="button" @click="form = null">Hủy</button>
                    </div>
                </fieldset>
            </form>
        </section>

        <section v-else-if="account && !loadingDetail" ref="panel" tabindex="-1"
                 class="book-surface p-3 p-md-4 mb-4" aria-labelledby="account-detail-title">
            <div class="d-flex justify-content-between align-items-start gap-2 mb-3">
                <h2 id="account-detail-title" class="h5 mb-0 catalog-text">{{ account.TenDangNhap }}</h2>
                <button class="btn btn-sm btn-outline-secondary" type="button" :disabled="busy"
                        @click="account = null">Đóng</button>
            </div>
            <dl class="book-detail-fields row g-3 mx-0 mb-3">
                <div class="col-sm-6"><dt>Mã tài khoản</dt><dd>{{ account.MaTaiKhoan }}</dd></div>
                <div class="col-sm-6"><dt>Vai trò</dt><dd>{{ roleLabels[account.VaiTro] }}</dd></div>
                <div class="col-sm-6"><dt>Trạng thái</dt><dd>{{ statusLabels[account.TrangThai] }}</dd></div>
                <div class="col-sm-6"><dt>Ngày tạo</dt><dd>{{ formatDateTime(account.NgayTao) }}</dd></div>
                <div v-if="account.profile" class="col-sm-6">
                    <dt>{{ account.VaiTro === 'DOC_GIA' ? 'Mã độc giả' : 'Mã nhân viên' }}</dt>
                    <dd>{{ account.MaDocGia || account.MSNV }}</dd>
                </div>
                <template v-if="account.profile">
                    <div v-for="field in fieldsFor(account.VaiTro)" :key="field.key" class="col-sm-6">
                        <dt>{{ field.label }}</dt>
                        <dd class="catalog-text">
                            {{ field.key === 'NgaySinh' ? formatDate(account.profile.NgaySinh) : account.profile[field.key] }}
                        </dd>
                    </div>
                </template>
            </dl>
            <p v-if="!account.profile" class="text-body-secondary">Chưa tìm thấy hồ sơ liên kết.</p>
            <div v-if="account.VaiTro !== 'ADMIN'" class="d-flex flex-wrap gap-2">
                <button v-if="account.profile" class="btn btn-library" type="button" :disabled="busy"
                        @click="startEdit">Cập nhật hồ sơ</button>
                <button class="btn" :class="account.TrangThai === 'HOAT_DONG' ? 'btn-outline-danger' : 'btn-outline-secondary'"
                        type="button" :disabled="busy" @click="changeStatus">
                    {{ account.TrangThai === 'HOAT_DONG' ? 'Khóa tài khoản' : 'Mở khóa tài khoản' }}
                </button>
            </div>
        </section>

        <section class="catalog-card" aria-label="Danh sách tài khoản">
            <form class="catalog-toolbar" @submit.prevent="search">
                <fieldset class="row g-2 align-items-end" :disabled="busy || Boolean(form)">
                    <div class="col-md">
                        <label for="accounts-q" class="form-label">Từ khóa</label>
                        <input id="accounts-q" v-model.trim="query" type="search" class="form-control" maxlength="255"
                               placeholder="Mã tài khoản, tên đăng nhập, họ tên">
                    </div>
                    <div class="col-sm-6 col-md-3">
                        <label for="accounts-role" class="form-label">Vai trò</label>
                        <select id="accounts-role" v-model="role" class="form-select">
                            <option value="">Tất cả vai trò</option>
                            <option v-for="(label, code) in roleLabels" :key="code" :value="code">{{ label }}</option>
                        </select>
                    </div>
                    <div class="col-sm-6 col-md-3">
                        <label for="accounts-status" class="form-label">Trạng thái</label>
                        <select id="accounts-status" v-model="status" class="form-select">
                            <option value="">Tất cả trạng thái</option>
                            <option v-for="(label, code) in statusLabels" :key="code" :value="code">{{ label }}</option>
                        </select>
                    </div>
                    <div class="col-auto"><button class="btn btn-library" type="submit">Tìm kiếm</button></div>
                </fieldset>
            </form>
            <p v-if="loadingList" class="catalog-state" role="status">Đang tải danh sách tài khoản…</p>
            <div v-else-if="listError" class="catalog-state text-danger" role="alert">
                {{ listError }}
                <button class="btn btn-sm btn-outline-danger ms-2" type="button" :disabled="busy" @click="loadAccounts">Thử lại</button>
            </div>
            <p v-else-if="!accounts.length" class="catalog-state" role="status">
                {{ Object.keys(filters).length ? 'Không tìm thấy tài khoản phù hợp.' : 'Chưa có tài khoản nào.' }}
            </p>
            <div v-else class="table-responsive">
                <p class="table-scroll-hint d-sm-none">Cuộn ngang nếu chưa thấy hết các cột.</p>
                <table class="table catalog-table align-middle mb-0">
                    <thead>
                        <tr>
                            <th scope="col">Tài khoản</th><th scope="col">Họ tên</th><th scope="col">Vai trò</th>
                            <th scope="col">Trạng thái</th><th scope="col">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="item in accounts" :key="item.MaTaiKhoan">
                            <td class="catalog-text">
                                <strong>{{ item.TenDangNhap }}</strong>
                                <small class="d-block text-body-secondary">{{ item.MaTaiKhoan }}</small>
                            </td>
                            <td class="catalog-text">{{ item.HoTen || '—' }}</td>
                            <td>{{ roleLabels[item.VaiTro] }}</td>
                            <td><span class="badge" :class="item.TrangThai === 'HOAT_DONG' ? 'text-bg-success' : 'text-bg-secondary'">
                                {{ statusLabels[item.TrangThai] }}
                            </span></td>
                            <td>
                                <button class="btn btn-sm btn-outline-secondary text-nowrap" type="button" :disabled="busy || Boolean(form)"
                                        @click="openAccount(item.MaTaiKhoan)">Chi tiết</button>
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
import accountService from '../services/taikhoan.service.js';
import { authSession } from '../services/auth.service.js';
import { formatDate, formatDateTime } from '../utils/loan-display.js';

const readerFields = [
    { key: 'HoLot', label: 'Họ lót', max: 60 },
    { key: 'Ten', label: 'Tên', max: 30 },
    { key: 'NgaySinh', label: 'Ngày sinh', type: 'date' },
    { key: 'Phai', label: 'Giới tính' },
    { key: 'DienThoai', label: 'Số điện thoại', type: 'tel', max: 15 },
    { key: 'DiaCHi', label: 'Địa chỉ', max: 255 },
];
const employeeFields = [
    { key: 'HoTenNV', label: 'Họ tên', max: 100 },
    { key: 'Chucvu', label: 'Chức vụ', max: 50 },
    { key: 'SoDienThoai', label: 'Số điện thoại', type: 'tel', max: 15 },
    { key: 'Diachi', label: 'Địa chỉ', max: 255 },
];

export default {
    data() {
        return {
            accounts: [], account: null, selectedCode: '', form: null, creating: false,
            query: '', role: '', status: '', filters: {},
            roleLabels: { DOC_GIA: 'Độc giả', QUAN_LY: 'Quản lý thư viện', ADMIN: 'Quản trị viên' },
            statusLabels: { HOAT_DONG: 'Hoạt động', BI_KHOA: 'Bị khóa' },
            loadingList: false, loadingDetail: false, saving: false, confirming: false, changing: false,
            notice: '', actionError: '', listError: '', detailError: '', formError: '',
        };
    },
    computed: {
        busy() {
            return this.loadingList || this.loadingDetail || this.saving || this.confirming || this.changing;
        },
        formFields() {
            return this.fieldsFor(this.form.VaiTro);
        },
    },
    mounted() {
        this.loadAccounts();
    },
    beforeUnmount() {
        if (this.confirming) Swal.close();
    },
    methods: {
        formatDate, formatDateTime,
        fieldsFor(role) {
            return role === 'DOC_GIA' ? readerFields : employeeFields;
        },
        search() {
            if (this.busy || this.form) return;
            this.filters = {};
            if (this.query) this.filters.q = this.query;
            if (this.role) this.filters.VaiTro = this.role;
            if (this.status) this.filters.TrangThai = this.status;
            this.account = null;
            this.detailError = '';
            this.notice = '';
            this.actionError = '';
            this.loadAccounts();
        },
        async loadAccounts() {
            if (this.loadingList) return;
            this.loadingList = true;
            this.listError = '';
            try {
                this.accounts = await accountService.getAll(this.filters);
            } catch (error) {
                this.listError = error.response?.data?.message || 'Chưa tải được danh sách tài khoản.';
            } finally {
                this.loadingList = false;
            }
        },
        async loadAccount(code) {
            this.selectedCode = code;
            this.loadingDetail = true;
            this.detailError = '';
            try {
                this.account = await accountService.get(code);
            } catch (error) {
                this.detailError = error.response?.data?.message || 'Chưa tải được chi tiết tài khoản.';
            } finally {
                this.loadingDetail = false;
            }
        },
        async focusPanel() {
            await this.$nextTick();
            this.$refs.panel?.focus();
        },
        async openAccount(code) {
            if (this.busy || this.form) return;
            this.account = null;
            this.notice = '';
            this.actionError = '';
            await this.loadAccount(code);
            await this.focusPanel();
        },
        startCreate() {
            this.account = null;
            this.detailError = '';
            this.notice = '';
            this.actionError = '';
            this.creating = true;
            this.form = { VaiTro: 'DOC_GIA', TenDangNhap: '', Password: '', ConfirmPassword: '', profile: {} };
            this.resetProfile();
            this.focusPanel();
        },
        resetProfile() {
            this.form.profile = Object.fromEntries(this.formFields.map((field) => [field.key, '']));
            this.formError = '';
        },
        startEdit() {
            if (this.busy || !this.account?.profile || this.account.VaiTro === 'ADMIN') return;
            const { VaiTro, profile } = this.account;
            const fields = this.fieldsFor(VaiTro);
            this.creating = false;
            this.formError = '';
            this.notice = '';
            this.actionError = '';
            const profileData = {};
            for (const field of fields) {
                const value = profile[field.key];
                profileData[field.key] = field.key === 'NgaySinh' ? value.slice(0, 10) : value;
            }
            this.form = { VaiTro, profile: profileData };
            this.focusPanel();
        },
        async save() {
            if (this.busy || !this.form) return;
            this.saving = true;
            this.formError = '';
            try {
                this.account = this.creating
                    ? await accountService.create(this.form)
                    : await accountService.update(this.account.MaTaiKhoan, this.form.profile);
                this.notice = this.creating ? 'Đã tạo tài khoản.' : 'Đã cập nhật hồ sơ.';
                this.form = null;
                await this.loadAccounts();
                await this.focusPanel();
            } catch (error) {
                this.formError = error.response?.data?.message || 'Chưa lưu được tài khoản.';
            } finally {
                this.saving = false;
            }
        },
        async changeStatus() {
            if (this.busy || !this.account || this.account.VaiTro === 'ADMIN') return;
            const { MaTaiKhoan, TenDangNhap, TrangThai } = this.account;
            const lock = TrangThai === 'HOAT_DONG';
            const label = lock ? 'Khóa tài khoản' : 'Mở khóa tài khoản';
            const route = this.$route;
            const actor = authSession.user;
            this.confirming = true;
            this.actionError = '';
            this.notice = '';
            try {
                const answer = await Swal.fire({
                    title: label + '?', text: TenDangNhap, icon: 'warning', showCancelButton: true,
                    confirmButtonText: label, cancelButtonText: 'Quay lại',
                    confirmButtonColor: lock ? '#a13b33' : '#1b4435',
                });
                if (!answer.isConfirmed || this.$route !== route || authSession.user !== actor) return;
                this.confirming = false;
                this.changing = true;
                const result = await accountService.setLocked(MaTaiKhoan, lock);
                if (this.$route !== route || authSession.user !== actor) return;
                this.account = { ...this.account, ...result };
                this.notice = lock ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.';
                await Promise.all([this.loadAccounts(), this.loadAccount(MaTaiKhoan)]);
                await this.focusPanel();
            } catch (error) {
                this.actionError = error.response?.data?.message || 'Chưa đổi được trạng thái tài khoản.';
            } finally {
                this.confirming = false;
                this.changing = false;
            }
        },
    },
};
</script>
