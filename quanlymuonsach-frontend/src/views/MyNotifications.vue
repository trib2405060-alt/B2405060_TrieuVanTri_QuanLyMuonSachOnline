<template>
    <section class="container site-container book-page" aria-labelledby="notifications-title">
        <div class="d-flex flex-wrap align-items-start justify-content-between gap-3 mb-4">
            <div>
                <h1 id="notifications-title" class="book-heading mb-0">Thông báo</h1>
                <p v-if="unreadCount !== null" class="text-body-secondary mt-2 mb-0">
                    {{ unreadCount }} thông báo chưa đọc
                </p>
            </div>
            <button class="btn btn-outline-secondary" type="button" :disabled="busy || unreadCount === 0"
                    @click="markAll">
                {{ markingAll ? 'Đang cập nhật…' : 'Đánh dấu tất cả đã đọc' }}
            </button>
        </div>

        <p v-if="notice" class="alert alert-success" role="status">{{ notice }}</p>
        <p v-if="actionError" class="alert alert-danger" role="alert">{{ actionError }}</p>
        <p v-if="opening" class="book-state book-surface mb-4" role="status">Đang mở thông báo…</p>
        <section v-else-if="detail" ref="detailPanel" tabindex="-1" class="book-surface p-3 p-md-4 mb-4"
                 aria-labelledby="notice-detail-title">
            <div class="d-flex justify-content-between align-items-start gap-3 mb-2">
                <h2 id="notice-detail-title" class="h5 text-break mb-0">{{ detail.TieuDe }}</h2>
                <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="busy" @click="detail = null">Đóng</button>
            </div>
            <div class="d-flex flex-wrap align-items-center gap-2 text-body-secondary small mb-3">
                <span class="badge text-bg-light border">{{ typeLabels[detail.LoaiThongBao] }}</span>
                <time :datetime="detail.ThoiGianTao">{{ formatDateTime(detail.ThoiGianTao) }}</time>
                <span v-if="detail.ThoiGianDoc">· Đã đọc {{ formatDateTime(detail.ThoiGianDoc) }}</span>
            </div>
            <p class="book-description text-break mb-0">{{ detail.NoiDung }}</p>
            <p v-if="detail.MaYeuCau" class="small text-body-secondary mt-3 mb-0">Yêu cầu mượn {{ detail.MaYeuCau }}</p>
        </section>

        <section class="catalog-card" aria-label="Danh sách thông báo">
            <div class="catalog-toolbar d-flex flex-wrap align-items-center gap-2">
                <label for="notification-filter" class="form-label mb-0">Trạng thái</label>
                <select id="notification-filter" v-model="filter" class="form-select w-auto" :disabled="busy" @change="changeFilter">
                    <option value="">Tất cả</option>
                    <option value="false">Chưa đọc</option>
                    <option value="true">Đã đọc</option>
                </select>
            </div>
            <p v-if="loading" class="catalog-state" role="status">Đang tải thông báo…</p>
            <div v-else-if="listError" class="catalog-state text-danger" role="alert">
                {{ listError }}
                <button class="btn btn-sm btn-outline-danger ms-2" type="button" :disabled="busy" @click="loadNotifications">Thử lại</button>
            </div>
            <p v-else-if="!notifications.length" class="catalog-state" role="status">
                {{ filter ? 'Không có thông báo phù hợp.' : 'Bạn chưa có thông báo nào.' }}
            </p>
            <ul v-else class="list-group list-group-flush mb-0">
                <li v-for="item in notifications" :key="item.MaThongBao" class="list-group-item p-3 p-md-4"
                    :class="{ 'bg-success-subtle': !item.DaDoc }">
                    <div class="d-flex flex-wrap align-items-start justify-content-between gap-3">
                        <div class="text-break">
                            <h2 class="h6 mb-2">{{ item.TieuDe }}</h2>
                            <p class="mb-2">{{ item.NoiDung }}</p>
                            <div class="d-flex flex-wrap align-items-center gap-2 small text-body-secondary">
                                <span class="badge text-bg-light border">{{ typeLabels[item.LoaiThongBao] }}</span>
                                <span class="badge" :class="item.DaDoc ? 'text-bg-light border' : 'text-bg-success'">
                                    {{ item.DaDoc ? 'Đã đọc' : 'Chưa đọc' }}
                                </span>
                                <time :datetime="item.ThoiGianTao">{{ formatDateTime(item.ThoiGianTao) }}</time>
                            </div>
                        </div>
                        <button class="btn btn-sm btn-outline-secondary text-nowrap" type="button" :disabled="busy"
                                @click="openNotification(item)">Xem chi tiết</button>
                    </div>
                </li>
            </ul>
        </section>
    </section>
