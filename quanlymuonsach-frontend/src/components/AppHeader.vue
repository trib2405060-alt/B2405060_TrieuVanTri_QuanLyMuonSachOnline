<template>
    <header class="site-header">
        <nav class="container site-container header-layout py-3"
             aria-label="Điều hướng chính">
            <RouterLink class="site-brand" :to="{ name: 'home' }">
                <span class="brand-icon"><i class="fa fa-book" aria-hidden="true"></i></span>
                <span>Thư viện</span>
            </RouterLink>
            <div class="header-links">
                <RouterLink class="site-link" :class="{ 'is-current': $route.name === 'home' && !$route.hash }"
                            :aria-current-value="$route.hash ? null : 'page'" :to="{ name: 'home' }">Trang chủ</RouterLink>
                <RouterLink class="site-link" :class="{ 'is-current': $route.hash === '#gioi-thieu' }"
                            :aria-current-value="$route.hash === '#gioi-thieu' ? 'location' : null"
                            :to="{ name: 'home', hash: '#gioi-thieu' }">Giới thiệu</RouterLink>
                <RouterLink class="site-link" active-class="is-current"
                            :class="{ 'is-current': $route.name === 'book-detail' }"
                            :to="{ name: 'book-search' }">Tra cứu sách</RouterLink>
                <template v-if="session.user?.VaiTro === 'DOC_GIA'">
                    <RouterLink class="site-link" active-class="is-current"
                                :to="{ name: 'my-borrow-requests' }">Yêu cầu mượn sách</RouterLink>
                    <RouterLink class="site-link" active-class="is-current"
                                :to="{ name: 'my-borrow-history' }">Lịch sử mượn sách</RouterLink>
                    <RouterLink class="site-link" active-class="is-current"
                                :to="{ name: 'my-fines' }">Phiếu phạt của tôi</RouterLink>
                </template>
                <template v-if="session.user?.VaiTro === 'QUAN_LY'">
                    <RouterLink class="site-link" :class="{ 'is-current': $route.name?.startsWith('catalog-') }"
                                :to="{ name: 'catalog-books' }">Quản lý danh mục</RouterLink>
                    <RouterLink class="site-link" active-class="is-current"
                                :to="{ name: 'manage-borrow-requests' }">Xét duyệt yêu cầu mượn</RouterLink>
                    <RouterLink class="site-link" active-class="is-current"
                                :to="{ name: 'manage-loans' }">Quản lý mượn trả</RouterLink>
                    <RouterLink class="site-link" active-class="is-current"
                                :to="{ name: 'manage-fines' }">Quản lý phiếu phạt</RouterLink>
                    <RouterLink class="site-link" active-class="is-current"
                                :to="{ name: 'manage-readers' }">Quản lý độc giả</RouterLink>
                </template>
                <template v-if="session.user?.VaiTro === 'ADMIN'">
                    <RouterLink class="site-link" active-class="is-current"
                                :to="{ name: 'manage-accounts' }">Quản lý tài khoản</RouterLink>
                    <RouterLink class="site-link" active-class="is-current"
                                :to="{ name: 'manage-policies' }">Quản lý quy định</RouterLink>
                </template>
            </div>
            <span v-if="session.restoring" class="header-session" role="status">Đang kiểm tra phiên…</span>
            <div v-else-if="session.user" class="header-session">
                <RouterLink v-if="session.user.VaiTro === 'DOC_GIA'" class="site-link d-inline-flex align-items-center gap-1"
                            active-class="is-current" :to="{ name: 'my-notifications' }"
                            :aria-label="notificationLabel" title="Thông báo">
                    <i class="fa fa-bell" aria-hidden="true"></i>
                    <span v-if="unreadCount !== null" class="badge rounded-pill"
                          :class="unreadCount ? 'text-bg-danger' : 'text-bg-light border'">{{ unreadCount }}</span>
                </RouterLink>
                <span class="session-name">
                    <strong>{{ session.user.displayName }}</strong>
                    <small>{{ roleLabels[session.user.VaiTro] }}</small>
                </span>
                <button class="btn btn-outline-secondary" type="button"
                        :disabled="signingOut" @click="logout">
                    {{ signingOut ? 'Đang đăng xuất…' : 'Đăng xuất' }}
                </button>
            </div>
            <div v-else class="header-session">
                <RouterLink class="site-link" :class="{ 'is-current': $route.name === 'login' }"
                            :to="{ name: 'login' }">Đăng nhập</RouterLink>
                <RouterLink class="btn btn-library" :to="{ name: 'register' }">Đăng ký</RouterLink>
            </div>
        </nav>
    </header>
</template>

<script>
import authService, { authSession } from '../services/auth.service.js';
import { refreshUnreadCount, unreadCountFor } from '../services/thongbao.service.js';

export default {
    data() {
        return {
            session: authSession,
            signingOut: false,
            roleLabels: { DOC_GIA: 'Độc giả', QUAN_LY: 'Quản lý thư viện', ADMIN: 'Quản trị viên' },
        };
    },
    computed: {
        notificationContext() {
            return [this.session.user, this.$route.path];
        },
        unreadCount() {
            return unreadCountFor(this.session.user);
        },
        notificationLabel() {
            return this.unreadCount === null ? 'Thông báo' : 'Thông báo, ' + this.unreadCount + ' chưa đọc';
        },
    },
    watch: {
        notificationContext: {
            immediate: true,
            handler() {
                refreshUnreadCount();
            },
        },
    },
    methods: {
        async logout() {
            if (this.signingOut) return;
            this.signingOut = true;
            try {
                await authService.logout();
            } catch (error) {
                if (![401, 403].includes(error.response?.status)) {
                    this.session.notice = 'Đã kết thúc phiên trên trình duyệt. Máy chủ chưa xác nhận đăng xuất.';
                }
            } finally {
                this.signingOut = false;
                await this.$router.replace({ name: 'home' });
            }
        },
    },
};
</script>
