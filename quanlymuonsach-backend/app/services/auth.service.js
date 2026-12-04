const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { Long } = require("mongodb");
const config = require("../config");
const ApiError = require("../api-error");
const { readerFields, readerProjection, checkBody, extractReaderProfile } = require("../utils/reader-profile.util");
const {
    accountProjection, employeeProjection, extractCredentials, extractNewCredentials, businessCode, hashPassword,
} = require("../utils/account.util");

const loginFields = ["TenDangNhap", "Password"];
const registrationFields = [...loginFields, "ConfirmPassword", ...readerFields];

function extractRegistrationData(body) {
    checkBody(body, registrationFields);
    const credentials = extractNewCredentials(body);
    return { ...credentials, profile: extractReaderProfile(body) };
}

function invalidCredentials() {
    return new ApiError(401, "Tên đăng nhập hoặc mật khẩu không chính xác.");
}

function activeAccount(account) {
    if (account.TrangThai === "BI_KHOA") throw new ApiError(403, "Tài khoản đã bị khóa.");
    return account.TrangThai === "HOAT_DONG";
}

function validCode(value) {
    return typeof value === "string" && /\S/.test(value) && [...value].length <= 10;
}

class AuthService {
    constructor(client) {
        this.client = client;
        const db = client.db(config.db.name);
        this.accounts = db.collection("taikhoan");
        this.readers = db.collection("docgia");
        this.employees = db.collection("nhanvien");
    }

    async register(body) {
        const { TenDangNhap, Password, profile } = extractRegistrationData(body);
        const hash = await hashPassword(Password);
        const NgayTao = new Date();
        const session = this.client.startSession();
        try {
            for (let attempt = 0; attempt < 3; attempt++) {
                const MaDocGia = businessCode("DG");
                const account = {
                    MaTaiKhoan: businessCode("TK"), TenDangNhap, VaiTro: "DOC_GIA",
                    TrangThai: "HOAT_DONG", NgayTao, MaDocGia,
                };
                const reader = { MaDocGia, ...profile };
                try {
                    // Giữ nguyên mã qua các lần driver thử lại cùng transaction.
                    await session.withTransaction(async () => {
                        await this.readers.insertOne({ ...reader, Password: hash }, { session });
                        await this.accounts.insertOne({ ...account, _rev: Long.ZERO }, { session });
                    }, {
                        readPreference: "primary",
                        readConcern: { level: "snapshot" },
                        writeConcern: { w: "majority" },
                    });
                    return { ...account, profile: reader };
                } catch (error) {
                    if (error.code !== 11000) throw error;
                    if (error.keyPattern?.TenDangNhap) throw new ApiError(409, "Tên đăng nhập đã tồn tại.");
                    if (!error.keyPattern?.MaDocGia && !error.keyPattern?.MaTaiKhoan) throw error;
                }
            }
            throw new ApiError(500, "Không thể cấp mã tài khoản. Vui lòng thử lại.");
        } finally {
            await session.endSession();
        }
    }

    async findProfile(account, includePassword = false) {
        if (!account) return null;

        if (account.VaiTro === "DOC_GIA" && validCode(account.MaDocGia) && !Object.hasOwn(account, "MSNV")) {
            const projection = includePassword ? { ...readerProjection, Password: 1 } : readerProjection;
            return this.readers.findOne({ MaDocGia: account.MaDocGia }, { projection });
        }
        if (["QUAN_LY", "ADMIN"].includes(account.VaiTro) && validCode(account.MSNV) && !Object.hasOwn(account, "MaDocGia")) {
            const projection = includePassword ? { ...employeeProjection, Password: 1 } : employeeProjection;
            return this.employees.findOne({ MSNV: account.MSNV }, { projection });
        }
        return null;
    }

    async login(body) {
        checkBody(body, loginFields);
        const { TenDangNhap, Password } = extractCredentials(body);
        const account = await this.accounts.findOne({ TenDangNhap }, { projection: accountProjection });
        const found = await this.findProfile(account, true);
        if (!found || !validCode(account.MaTaiKhoan) || typeof found.Password !== "string" ||
            !(await bcrypt.compare(Password, found.Password))) {
            throw invalidCredentials();
        }
        if (!activeAccount(account)) throw invalidCredentials();

        const { Password: hash, ...profile } = found;
        const token = jwt.sign({}, config.jwt.secret, {
            algorithm: "HS256", subject: account.MaTaiKhoan, expiresIn: config.jwt.expiresIn,
            issuer: config.jwt.issuer, audience: config.jwt.audience,
        });
        return { token, user: { ...account, profile } };
    }

    async getAuthenticatedUser(MaTaiKhoan) {
        const account = await this.accounts.findOne({ MaTaiKhoan }, { projection: accountProjection });
        if (!account || !activeAccount(account)) throw new ApiError(401, "Phiên đăng nhập không hợp lệ.");
        const profile = await this.findProfile(account);
        if (!profile) throw new ApiError(401, "Phiên đăng nhập không hợp lệ.");
        return { ...account, profile };
    }
}

module.exports = AuthService;
