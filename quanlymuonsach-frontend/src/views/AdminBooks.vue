<template>
    <div class="container site-container catalog-page">
        <CatalogNav />
        <div class="catalog-heading d-flex flex-wrap align-items-start justify-content-between gap-3">
            <h1>Quản lý sách</h1>
            <button class="btn btn-library" type="button" :disabled="working" @click="openCreate">
                <i class="fa fa-plus me-2" aria-hidden="true"></i>Thêm sách
            </button>
        </div>

        <div v-if="notice" class="alert alert-success" role="status">{{ notice }}</div>
        <div v-if="actionError" class="alert alert-danger" role="alert">{{ actionError }}</div>
        <div v-if="optionsError" class="alert alert-danger" role="alert">
            {{ optionsError }}
            <button class="btn btn-sm btn-outline-danger ms-2" type="button" @click="loadOptions">Tải lại</button>
        </div>

        <section v-if="detail" ref="panel" class="catalog-card catalog-panel p-4 mb-4" tabindex="-1" aria-label="Chi tiết sách">
            <div class="d-flex justify-content-between align-items-start gap-3 mb-3">
                <h2 class="h5 mb-0">{{ detail.TenSach }}</h2>
                <button class="btn btn-sm btn-outline-secondary" type="button" @click="closePanel">Đóng</button>
            </div>
            <dl class="row gy-2 mb-0">
                <dt class="col-sm-4">Mã sách</dt><dd class="col-sm-8 mb-0">{{ detail.MaSach }}</dd>
                <dt class="col-sm-4">Nguồn gốc / Tác giả</dt><dd class="col-sm-8 mb-0">{{ detail['NguonGoc/TacGia'] }}</dd>
                <dt class="col-sm-4">Nhà xuất bản</dt><dd class="col-sm-8 mb-0">{{ publisherName(detail.MaNXB) }}</dd>
                <dt class="col-sm-4">Thể loại</dt><dd class="col-sm-8 mb-0">{{ categoryName(detail.MaTheLoai) }}</dd>
                <dt class="col-sm-4">Năm xuất bản</dt><dd class="col-sm-8 mb-0">{{ detail.NamXuatBan }}</dd>
                <dt class="col-sm-4">Đơn giá</dt><dd class="col-sm-8 mb-0">{{ formatPrice(detail.DonGia) }}</dd>
                <dt class="col-sm-4">Tổng số quyển</dt><dd class="col-sm-8 mb-0">{{ detail.SoQuyen }}</dd>
                <dt class="col-sm-4">Còn lại</dt><dd class="col-sm-8 mb-0">{{ detail.SoQuyenCon }}</dd>
                <dt class="col-sm-4">Hư hỏng</dt><dd class="col-sm-8 mb-0">{{ detail.SoQuyenHuHong }}</dd>
                <dt class="col-sm-4">Ảnh bìa</dt>
                <dd class="col-sm-8 mb-0">
                    <a v-if="isCoverUrl(detail.HinhAnh)" :href="detail.HinhAnh" target="_blank" rel="noopener noreferrer">Mở ảnh bìa</a>
                    <span v-else>Chưa có ảnh bìa</span>
                </dd>
                <dt class="col-sm-4">Mô tả</dt><dd class="col-sm-8 mb-0 catalog-text">{{ detail.MoTa || 'Chưa có mô tả' }}</dd>
            </dl>
        </section>

        <section v-if="showForm" ref="panel" class="catalog-card catalog-panel p-4 mb-4" tabindex="-1" aria-label="Biểu mẫu sách">
            <h2 class="h5 mb-3">{{ editingCode ? 'Sửa sách' : 'Thêm sách' }}</h2>
            <div v-if="formError" class="alert alert-danger" role="alert">{{ formError }}</div>
            <div v-if="loadingOptions" class="alert alert-light" role="status">Đang tải nhà xuất bản và thể loại…</div>
            <div v-else-if="!optionsError && missingCatalog" class="alert alert-warning" role="status">
                Hãy thêm nhà xuất bản và thể loại trước khi lưu sách.
            </div>
            <form @submit.prevent="save">
                <fieldset :disabled="working">
                    <div class="row g-3">
                        <div class="col-sm-4">
                            <label for="book-code" class="form-label">Mã sách</label>
                            <input id="book-code" v-model.trim="form.MaSach" class="form-control"
                                   :readonly="Boolean(editingCode)" maxlength="10" required>
                        </div>
                        <div class="col-sm-8">
                            <label for="book-name" class="form-label">Tên sách</label>
                            <input id="book-name" v-model.trim="form.TenSach" class="form-control" maxlength="255" required>
                        </div>
                        <div class="col-md-8">
                            <label for="book-author" class="form-label">Nguồn gốc / Tác giả</label>
                            <input id="book-author" v-model.trim="form['NguonGoc/TacGia']" class="form-control" maxlength="255" required>
                        </div>
                        <div class="col-md-4">
                            <label for="book-year" class="form-label">Năm xuất bản</label>
                            <input id="book-year" v-model.number="form.NamXuatBan" class="form-control"
                                   type="number" min="1" :max="currentYear" step="1" required>
                        </div>
                        <div class="col-md-6">
                            <label for="book-publisher" class="form-label">Nhà xuất bản</label>
                            <select id="book-publisher" v-model="form.MaNXB" class="form-select" required>
                                <option disabled value="">Chọn nhà xuất bản</option>
                                <option v-for="item in publishers" :key="item.MaNXB" :value="item.MaNXB">{{ item.TenNXB }}</option>
                            </select>
                        </div>
                        <div class="col-md-6">
                            <label for="book-category" class="form-label">Thể loại</label>
                            <select id="book-category" v-model="form.MaTheLoai" class="form-select" required>
                                <option disabled value="">Chọn thể loại</option>
                                <option v-for="item in categories" :key="item.MaTheLoai" :value="item.MaTheLoai">{{ item.TenTheLoai }}</option>
                            </select>
                        </div>
                        <div class="col-md-6">
                            <label for="book-price" class="form-label">Đơn giá (đồng)</label>
                            <input id="book-price" v-model.number="form.DonGia" class="form-control"
                                   type="number" min="0" max="999999999999" step="1" required>
                        </div>
                        <div class="col-md-6">
                            <label for="book-total" class="form-label">Tổng số quyển</label>
                            <input id="book-total" v-model.number="form.SoQuyen" class="form-control"
                                   type="number" min="0" max="2147483647" step="1" required>
                            <p v-if="stock" class="form-text mb-0">Hiện còn {{ stock.SoQuyenCon }} quyển, hư hỏng {{ stock.SoQuyenHuHong }} quyển.</p>
                        </div>
                        <div class="col-12">
                            <label for="book-cover" class="form-label">URL ảnh bìa (tùy chọn)</label>
                            <input id="book-cover" v-model.trim="form.HinhAnh" class="form-control"
                                   type="url" maxlength="500" aria-describedby="book-cover-note">
                            <p id="book-cover-note" class="form-text mb-0">Dán liên kết trực tiếp đến ảnh bắt đầu bằng http:// hoặc https://.</p>
                        </div>
                        <div class="col-12">
                            <label for="book-description" class="form-label">Mô tả (tùy chọn)</label>
                            <textarea id="book-description" v-model.trim="form.MoTa" class="form-control" rows="3"></textarea>
                        </div>
                    </div>
                    <div class="d-flex gap-2 mt-3">
                        <button class="btn btn-library" type="submit" :disabled="loadingOptions || missingCatalog || Boolean(optionsError)">Lưu</button>
                        <button class="btn btn-outline-secondary" type="button" @click="closePanel">Hủy</button>
                    </div>
                </fieldset>
            </form>
        </section>

        <section class="catalog-card" aria-labelledby="catalog-list-title">
            <div class="catalog-toolbar">
                <h2 id="catalog-list-title" class="h5 mb-3">Danh mục sách</h2>
                <form class="row g-2 align-items-end" @submit.prevent="loadBooks">
                    <div class="col-lg">
                        <label for="book-search" class="form-label">Từ khóa</label>
                        <input id="book-search" v-model.trim="q" class="form-control" type="search"
                               placeholder="Tên sách hoặc tác giả" maxlength="255">
                    </div>
                    <div class="col-sm-6 col-lg">
                        <label for="filter-publisher" class="form-label">Nhà xuất bản</label>
                        <select id="filter-publisher" v-model="publisherFilter" class="form-select">
                            <option value="">Tất cả nhà xuất bản</option>
                            <option v-for="item in publishers" :key="item.MaNXB" :value="item.MaNXB">{{ item.TenNXB }}</option>
                        </select>
                    </div>
                    <div class="col-sm-6 col-lg">
                        <label for="filter-category" class="form-label">Thể loại</label>
                        <select id="filter-category" v-model="categoryFilter" class="form-select">
                            <option value="">Tất cả thể loại</option>
                            <option v-for="item in categories" :key="item.MaTheLoai" :value="item.MaTheLoai">{{ item.TenTheLoai }}</option>
                        </select>
                    </div>
                    <div class="col-auto d-flex gap-2">
                        <button class="btn btn-library" type="submit" :disabled="loading || working">Tìm kiếm</button>
                        <button v-if="q || publisherFilter || categoryFilter || appliedFilter" class="btn btn-outline-secondary"
                                type="button" :disabled="loading || working" @click="resetSearch">Xóa lọc</button>
                    </div>
                </form>
            </div>
            <p v-if="loading" class="catalog-state" role="status">Đang tải danh sách…</p>
            <p v-else-if="listError" class="catalog-state text-danger" role="alert">{{ listError }}</p>
            <p v-else-if="!books.length" class="catalog-state" role="status">
                {{ appliedFilter ? 'Không tìm thấy sách phù hợp.' : 'Chưa có sách nào.' }}
            </p>
            <div v-else class="table-responsive">
                <p class="table-scroll-hint d-sm-none">Cuộn ngang nếu chưa thấy hết các cột.</p>
                <table class="table catalog-table align-middle mb-0">
                    <thead>
                        <tr>
                            <th scope="col">Sách</th>
                            <th scope="col">Nhà xuất bản / Thể loại</th>
                            <th scope="col" class="text-end">Đơn giá</th>
                            <th scope="col" class="text-center text-nowrap">Tổng số</th>
                            <th scope="col" class="text-center text-nowrap">Còn lại</th>
                            <th scope="col" class="text-center text-nowrap">Hư hỏng</th>
                            <th scope="col">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="book in books" :key="book.MaSach">
                            <td class="catalog-text">
                                <div class="fw-semibold">{{ book.TenSach }}</div>
                                <small class="text-body-secondary">{{ book.MaSach }} · {{ book['NguonGoc/TacGia'] }}</small>
                            </td>
                            <td class="catalog-text">
                                <div>{{ publisherName(book.MaNXB) }}</div>
                                <small class="text-body-secondary">{{ categoryName(book.MaTheLoai) }}</small>
                            </td>
                            <td class="text-end text-nowrap">{{ formatPrice(book.DonGia) }}</td>
                            <td class="text-center">{{ book.SoQuyen }}</td>
                            <td class="text-center">{{ book.SoQuyenCon }}</td>
                            <td class="text-center">{{ book.SoQuyenHuHong }}</td>
                            <td><div class="d-flex gap-2 text-nowrap">
                                <button class="btn btn-sm btn-outline-secondary" type="button" :disabled="working" @click="openBook(book.MaSach, false)">Chi tiết</button>
                                <button class="btn btn-sm btn-outline-secondary" type="button" :disabled="working" @click="openBook(book.MaSach, true)">Sửa</button>
                                <button class="btn btn-sm btn-outline-danger" type="button" :disabled="working" @click="remove(book)">Xóa</button>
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
import bookService from '../services/sach.service.js';
import publisherService from '../services/nhaxuatban.service.js';
import categoryService from '../services/theloai.service.js';

