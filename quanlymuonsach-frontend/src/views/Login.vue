<template>
    <section class="container site-container auth-page">
        <div class="auth-layout auth-layout-login">
            <aside class="auth-side">
                <i class="fa fa-book" aria-hidden="true"></i>
                <p class="auth-side-title">Thư viện trực tuyến</p>
                <p>Đăng nhập bằng tài khoản thư viện của bạn.</p>
            </aside>

            <div class="auth-card">
                <h1>Đăng nhập</h1>
                <div v-if="errorMessage" class="alert alert-danger" role="alert">{{ errorMessage }}</div>
                <form @submit.prevent="submit">
                    <fieldset class="d-grid gap-3" :disabled="submitting">
                        <div>
                            <label for="login-username" class="form-label">Tên đăng nhập</label>
                            <input id="login-username" v-model.trim="form.TenDangNhap" class="form-control"
                                   type="text" autocomplete="username" maxlength="50" required>
                        </div>
                        <div>
                            <label for="login-password" class="form-label">Mật khẩu</label>
                            <div class="input-group">
                                <input id="login-password" v-model="form.Password" class="form-control"
                                       :type="showPassword ? 'text' : 'password'"
                                       autocomplete="current-password" required>
                                <button class="btn btn-outline-secondary" type="button"
                                        :aria-pressed="showPassword" @click="showPassword = !showPassword">
                                    {{ showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu' }}
                                </button>
                            </div>
                        </div>
                        <button type="submit" class="btn btn-library mt-1">
                            {{ submitting ? 'Đang đăng nhập…' : 'Đăng nhập' }}
                        </button>
                    </fieldset>
                </form>
                <p class="auth-switch">Chưa có tài khoản? <RouterLink :to="{ name: 'register' }">Đăng ký độc giả</RouterLink></p>
            </div>
        </div>
    </section>
</template>

<script>
import authService from '../services/auth.service.js';

export default {
    data() {
        return {
            form: { TenDangNhap: '', Password: '' },
            showPassword: false,
            submitting: false,
            errorMessage: '',
        };
    },
    methods: {
        async submit() {
            if (this.submitting) return;
            this.errorMessage = '';
            if (!this.form.TenDangNhap.trim() || !this.form.Password.trim()) {
                this.errorMessage = 'Vui lòng nhập tên đăng nhập và mật khẩu.';
                return;
            }
            this.submitting = true;
            try {
                await authService.login(this.form);
                await this.$router.replace({ name: 'home' });
            } catch (error) {
                this.errorMessage = error.response?.data?.message || 'Chưa đăng nhập được. Vui lòng thử lại.';
            } finally {
                this.submitting = false;
            }
        },
    },
};
</script>
