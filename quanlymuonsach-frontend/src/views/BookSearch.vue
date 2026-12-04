<template>
    <section class="container site-container book-page" aria-labelledby="book-search-title">
        <h1 id="book-search-title" class="book-heading mb-4">Tra cứu sách</h1>

        <div class="book-surface p-3 p-md-4 mb-4">
            <form class="row g-3 align-items-end" @submit.prevent="search">
                <div class="col-lg-5">
                    <label for="search-keyword" class="form-label">Từ khóa</label>
                    <input id="search-keyword" v-model.trim="filters.q" class="form-control"
                           type="search" placeholder="Tên sách hoặc tác giả" maxlength="255">
                </div>
                <div class="col-sm-6 col-lg">
                    <label for="search-category" class="form-label">Thể loại</label>
                    <select id="search-category" v-model="filters.MaTheLoai" class="form-select"
                            :disabled="loadingFilters || Boolean(filterError)">
                        <option value="">Tất cả thể loại</option>
                        <option v-for="item in categories" :key="item.MaTheLoai" :value="item.MaTheLoai">
                            {{ item.TenTheLoai }}
                        </option>
                    </select>
                </div>
                <div class="col-sm-6 col-lg">
                    <label for="search-publisher" class="form-label">Nhà xuất bản</label>
                    <select id="search-publisher" v-model="filters.MaNXB" class="form-select"
                            :disabled="loadingFilters || Boolean(filterError)">
                        <option value="">Tất cả nhà xuất bản</option>
                        <option v-for="item in publishers" :key="item.MaNXB" :value="item.MaNXB">
                            {{ item.TenNXB }}
                        </option>
                    </select>
                </div>
                <div class="col-auto">
                    <button class="btn btn-library" type="submit" :disabled="loading">
                        <i class="fa fa-search me-1" aria-hidden="true"></i> Tìm sách
                    </button>
                </div>
                <div v-if="hasActiveFilters || filters.q || filters.MaTheLoai || filters.MaNXB" class="col-12">
                    <button class="btn btn-sm btn-outline-secondary" type="button" @click="resetFilters">Xóa bộ lọc</button>
                </div>
            </form>
            <div v-if="filterError" class="alert alert-warning mt-3 mb-0" role="alert">
                {{ filterError }}
                <button type="button" class="btn btn-sm btn-outline-secondary ms-2" @click="loadFilters">Tải lại bộ lọc</button>
            </div>
        </div>

        <p v-if="loading" class="book-state book-surface" role="status">Đang tải danh mục sách…</p>
        <div v-else-if="errorMessage" class="alert alert-danger" role="alert">
            {{ errorMessage }}
            <button type="button" class="btn btn-sm btn-outline-danger ms-2" @click="loadBooks">Thử lại</button>
        </div>
        <p v-else-if="!books.length" class="book-state book-surface" role="status">
            {{ hasActiveFilters ? 'Không tìm thấy sách phù hợp.' : 'Chưa có sách nào.' }}
        </p>
        <ul v-else class="list-unstyled row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-xl-4 g-4 mb-0">
            <li v-for="book in books" :key="book.MaSach" class="col">
                <BookCard :book="book" :search-query="activeFilters" />
            </li>
        </ul>
    </section>
</template>

<script>
import BookCard from '../components/BookCard.vue';
import bookService from '../services/sach.service.js';
import categoryService from '../services/theloai.service.js';
import publisherService from '../services/nhaxuatban.service.js';

export default {
    components: { BookCard },
    data() {
        return {
            filters: { q: '', MaTheLoai: '', MaNXB: '' },
            activeFilters: {},
            books: [],
            categories: [],
            publishers: [],
            loading: true,
            loadingFilters: true,
            errorMessage: '',
            filterError: '',
            searchRequest: 0,
        };
    },
    computed: {
        hasActiveFilters() {
            return Object.keys(this.activeFilters).length > 0;
        },
    },
    watch: {
        '$route.query': {
            immediate: true,
            handler(query) {
                if (this.$route.name !== 'book-search') return;
                // Giữ bộ lọc khi mở chi tiết rồi quay lại kết quả.
                for (const field of Object.keys(this.filters)) {
                    this.filters[field] = typeof query[field] === 'string' ? query[field].trim() : '';
                }
                this.activeFilters = this.searchParams();
                this.loadBooks();
            },
        },
    },
    mounted() {
        this.loadFilters();
    },
    methods: {
        searchParams() {
            const params = {};
            if (this.filters.q) params.q = this.filters.q;
            if (this.filters.MaTheLoai) params.MaTheLoai = this.filters.MaTheLoai;
            if (this.filters.MaNXB) params.MaNXB = this.filters.MaNXB;
            return params;
        },
        search() {
            this.$router.push({ name: 'book-search', query: this.searchParams() });
        },
        resetFilters() {
            this.filters = { q: '', MaTheLoai: '', MaNXB: '' };
            this.search();
        },
        async loadFilters() {
            this.loadingFilters = true;
            this.filterError = '';
            try {
                const [categories, publishers] = await Promise.all([categoryService.getAll(), publisherService.getAll()]);
                this.categories = categories;
                this.publishers = publishers;
            } catch {
                this.filterError = 'Chưa tải được danh sách thể loại và nhà xuất bản.';
            } finally {
                this.loadingFilters = false;
            }
        },
        async loadBooks() {
            const request = ++this.searchRequest;
            this.loading = true;
            this.errorMessage = '';
            try {
                const books = await bookService.getAll(this.activeFilters);
                if (request === this.searchRequest) this.books = books;
            } catch (error) {
                if (request === this.searchRequest) {
                    this.errorMessage = error.response?.data?.message || 'Chưa tải được danh mục sách. Vui lòng thử lại.';
                }
            } finally {
                if (request === this.searchRequest) this.loading = false;
            }
        },
    },
};
</script>
