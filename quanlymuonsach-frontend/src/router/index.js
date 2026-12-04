import { createRouter, createWebHistory } from 'vue-router';
import Home from '../views/Home.vue';
import About from '../views/About.vue';
import Login from '../views/Login.vue';
import Register from '../views/Register.vue';
import BookSearch from '../views/BookSearch.vue';
import BookDetail from '../views/BookDetail.vue';
import MyBorrowRequests from '../views/MyBorrowRequests.vue';
import MyBorrowHistory from '../views/MyBorrowHistory.vue';
import MyFines from '../views/MyFines.vue';
import MyNotifications from '../views/MyNotifications.vue';
import AdminBooks from '../views/AdminBooks.vue';
import AdminPublishers from '../views/AdminPublishers.vue';
import AdminCategories from '../views/AdminCategories.vue';
import AdminBorrowRequests from '../views/AdminBorrowRequests.vue';
import AdminLoans from '../views/AdminLoans.vue';
import AdminFines from '../views/AdminFines.vue';
import AdminReaders from '../views/AdminReaders.vue';
import AdminAccounts from '../views/AdminAccounts.vue';
import AdminPolicies from '../views/AdminPolicies.vue';
import authService, { authSession } from '../services/auth.service.js';

const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes: [
        { path: '/', name: 'home', component: Home, meta: { title: 'Trang chủ' } },
        { path: '/gioi-thieu', name: 'about', component: About, meta: { title: 'Giới thiệu' } },
        { path: '/sach', name: 'book-search', component: BookSearch, meta: { title: 'Tra cứu sách' } },
        { path: '/sach/:maSach', name: 'book-detail', component: BookDetail, props: true, meta: { title: 'Chi tiết sách' } },
        { path: '/yeu-cau-muon-sach', name: 'my-borrow-requests', component: MyBorrowRequests, meta: { title: 'Yêu cầu mượn sách của tôi', roles: ['DOC_GIA'] } },
        { path: '/lich-su-muon-sach', name: 'my-borrow-history', component: MyBorrowHistory, meta: { title: 'Lịch sử mượn sách', roles: ['DOC_GIA'] } },
        { path: '/phieu-phat-cua-toi', name: 'my-fines', component: MyFines, meta: { title: 'Phiếu phạt của tôi', roles: ['DOC_GIA'] } },
        { path: '/thong-bao', name: 'my-notifications', component: MyNotifications, meta: { title: 'Thông báo', roles: ['DOC_GIA'] } },
        { path: '/login', name: 'login', component: Login, meta: { title: 'Đăng nhập', guestOnly: true } },
        { path: '/register', name: 'register', component: Register, meta: { title: 'Đăng ký độc giả', guestOnly: true } },
        { path: '/quan-ly/sach', name: 'catalog-books', component: AdminBooks, meta: { title: 'Quản lý sách', roles: ['QUAN_LY'] } },
        { path: '/quan-ly/nha-xuat-ban', name: 'catalog-publishers', component: AdminPublishers, meta: { title: 'Quản lý nhà xuất bản', roles: ['QUAN_LY'] } },
        { path: '/quan-ly/the-loai', name: 'catalog-categories', component: AdminCategories, meta: { title: 'Quản lý thể loại', roles: ['QUAN_LY'] } },
        { path: '/quan-ly/yeu-cau-muon-sach', name: 'manage-borrow-requests', component: AdminBorrowRequests, meta: { title: 'Xét duyệt yêu cầu mượn sách', roles: ['QUAN_LY'] } },
        { path: '/quan-ly/muon-tra', name: 'manage-loans', component: AdminLoans, meta: { title: 'Quản lý mượn trả', roles: ['QUAN_LY'] } },
        { path: '/quan-ly/phieu-phat', name: 'manage-fines', component: AdminFines, meta: { title: 'Quản lý phiếu phạt', roles: ['QUAN_LY'] } },
        { path: '/quan-ly/doc-gia', name: 'manage-readers', component: AdminReaders, meta: { title: 'Quản lý độc giả', roles: ['QUAN_LY'] } },
        { path: '/quan-tri/tai-khoan', name: 'manage-accounts', component: AdminAccounts, meta: { title: 'Quản lý tài khoản', roles: ['ADMIN'] } },
        { path: '/quan-tri/quy-dinh-muon-sach', name: 'manage-policies', component: AdminPolicies, meta: { title: 'Quản lý quy định mượn sách', roles: ['ADMIN'] } },
        { path: '/:pathMatch(.*)*', redirect: '/' },
    ],
    scrollBehavior(to, from, savedPosition) {
        if (savedPosition) return savedPosition;
        return { top: 0 };
    },
});

let initialSession;
router.beforeEach(async (to) => {
    if (!initialSession) initialSession = authService.restoreSession();
    await initialSession;

    const user = authSession.user;
    if (to.meta.guestOnly && user) return { name: 'home' };
    if ((to.meta.requiresAuth || to.meta.roles) && !user) return { name: 'login' };
    if (to.meta.roles && !to.meta.roles.includes(user.VaiTro)) {
        authSession.notice = 'Bạn không có quyền truy cập trang này.';
        return { name: 'home' };
    }
});

router.afterEach((to, from, failure) => {
    if (failure) return;
    const siteTitle = 'Thư viện trực tuyến';
    document.title = to.meta.title ? `${to.meta.title} | ${siteTitle}` : siteTitle;
});

export default router;
