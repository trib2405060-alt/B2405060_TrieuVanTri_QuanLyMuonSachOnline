<template>
    <nav class="catalog-nav d-flex flex-wrap gap-2" aria-label="Quản lý danh mục">
        <RouterLink class="site-link" active-class="is-current" :to="{ name: 'catalog-books' }">Sách</RouterLink>
        <RouterLink class="site-link" active-class="is-current" :to="{ name: 'catalog-publishers' }">Nhà xuất bản</RouterLink>
        <RouterLink class="site-link" active-class="is-current" :to="{ name: 'catalog-categories' }">Thể loại</RouterLink>
    </nav>
</template>