const priceFormat = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const yearFormat = new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });

function emptyForm() {
    return {
        MaSach: '', TenSach: '', 'NguonGoc/TacGia': '', NamXuatBan: '',
        MaNXB: '', MaTheLoai: '', DonGia: '', SoQuyen: '', HinhAnh: '', MoTa: '',
    };
}

export default {
    components: { CatalogNav },
    data() {
        return {
            books: [], publishers: [], categories: [],
            q: '', publisherFilter: '', categoryFilter: '', appliedFilter: false,
            loading: false, loadingOptions: false, working: false,
            listError: '', optionsError: '', actionError: '', formError: '', notice: '',
            detail: null, showForm: false, editingCode: '', stock: null, form: emptyForm(),
            currentYear: Number(yearFormat.format(new Date())),
        };
    },
    computed: {
        missingCatalog() {
            return !this.publishers.length || !this.categories.length;
        },
    },
    mounted() {
        this.loadBooks();
        this.loadOptions();
    },
    methods: {
        async loadBooks() {
            if (this.loading) return;
            this.loading = true;
            this.listError = '';
            const params = {};
            if (this.q) params.q = this.q;
            if (this.publisherFilter) params.MaNXB = this.publisherFilter;
            if (this.categoryFilter) params.MaTheLoai = this.categoryFilter;
            try {
                const books = await bookService.getAll(params);
                this.books = books.sort((a, b) => a.MaSach.localeCompare(b.MaSach, 'vi'));
                this.appliedFilter = Object.keys(params).length > 0;
            } catch (error) {
                this.listError = error.response?.data?.message || 'Chưa tải được danh mục sách.';
            } finally {
                this.loading = false;
            }
        },
        async loadOptions() {
            this.loadingOptions = true;
            this.optionsError = '';
            try {
                const [publishers, categories] = await Promise.all([publisherService.getAll(), categoryService.getAll()]);
                this.publishers = publishers;
                this.categories = categories;
            } catch (error) {
                this.optionsError = error.response?.data?.message || 'Chưa tải được nhà xuất bản và thể loại.';
            } finally {
                this.loadingOptions = false;
            }
        },
        resetSearch() {
            this.q = '';
            this.publisherFilter = '';
            this.categoryFilter = '';
            this.loadBooks();
        },
        publisherName(code) {
            return this.publishers.find((item) => item.MaNXB === code)?.TenNXB || code;
        },
        categoryName(code) {
            return this.categories.find((item) => item.MaTheLoai === code)?.TenTheLoai || code;
        },
        formatPrice(price) {
            return priceFormat.format(price);
        },
        isCoverUrl(value) {
            return /^https?:\/\//i.test(value) && URL.canParse(value);
        },
        closePanel() {
            this.showForm = false;
            this.detail = null;
        },
        openCreate() {
            this.detail = null;
            this.showForm = true;
            this.editingCode = '';
            this.stock = null;
            this.form = emptyForm();
            this.formError = '';
            this.actionError = '';
            this.notice = '';
            this.$nextTick(() => this.$refs.panel?.focus());
        },
        async openBook(id, edit) {
            if (this.working) return;
            this.working = true;
            this.actionError = '';
            this.notice = '';
            try {
                const book = await bookService.get(id);
                this.closePanel();
                if (edit) {
                    this.editingCode = book.MaSach;
                    this.stock = book;
                    this.form = {
                        MaSach: book.MaSach, TenSach: book.TenSach, 'NguonGoc/TacGia': book['NguonGoc/TacGia'],
                        NamXuatBan: book.NamXuatBan, MaNXB: book.MaNXB, MaTheLoai: book.MaTheLoai,
                        DonGia: book.DonGia, SoQuyen: book.SoQuyen, HinhAnh: book.HinhAnh || '', MoTa: book.MoTa || '',
                    };
                    this.formError = '';
                    this.showForm = true;
                } else {
                    this.detail = book;
                }
                this.$nextTick(() => this.$refs.panel?.focus());
            } catch (error) {
                this.actionError = error.response?.data?.message || 'Chưa tải được chi tiết sách.';
            } finally {
                this.working = false;
            }
        },
        async save() {
            if (this.working || this.loadingOptions || this.missingCatalog || this.optionsError) return;
            this.formError = '';
            this.notice = '';
            if (this.form.HinhAnh && !this.isCoverUrl(this.form.HinhAnh)) {
                this.formError = 'URL ảnh bìa phải bắt đầu bằng http:// hoặc https://.';
                return;
            }
            this.working = true;
            // Backend tính lại số quyển còn và giữ nguyên số quyển hư hỏng.
            const payload = {
                TenSach: this.form.TenSach, 'NguonGoc/TacGia': this.form['NguonGoc/TacGia'],
                NamXuatBan: this.form.NamXuatBan, MaNXB: this.form.MaNXB, MaTheLoai: this.form.MaTheLoai,
                DonGia: this.form.DonGia, SoQuyen: this.form.SoQuyen,
            };
            if (this.form.HinhAnh) payload.HinhAnh = this.form.HinhAnh;
            if (this.form.MoTa) payload.MoTa = this.form.MoTa;
            try {
                if (this.editingCode) {
                    await bookService.update(this.editingCode, payload);
                } else {
                    await bookService.create({ ...payload, MaSach: this.form.MaSach });
                }
                this.notice = this.editingCode ? 'Đã cập nhật sách.' : 'Đã thêm sách.';
                this.closePanel();
                await this.loadBooks();
            } catch (error) {
                this.formError = error.response?.data?.message || 'Chưa lưu được sách.';
            } finally {
                this.working = false;
            }
        },
        async remove(book) {
            if (this.working) return;
            this.working = true;
            this.notice = '';
            try {
                const answer = await Swal.fire({
                    title: 'Xóa sách?', text: book.TenSach, icon: 'warning',
                    showCancelButton: true, cancelButtonText: 'Hủy',
                    focusCancel: true,
                    confirmButtonText: 'Xóa', confirmButtonColor: '#a13b33',
                });
                if (!answer.isConfirmed) return;
                await bookService.delete(book.MaSach);
                this.closePanel();
                this.notice = 'Đã xóa sách.';
                await this.loadBooks();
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
