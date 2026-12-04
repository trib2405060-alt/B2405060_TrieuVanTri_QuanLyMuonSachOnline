<template>
    <div class="container site-container catalog-page">
        <CatalogNav />
        <div class="catalog-heading d-flex flex-wrap align-items-start justify-content-between gap-3">
            <h1>Quản lý thể loại</h1>
            <button class="btn btn-library" type="button" :disabled="working" @click="openCreate">
                <i class="fa fa-plus me-2" aria-hidden="true"></i>Thêm thể loại
            </button>
        </div>

        <div v-if="notice" class="alert alert-success" role="status">{{ notice }}</div>
        <div v-if="actionError" class="alert alert-danger" role="alert">{{ actionError }}</div>

        <section v-if="detail" ref="panel" class="catalog-card catalog-panel p-4 mb-4" tabindex="-1" aria-label="Chi tiết thể loại">
            <div class="d-flex justify-content-between align-items-start gap-3 mb-3">
                <h2 class="h5 mb-0">Chi tiết thể loại</h2>
                <button class="btn btn-sm btn-outline-secondary" type="button" @click="closePanel">Đóng</button>
            </div>
            <dl class="row gy-2 mb-0">
                <dt class="col-sm-3">Mã</dt><dd class="col-sm-9 mb-0">{{ detail.MaTheLoai }}</dd>
                <dt class="col-sm-3">Tên</dt><dd class="col-sm-9 mb-0">{{ detail.TenTheLoai }}</dd>
                <dt class="col-sm-3">Mô tả</dt><dd class="col-sm-9 mb-0 catalog-text">{{ detail.MoTa || 'Chưa có mô tả' }}</dd>
            </dl>
        </section>

        <section v-if="showForm" ref="panel" class="catalog-card catalog-panel p-4 mb-4" tabindex="-1" aria-label="Biểu mẫu thể loại">
            <h2 class="h5 mb-3">{{ editingCode ? 'Sửa thể loại' : 'Thêm thể loại' }}</h2>
            <div v-if="formError" class="alert alert-danger" role="alert">{{ formError }}</div>
            <form @submit.prevent="save">
                <fieldset :disabled="working">
                    <div class="row g-3">
                        <div class="col-sm-4">
                            <label class="form-label" for="catalog-code">Mã thể loại</label>
                            <input id="catalog-code" v-model.trim="form.MaTheLoai" class="form-control"
                                   :readonly="Boolean(editingCode)" maxlength="10" required>
                        </div>
                        <div class="col-sm-8">
                            <label class="form-label" for="catalog-name">Tên thể loại</label>
                            <input id="catalog-name" v-model.trim="form.TenTheLoai" class="form-control" maxlength="100" required>
                        </div>
                        <div class="col-12">
                            <label class="form-label" for="catalog-extra">Mô tả (tùy chọn)</label>
                            <textarea id="catalog-extra" v-model.trim="form.MoTa" class="form-control" rows="3" maxlength="500"></textarea>
                        </div>
                    </div>
                    <div class="d-flex gap-2 mt-3">
                        <button class="btn btn-library" type="submit">Lưu</button>
                        <button class="btn btn-outline-secondary" type="button" @click="closePanel">Hủy</button>
                    </div>
                </fieldset>
            </form>
        </section>

        <section class="catalog-card" aria-labelledby="catalog-list-title">
            <div class="catalog-toolbar">
                <h2 id="catalog-list-title" class="h5 mb-3">Danh sách thể loại</h2>
                <form class="d-flex flex-wrap gap-2" @submit.prevent="loadItems">
                    <label class="visually-hidden" for="catalog-search">Tìm theo tên</label>
                    <input id="catalog-search" v-model.trim="searchName" class="form-control catalog-search"
                           type="search" placeholder="Tìm theo tên thể loại" maxlength="100">
                    <button class="btn btn-library" type="submit" :disabled="loading || working">Tìm kiếm</button>
                    <button v-if="searchName || appliedName" class="btn btn-outline-secondary" type="button"
                            :disabled="loading || working" @click="resetSearch">Xóa lọc</button>
                </form>
            </div>
            <p v-if="loading" class="catalog-state" role="status">Đang tải danh sách…</p>
            <p v-else-if="listError" class="catalog-state text-danger" role="alert">{{ listError }}</p>
            <p v-else-if="!items.length" class="catalog-state" role="status">
                {{ appliedName ? 'Không tìm thấy thể loại phù hợp.' : 'Chưa có thể loại nào.' }}
            </p>
            <div v-else class="table-responsive">
                <p class="table-scroll-hint d-sm-none">Cuộn ngang nếu chưa thấy hết các cột.</p>
                <table class="table catalog-table align-middle mb-0">
                    <thead>
                        <tr><th scope="col">Mã</th><th scope="col">Tên</th><th scope="col">Mô tả</th><th scope="col">Thao tác</th></tr>
                    </thead>
                    <tbody>
                        <tr v-for="item in items" :key="item.MaTheLoai">
                            <td class="text-nowrap">{{ item.MaTheLoai }}</td>
                            <td class="fw-semibold">{{ item.TenTheLoai }}</td>
                            <td class="catalog-text">{{ item.MoTa || '—' }}</td>
                            <td><div class="d-flex gap-2 text-nowrap">
                                <button class="btn btn-sm btn-outline-secondary" type="button" :disabled="working" @click="openItem(item.MaTheLoai, false)">Chi tiết</button>
                                <button class="btn btn-sm btn-outline-secondary" type="button" :disabled="working" @click="openItem(item.MaTheLoai, true)">Sửa</button>
                                <button class="btn btn-sm btn-outline-danger" type="button" :disabled="working" @click="remove(item)">Xóa</button>
                            </div></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
    </div>
