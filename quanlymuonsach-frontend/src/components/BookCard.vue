<template>
    <article class="book-card card h-100">
        <div class="book-cover">
            <img v-if="showCover" :src="book.HinhAnh" alt="" loading="lazy"
                 referrerpolicy="no-referrer" @error="coverFailed = true">
            <span v-else class="book-cover-placeholder">
                <i class="fa fa-book" aria-hidden="true"></i>
                <small>Không có ảnh bìa</small>
            </span>
        </div>
        <div class="card-body d-flex flex-column">
            <h2 class="h5 mb-2">
                <RouterLink class="book-card-link stretched-link"
                            :to="{ name: 'book-detail', params: { maSach: book.MaSach }, query: searchQuery }">
                    {{ book.TenSach }}
                </RouterLink>
            </h2>
            <p class="book-author mb-2">{{ book['NguonGoc/TacGia'] }}</p>
            <p class="book-price fw-bold mb-3">{{ formatMoney(book.DonGia) }}</p>
            <div class="d-flex flex-wrap align-items-center gap-2 mt-auto">
                <span v-if="book.SoQuyenCon > 0" class="badge text-bg-success">Còn {{ book.SoQuyenCon }} quyển</span>
                <span v-else class="badge text-bg-secondary">Hết sách</span>
            </div>
        </div>
    </article>
</template>

<script>
import { formatMoney } from '../utils/loan-display.js';

export default {
    props: {
        book: { type: Object, required: true },
        searchQuery: { type: Object, default: () => ({}) },
    },
    data() {
        return { coverFailed: false };
    },
    computed: {
        showCover() {
            return !this.coverFailed && /^https?:\/\//i.test(this.book.HinhAnh);
        },
    },
    methods: {
        formatMoney,
    },
    watch: {
        'book.HinhAnh'() {
            this.coverFailed = false;
        },
    },
};
</script>

<style scoped>
.book-price {
    color: var(--forest);
}
</style>
