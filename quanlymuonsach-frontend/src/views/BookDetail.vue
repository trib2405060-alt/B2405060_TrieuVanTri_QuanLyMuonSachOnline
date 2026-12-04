<template>
    <section class="container site-container book-page" aria-label="Chi tiết sách">
        <RouterLink class="book-back d-inline-block mb-4" :to="{ name: 'book-search', query: $route.query }">
            <i class="fa fa-arrow-left me-2" aria-hidden="true"></i>Quay lại tra cứu
        </RouterLink>

        <p v-if="loading" class="book-state book-surface" role="status">Đang tải thông tin sách…</p>
        <p v-else-if="notFound" class="book-state book-surface" role="status">Không tìm thấy sách.</p>
        <div v-else-if="errorMessage" class="alert alert-danger" role="alert">
            {{ errorMessage }}
            <button type="button" class="btn btn-sm btn-outline-danger ms-2" @click="loadBook">Thử lại</button>
        </div>
        <article v-else-if="book" class="book-surface p-3 p-md-4">
            <div class="row g-4 g-lg-5">
                <div class="col-md-4">
                    <div class="book-cover book-cover-detail">
                        <img v-if="showCover" :src="book.HinhAnh" :alt="'Bìa sách ' + book.TenSach"
                             referrerpolicy="no-referrer" @error="coverFailed = true">
                        <span v-else class="book-cover-placeholder">
                            <i class="fa fa-book" aria-hidden="true"></i>
                            <small>Không có ảnh bìa</small>
                        </span>
                    </div>
                </div>
                <div class="col-md-8">
                    <h1 class="book-heading mb-2">{{ book.TenSach }}</h1>
                    <p class="book-author mb-4">{{ book['NguonGoc/TacGia'] }}</p>
                    <dl class="book-detail-fields row g-3 mb-4">
                        <div class="col-sm-6"><dt>Mã sách</dt><dd>{{ book.MaSach }}</dd></div>
                        <div class="col-sm-6"><dt>Thể loại</dt><dd>{{ categoryName || book.MaTheLoai }}</dd></div>
                        <div class="col-sm-6"><dt>Nhà xuất bản</dt><dd>{{ publisherName || book.MaNXB }}</dd></div>
                        <div class="col-sm-6"><dt>Năm xuất bản</dt><dd>{{ book.NamXuatBan }}</dd></div>
                        <div class="col-sm-6"><dt>Đơn giá</dt><dd>{{ price }}</dd></div>
                        <div class="col-sm-6">
                            <dt>Số quyển còn</dt>
                            <dd>
                                {{ book.SoQuyenCon }} quyển
                                <span v-if="book.SoQuyenCon === 0" class="badge text-bg-secondary ms-1">Hết sách</span>
                            </dd>
                        </div>
                    </dl>
                    <h2 class="h5 mb-2">Mô tả sách</h2>
                    <p class="book-description mb-0">{{ book.MoTa || 'Chưa có mô tả.' }}</p>
                    <div v-if="isReader" class="border-top pt-3 mt-4">
                        <button type="button" class="btn btn-library"
                                :disabled="book.SoQuyenCon <= 0 || sendingRequest" @click="requestBook">
                            {{ sendingRequest ? 'Đang đăng ký…' : 'Đăng ký mượn sách' }}
                        </button>
                        <div v-if="borrowMessage" class="alert alert-success mt-3 mb-0" role="status">
                            {{ borrowMessage }}
                            <RouterLink class="alert-link" :to="{ name: 'my-borrow-requests' }">Xem yêu cầu của tôi</RouterLink>
                        </div>
                        <p v-if="borrowError" class="alert alert-danger mt-3 mb-0" role="alert">{{ borrowError }}</p>
                    </div>
                    <div v-else-if="!session.user" class="border-top pt-3 mt-4">
                        <RouterLink class="btn btn-library" :to="{ name: 'login' }">Đăng nhập để đăng ký mượn</RouterLink>
                    </div>
                </div>
            </div>
        </article>
    </section>
</template>

<script>
import Swal from 'sweetalert2';
import bookService from '../services/sach.service.js';
import categoryService from '../services/theloai.service.js';
import publisherService from '../services/nhaxuatban.service.js';
import requestService from '../services/yeucaumuonsach.service.js';
import { authSession } from '../services/auth.service.js';

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export default {
    props: {
        maSach: { type: String, required: true },
    },
    data() {
        return {
            book: null,
            categoryName: '',
            publisherName: '',
            coverFailed: false,
            loading: true,
            notFound: false,
            errorMessage: '',
            detailRequest: 0,
            session: authSession,
            sendingRequest: false,
            borrowMessage: '',
            borrowError: '',
        };
    },
    computed: {
        isReader() {
            return this.session.user?.VaiTro === 'DOC_GIA';
        },
        showCover() {
            return !this.coverFailed && /^https?:\/\//i.test(this.book?.HinhAnh);
        },
        price() {
            return this.book ? currency.format(this.book.DonGia) : '';
        },
    },
    watch: {
        maSach: { immediate: true, handler: 'loadBook' },
    },
    methods: {
        async loadBook() {
            const request = ++this.detailRequest;
            this.loading = true;
            this.notFound = false;
            this.errorMessage = '';
            this.coverFailed = false;
            this.borrowMessage = '';
            this.borrowError = '';
            try {
                const book = await bookService.get(this.maSach);
                // Vẫn hiển thị sách và mã danh mục nếu một API tên danh mục bị lỗi.
                const [category, publisher] = await Promise.all([
                    categoryService.get(book.MaTheLoai).catch(() => null),
                    publisherService.get(book.MaNXB).catch(() => null),
                ]);
                if (request !== this.detailRequest) return;
                this.book = book;
                this.categoryName = category?.TenTheLoai || '';
                this.publisherName = publisher?.TenNXB || '';
            } catch (error) {
                if (request !== this.detailRequest) return;
                if (error.response?.status === 404) {
                    this.notFound = true;
                } else {
                    this.errorMessage = error.response?.data?.message || 'Chưa tải được thông tin sách. Vui lòng thử lại.';
                }
            } finally {
                if (request === this.detailRequest) this.loading = false;
            }
        },
        async requestBook() {
            if (!this.isReader || this.loading || this.sendingRequest || !this.book || this.book.SoQuyenCon <= 0) return;
            const book = this.book;
            const route = this.$route;
            const reader = this.session.user;
            this.sendingRequest = true;
            this.borrowMessage = '';
            this.borrowError = '';
            try {
                const answer = await Swal.fire({
                    title: 'Đăng ký mượn 1 quyển?',
                    text: book.TenSach,
                    icon: 'question',
                    showCancelButton: true,
                    confirmButtonText: 'Gửi yêu cầu',
                    cancelButtonText: 'Quay lại',
                    confirmButtonColor: '#1b4435',
                });
                if (!answer.isConfirmed || this.$route !== route || this.session.user !== reader) return;
                await requestService.create(book.MaSach);
                if (this.$route === route) this.borrowMessage = 'Đã gửi yêu cầu mượn sách.';
            } catch (error) {
                if (this.$route === route) {
                    this.borrowError = error.response?.data?.message || 'Chưa gửi được yêu cầu. Vui lòng thử lại.';
                }
            } finally {
                this.sendingRequest = false;
            }
        },
    },
};
</script>
