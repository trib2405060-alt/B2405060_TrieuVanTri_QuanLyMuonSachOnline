<template>
    <div class="container site-container">
        <section class="hero row g-0" aria-labelledby="home-title">
            <div class="hero-content col-lg-6 d-flex flex-column justify-content-center align-items-start">
                <h1 id="home-title">Thư viện<br>trực tuyến</h1>
                <p>Tìm sách theo tên hoặc tác giả và xem số quyển còn tại thư viện.</p>
                <RouterLink class="btn hero-button" :to="{ name: 'book-search' }">
                    <i class="fa fa-search me-2" aria-hidden="true"></i>Tra cứu sách
                </RouterLink>
            </div>
            <div class="hero-photo col-lg-6">
                <img src="/library-reading-room.jpg" alt="Phòng đọc thư viện với kệ sách và dãy bàn gỗ">
            </div>
        </section>

        <section class="my-5" aria-labelledby="featured-books-title">
            <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                <h2 id="featured-books-title" class="book-heading mb-0">Sách nổi bật</h2>
                <RouterLink class="book-back" :to="{ name: 'book-search' }">Xem danh mục sách</RouterLink>
            </div>
            <p v-if="loadingBooks" class="book-state book-surface" role="status">Đang tải danh mục sách…</p>
            <p v-else-if="booksError" class="alert alert-danger mb-0" role="alert">Chưa tải được danh mục sách.</p>
            <p v-else-if="!featuredBooks.length" class="book-state book-surface">Chưa có sách nào.</p>
            <ul v-else class="list-unstyled row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-4 mb-0">
                <li v-for="book in featuredBooks" :key="book.MaSach" class="col">
                    <BookCard :book="book" />
                </li>
            </ul>
        </section>
    </div>
</template>

<script>
import BookCard from '../components/BookCard.vue';
import bookService from '../services/sach.service.js';

export default {
    components: { BookCard },
    data() {
        return { featuredBooks: [], loadingBooks: true, booksError: false };
    },
    async mounted() {
        try {
            const books = await bookService.getAll();
            this.featuredBooks = books.slice(0, 4);
        } catch {
            this.booksError = true;
        } finally {
            this.loadingBooks = false;
        }
    },
};
</script>