</template>

<script>
import Swal from 'sweetalert2';
import CatalogNav from '../components/CatalogNav.vue';
import service from '../services/theloai.service.js';

export default {
    components: { CatalogNav },
    data() {
        return {
            items: [], searchName: '', appliedName: '',
            loading: false, working: false,
            listError: '', actionError: '', formError: '', notice: '',
            showForm: false, detail: null, editingCode: '',
            form: { MaTheLoai: '', TenTheLoai: '', MoTa: '' },
        };
    },
    mounted() {
        this.loadItems();
    },
    methods: {
        async loadItems() {
            if (this.loading) return;
            this.loading = true;
            this.listError = '';
            const name = this.searchName;
            try {
                const items = await service.getAll(name);
                this.items = items.sort((a, b) => a.MaTheLoai.localeCompare(b.MaTheLoai, 'vi'));
                this.appliedName = name;
            } catch (error) {
                this.listError = error.response?.data?.message || 'Chưa tải được danh sách thể loại.';
            } finally {
                this.loading = false;
            }
        },
        resetSearch() {
            this.searchName = '';
            this.loadItems();
        },
        closePanel() {
            this.showForm = false;
            this.detail = null;
        },
        openCreate() {
            this.detail = null;
            this.showForm = true;
            this.editingCode = '';
            this.form = { MaTheLoai: '', TenTheLoai: '', MoTa: '' };
            this.formError = '';
            this.actionError = '';
            this.notice = '';
            this.$nextTick(() => this.$refs.panel?.focus());
        },
        async openItem(id, edit) {
            if (this.working) return;
            this.working = true;
            this.actionError = '';
            this.notice = '';
            try {
                const item = await service.get(id);
                this.closePanel();
                if (edit) {
                    this.editingCode = item.MaTheLoai;
                    this.form = { MaTheLoai: item.MaTheLoai, TenTheLoai: item.TenTheLoai, MoTa: item.MoTa || '' };
                    this.formError = '';
                    this.showForm = true;
                } else {
                    this.detail = item;
                }
                this.$nextTick(() => this.$refs.panel?.focus());
            } catch (error) {
                this.actionError = error.response?.data?.message || 'Chưa tải được chi tiết thể loại.';
            } finally {
                this.working = false;
            }
        },
        async save() {
            if (this.working) return;
            this.working = true;
            this.formError = '';
            this.notice = '';
            const payload = { TenTheLoai: this.form.TenTheLoai };
            if (this.form.MoTa) payload.MoTa = this.form.MoTa;
            try {
                if (this.editingCode) {
                    await service.update(this.editingCode, payload);
                } else {
                    await service.create({ ...payload, MaTheLoai: this.form.MaTheLoai });
                }
                this.notice = this.editingCode ? 'Đã cập nhật thể loại.' : 'Đã thêm thể loại.';
                this.closePanel();
                await this.loadItems();
            } catch (error) {
                this.formError = error.response?.data?.message || 'Chưa lưu được thể loại.';
            } finally {
                this.working = false;
            }
        },
        async remove(item) {
            if (this.working) return;
            this.working = true;
            this.notice = '';
            try {
                const answer = await Swal.fire({
                    title: 'Xóa thể loại?', text: item.TenTheLoai, icon: 'warning',
                    showCancelButton: true, cancelButtonText: 'Hủy',
                    focusCancel: true,
                    confirmButtonText: 'Xóa', confirmButtonColor: '#a13b33',
                });
                if (!answer.isConfirmed) return;
                await service.delete(item.MaTheLoai);
                this.closePanel();
                this.notice = 'Đã xóa thể loại.';
                await this.loadItems();
            } catch (error) {
                await Swal.fire({
                    title: 'Chưa xóa được', text: error.response?.data?.message || 'Vui lòng thử lại.', icon: 'error',
                });
            } finally {
                this.working = false;
            }
        },
    },
};
</script>
