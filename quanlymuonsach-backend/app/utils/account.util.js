const { randomBytes } = require("node:crypto");
const bcrypt = require("bcrypt");
const ApiError = require("../api-error");

const accountProjection = {
    _id: 0, MaTaiKhoan: 1, TenDangNhap: 1, VaiTro: 1, TrangThai: 1,
    NgayTao: 1, MaDocGia: 1, MSNV: 1,
};
const employeeProjection = { _id: 0, MSNV: 1, HoTenNV: 1, Chucvu: 1, Diachi: 1, SoDienThoai: 1 };

function extractCredentials(body) {
    const TenDangNhap = body.TenDangNhap.trim().toLowerCase();
    if (TenDangNhap.length > 50 || !/^[a-z0-9._-]+$/.test(TenDangNhap)) {
        throw new ApiError(400, "TenDangNhap phải có 1–50 ký tự trong a–z, 0–9, dấu chấm, gạch dưới hoặc gạch ngang.");
    }
    if (Buffer.byteLength(body.Password, "utf8") > 72) {
        throw new ApiError(400, "Password được tối đa 72 byte UTF-8.");
    }
    return { TenDangNhap, Password: body.Password };
}

function extractNewCredentials(body) {
    const credentials = extractCredentials(body);
    if ([...credentials.Password].length < 8) throw new ApiError(400, "Password phải có ít nhất 8 ký tự.");
    if (body.ConfirmPassword !== credentials.Password) throw new ApiError(400, "Mật khẩu nhập lại không khớp.");
    return credentials;
}

function businessCode(prefix) {
    return prefix + randomBytes(4).toString("hex").toUpperCase();
}

function hashPassword(password) {
    return bcrypt.hash(password, 12);
}

module.exports = {
    accountProjection, employeeProjection, extractCredentials, extractNewCredentials, businessCode, hashPassword,
};
