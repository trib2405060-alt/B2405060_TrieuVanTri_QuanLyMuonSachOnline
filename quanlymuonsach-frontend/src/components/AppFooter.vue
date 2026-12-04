<template>
    <footer class="site-footer py-4">
        <div class="container site-container d-flex flex-wrap align-items-center justify-content-between gap-2">
            <span class="d-flex align-items-center gap-2">
                <i class="fa fa-book" aria-hidden="true"></i>
                Thư viện trực tuyến
            </span>
            <RouterLink class="footer-link" :to="{ name: 'home' }">Trang chủ</RouterLink>
        </div>
    </footer>
</template>
