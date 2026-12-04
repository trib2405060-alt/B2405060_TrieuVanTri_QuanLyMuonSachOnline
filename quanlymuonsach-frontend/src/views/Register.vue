<template>
    <section class="container site-container auth-page">
        <div class="auth-layout auth-layout-register">
            <aside class="auth-side">
                <i class="fa fa-book" aria-hidden="true"></i>
                <p class="auth-side-title">Thư viện trực tuyến</p>
                <p>Tạo tài khoản độc giả để lưu thông tin mượn sách của bạn.</p>
            </aside>

            <div class="auth-card">
                <h1>Đăng ký độc giả</h1>
                <div v-if="errorMessage" class="alert alert-danger" role="alert">{{ errorMessage }}</div>
                <form @submit.prevent="submit">
                    <fieldset :disabled="submitting">
                        <div class="row g-3">
                            <div class="col-sm-6">
                                <label for="register-family-name" class="form-label">Họ lót</label>
                                <input id="register-family-name" v-model.trim="form.HoLot" class="form-control"
                                       type="text" autocomplete="family-name" maxlength="60" required>
                            </div>
                            <div class="col-sm-6">
                                <label for="register-name" class="form-label">Tên</label>
                                <input id="register-name" v-model.trim="form.Ten" class="form-control"
                                       type="text" autocomplete="given-name" maxlength="30" required>
                            </div>
                            <div class="col-sm-6">
                                <label for="register-birthday" class="form-label">Ngày sinh</label>
                                <input id="register-birthday" v-model="form.NgaySinh" class="form-control"
                                       type="date" autocomplete="bday" required>
                            </div>
                            <div class="col-sm-6">
                                <label for="register-sex" class="form-label">Giới tính</label>
                                <select id="register-sex" v-model="form.Phai" class="form-select" required>
                                    <option value="" disabled>Chọn giới tính</option>
                                    <option>Nam</option>
                                    <option>Nữ</option>
                                    <option>Khác</option>
                                </select>
                            </div>
                            <div class="col-sm-6">
                                <label for="register-phone" class="form-label">Số điện thoại</label>
                                <input id="register-phone" v-model.trim="form.DienThoai" class="form-control"
                                       type="tel" maxlength="15" autocomplete="tel" required>
                            </div>
                            <div class="col-sm-6">
                                <label for="register-username" class="form-label">Tên đăng nhập</label>
                                <input id="register-username" v-model.trim="form.TenDangNhap" class="form-control"
                                       type="text" maxlength="50" autocomplete="username" required>
                            </div>
                            <div class="col-12">
                                <label for="register-address" class="form-label">Địa chỉ</label>
                                <input id="register-address" v-model.trim="form.DiaCHi" class="form-control"
                                       type="text" maxlength="255" autocomplete="street-address" required>
                            </div>
                            <div class="col-sm-6">
                                <label for="register-password" class="form-label">Mật khẩu</label>
                                <input id="register-password" v-model="form.Password" class="form-control"
                                       :type="showPassword ? 'text' : 'password'" autocomplete="new-password"
                                       aria-describedby="password-rule" required>
                            </div>
                            <div class="col-sm-6">
                                <label for="register-confirm" class="form-label">Nhập lại mật khẩu</label>
                                <input id="register-confirm" v-model="form.ConfirmPassword" class="form-control"
                                       :type="showPassword ? 'text' : 'password'" autocomplete="new-password" required>
                            </div>
                        </div>
                        <div id="password-rule" class="form-text mt-2">Tối thiểu 8 ký tự, tối đa 72 byte UTF-8.</div>
                        <div class="form-check mt-2 mb-3">
                            <input id="register-show-password" v-model="showPassword" class="form-check-input" type="checkbox">
                            <label class="form-check-label" for="register-show-password">Hiện mật khẩu</label>
                        </div>
                        <button type="submit" class="btn btn-library w-100">
                            {{ submitting ? 'Đang đăng ký…' : 'Đăng ký' }}
                        </button>
                    </fieldset>
                </form>
                <p class="auth-switch">Đã có tài khoản? <RouterLink :to="{ name: 'login' }">Đăng nhập</RouterLink></p>
            </div>
        </div>
    </section>
</template>

<script>
import Swal from 'sweetalert2';
import authService from '../services/auth.service.js';

export default {
    data() {
        return {
            form: {
                TenDangNhap: '', Password: '', ConfirmPassword: '', HoLot: '', Ten: '',
                NgaySinh: '', Phai: '', DiaCHi: '', DienThoai: '',
            },
            showPassword: false,
            submitting: false,
            errorMessage: '',
        };
    },
    methods: {
        async submit() {
            if (this.submitting) return;
            this.errorMessage = '';
            if (Object.values(this.form).some(value => !value.trim())) {
                this.errorMessage = 'Vui lòng điền đầy đủ thông tin.';
                return;
            }
            if (this.form.Password !== this.form.ConfirmPassword) {
                this.errorMessage = 'Mật khẩu nhập lại không khớp.';
                return;
            }
            const password = this.form.Password;
            if ([...password].length < 8 || new TextEncoder().encode(password).length > 72) {
                this.errorMessage = 'Mật khẩu cần ít nhất 8 ký tự và tối đa 72 byte UTF-8.';
                return;
            }
            this.submitting = true;
            try {
                await authService.register(this.form);
                await this.$router.replace({ name: 'login' });
                Swal.fire({
                    icon: 'success', title: 'Đăng ký thành công', text: 'Bạn có thể đăng nhập ngay.',
                    toast: true, position: 'top-end', timer: 3000, showConfirmButton: false,
                });
            } catch (error) {
                this.errorMessage = error.response?.data?.message || 'Chưa đăng ký được. Vui lòng thử lại.';
            } finally {
                this.submitting = false;
            }
        },
    },
};
</script>