</template>

<script>
import { authSession } from '../services/auth.service.js';
import notificationService, { refreshUnreadCount, unreadCountFor } from '../services/thongbao.service.js';
import { formatDateTime } from '../utils/loan-display.js';

export default {
    data() {
        return {
            session: authSession,
            notifications: [], detail: null, filter: '',
            loading: false, opening: false, markingAll: false,
            listError: '', actionError: '', notice: '',
            typeLabels: { YEU_CAU_MUON: 'Yêu cầu mượn', HAN_TRA: 'Hạn trả', PHAT: 'Phiếu phạt' },
        };
    },
    computed: {
        busy() {
            return this.loading || this.opening || this.markingAll;
        },
        unreadCount() {
            return unreadCountFor(this.session.user);
        },
    },
    watch: {
        'session.user': {
            immediate: true,
            flush: 'sync',
            handler(user) {
                this.notifications = [];
                this.detail = null;
                this.filter = '';
                this.loading = false;
                this.opening = false;
                this.markingAll = false;
                this.listError = '';
                this.actionError = '';
                this.notice = '';
                if (user?.VaiTro === 'DOC_GIA') this.loadNotifications();
            },
        },
    },
    methods: {
        formatDateTime,
        changeFilter() {
            if (this.busy) return;
            this.detail = null;
            this.notice = '';
            this.actionError = '';
            this.loadNotifications();
        },
        async loadNotifications() {
            const user = this.session.user;
            if (this.loading || user?.VaiTro !== 'DOC_GIA') return;
            this.loading = true;
            this.listError = '';
            try {
                const result = await notificationService.getAll(this.filter);
                if (this.session.user === user) this.notifications = result;
            } catch (error) {
                if (this.session.user === user) {
                    this.listError = error.response?.data?.message || 'Chưa tải được danh sách thông báo.';
                }
            } finally {
                if (this.session.user === user) this.loading = false;
            }
        },
        async openNotification(item) {
            const user = this.session.user;
            if (this.busy || user?.VaiTro !== 'DOC_GIA') return;
            this.opening = true;
            this.detail = null;
            this.notice = '';
            this.actionError = '';
            try {
                const result = item.DaDoc
                    ? await notificationService.get(item.MaThongBao)
                    : await notificationService.markRead(item.MaThongBao);
                if (this.session.user !== user) return;
                this.detail = result;
                if (!item.DaDoc) await this.refreshInbox();
            } catch (error) {
                if (this.session.user === user) {
                    this.actionError = error.response?.data?.message || 'Chưa mở được thông báo. Vui lòng thử lại.';
                }
            } finally {
                if (this.session.user === user) this.opening = false;
            }
            await this.$nextTick();
            if (this.session.user === user) this.$refs.detailPanel?.focus();
        },
        async markAll() {
            const user = this.session.user;
            if (this.busy || this.unreadCount === 0 || user?.VaiTro !== 'DOC_GIA') return;
            this.markingAll = true;
            this.notice = '';
            this.actionError = '';
            try {
                const { SoDaDanhDau } = await notificationService.markAllRead();
                if (this.session.user !== user) return;
                this.notice = SoDaDanhDau ? 'Đã đánh dấu tất cả thông báo là đã đọc.' : 'Bạn đã đọc tất cả thông báo.';
                await this.refreshInbox();
            } catch (error) {
                if (this.session.user === user) {
                    this.actionError = error.response?.data?.message || 'Chưa cập nhật được thông báo.';
                }
            } finally {
                if (this.session.user === user) this.markingAll = false;
            }
        },
        refreshInbox() {
            return Promise.all([this.loadNotifications(), refreshUnreadCount()]);
        },
    },
};
</script>
