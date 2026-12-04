<template>
    <div class="d-flex flex-column min-vh-100">
        <AppHeader />
        <main class="flex-grow-1">
            <div v-if="session.notice" class="container site-container pt-3">
                <div class="alert alert-warning d-flex justify-content-between align-items-start gap-3 mb-0" role="alert">
                    <span>{{ session.notice }}</span>
                    <button class="btn-close" type="button" aria-label="Đóng thông báo"
                            @click="session.notice = ''"></button>
                </div>
            </div>
            <RouterView />
        </main>
        <AppFooter />
    </div>
</template>

<script>
import AppHeader from './components/AppHeader.vue';
import AppFooter from './components/AppFooter.vue';
import api from './services/api.service.js';
import { authSession } from './services/auth.service.js';

export default {
    components: { AppHeader, AppFooter },
    data() {
        return { session: authSession };
    },
    async mounted() {
        if (import.meta.env.DEV) {
            try {
                await api.get('/health');
            } catch (error) {
                console.warn('Không kết nối được Backend:', error.message);
            }
        }
    },
};
</script>
