const { Long } = require("mongodb");
const config = require("../config");
const ApiError = require("../api-error");
const { checkFields, lockDocument, readCode, readText, searchText } = require("../utils/catalog.util");
const { readerFields, readerProjection, checkBody, extractReaderProfile } = require("../utils/reader-profile.util");
const {
    accountProjection, employeeProjection, extractNewCredentials, businessCode, hashPassword,
} = require("../utils/account.util");
const { transactionOptions } = require("../utils/borrow.util");

const managedRoles = ["DOC_GIA", "QUAN_LY"];
const roles = [...managedRoles, "ADMIN"];
const statuses = ["HOAT_DONG", "BI_KHOA"];
const credentialFields = ["TenDangNhap", "Password", "ConfirmPassword"];
const employeeFields = ["HoTenNV", "Chucvu", "Diachi", "SoDienThoai"];

function extractProfile(role, body) {
    if (role === "DOC_GIA") {
        checkBody(body, readerFields);
        return extractReaderProfile(body);
    }
    checkBody(body, employeeFields);
    const SoDienThoai = readText(body.SoDienThoai, "SoDienThoai", 15);
    if (!/^\+?\d+$/.test(SoDienThoai)) {
        throw new ApiError(400, "SoDienThoai chỉ gồm chữ số và dấu + tùy chọn ở đầu.");
    }
    return {
        HoTenNV: readText(body.HoTenNV, "HoTenNV", 100),
        Chucvu: readText(body.Chucvu, "Chucvu", 50),
        Diachi: readText(body.Diachi, "Diachi", 255),
        SoDienThoai,
    };
}

class TaiKhoanService {
    constructor(client) {
        this.client = client;
        const db = client.db(config.db.name);
        this.accounts = db.collection("taikhoan");
        this.readers = db.collection("docgia");
        this.employees = db.collection("nhanvien");
    }

    async findAll(query) {
        checkFields(query, ["q", "VaiTro", "TrangThai"]);
        const filter = {};
        if (query.VaiTro !== undefined) {
            if (!roles.includes(query.VaiTro)) throw new ApiError(400, "Vai trò không hợp lệ.");
            filter.VaiTro = query.VaiTro;
        }
        if (query.TrangThai !== undefined) {
            if (!statuses.includes(query.TrangThai)) throw new ApiError(400, "Trạng thái tài khoản không hợp lệ.");
            filter.TrangThai = query.TrangThai;
        }
        if (query.q !== undefined) {
            const search = searchText(query.q, "q", 255);
            const [readerCodes, employeeCodes] = await Promise.all([
                this.readers.distinct("MaDocGia", { $expr: { $regexMatch: {
                    input: { $concat: ["$HoLot", " ", "$Ten"] }, regex: search.$regex, options: search.$options,
                } } }),
                this.employees.distinct("MSNV", { HoTenNV: search }),
            ]);
            filter.$or = [
                { MaTaiKhoan: search }, { TenDangNhap: search },
                { MaDocGia: { $in: readerCodes } }, { MSNV: { $in: employeeCodes } },
            ];
        }

        const accounts = await this.accounts.find(filter, { projection: accountProjection })
            .sort({ NgayTao: -1, MaTaiKhoan: 1 }).toArray();
        if (!accounts.length) return accounts;
        const readerCodes = accounts.filter((account) => account.VaiTro === "DOC_GIA").map((account) => account.MaDocGia);
        const employeeCodes = accounts.filter((account) => account.VaiTro !== "DOC_GIA").map((account) => account.MSNV);
        const [readers, employees] = await Promise.all([
            this.readers.find({ MaDocGia: { $in: readerCodes } }, {
                projection: { _id: 0, MaDocGia: 1, HoLot: 1, Ten: 1 },
            }).toArray(),
            this.employees.find({ MSNV: { $in: employeeCodes } }, {
                projection: { _id: 0, MSNV: 1, HoTenNV: 1 },
            }).toArray(),
        ]);
        const readerNames = new Map(readers.map((reader) => [reader.MaDocGia, reader.HoLot + " " + reader.Ten]));
        const employeeNames = new Map(employees.map((employee) => [employee.MSNV, employee.HoTenNV]));
        return accounts.map((account) => ({
            ...account,
            HoTen: (account.VaiTro === "DOC_GIA" ? readerNames.get(account.MaDocGia) : employeeNames.get(account.MSNV)) ?? null,
        }));
    }

    async findAccount(MaTaiKhoan, session) {
        const account = await this.accounts.findOne({ MaTaiKhoan }, { projection: accountProjection, session });
        if (!account) throw new ApiError(404, "Không tìm thấy tài khoản.");
        return account;
    }

    profileTarget(account) {
        if (account.VaiTro === "DOC_GIA") {
            return { collection: this.readers, filter: { MaDocGia: account.MaDocGia }, projection: readerProjection };
        }
        return { collection: this.employees, filter: { MSNV: account.MSNV }, projection: employeeProjection };
    }

    async findOne(id) {
        const account = await this.findAccount(readCode(id, "MaTaiKhoan"));
        const { collection, filter, projection } = this.profileTarget(account);
        const profile = await collection.findOne(filter, { projection });
        return { ...account, profile };
    }

    async create(body) {
        checkFields(body, [...credentialFields, "VaiTro", "profile"]);
        const { VaiTro } = body;
        if (!managedRoles.includes(VaiTro)) throw new ApiError(400, "Chỉ được tạo tài khoản DOC_GIA hoặc QUAN_LY.");
        const credentials = {
            TenDangNhap: body.TenDangNhap, Password: body.Password, ConfirmPassword: body.ConfirmPassword,
        };
        checkBody(credentials, credentialFields);
        const { TenDangNhap, Password } = extractNewCredentials(credentials);
        const profileData = extractProfile(VaiTro, body.profile);
        const hash = await hashPassword(Password);
        const NgayTao = new Date();

        return this.client.withSession(async (session) => {
            for (let attempt = 0; attempt < 3; attempt++) {
                const owner = VaiTro === "DOC_GIA" ? { MaDocGia: businessCode("DG") } : { MSNV: businessCode("NV") };
                const account = {
                    MaTaiKhoan: businessCode("TK"), TenDangNhap, VaiTro, TrangThai: "HOAT_DONG", NgayTao, ...owner,
                };
                const profile = { ...owner, ...profileData };
                const { collection } = this.profileTarget(account);
                try {
                    await session.withTransaction(async () => {
                        await collection.insertOne({ ...profile, Password: hash }, { session });
                        await this.accounts.insertOne({ ...account, _rev: Long.ZERO }, { session });
                    }, transactionOptions);
                    return { ...account, profile };
                } catch (error) {
                    if (error.code !== 11000) throw error;
                    if (error.keyPattern?.TenDangNhap) throw new ApiError(409, "Tên đăng nhập đã tồn tại.");
                    if (!error.keyPattern?.MaTaiKhoan && !error.keyPattern?.MaDocGia && !error.keyPattern?.MSNV) throw error;
                }
            }
            throw new ApiError(500, "Không thể cấp mã tài khoản. Vui lòng thử lại.");
        });
    }

    update(id, body) {
        const MaTaiKhoan = readCode(id, "MaTaiKhoan");
        checkFields(body, ["profile"]);
        return this.client.withSession((session) => session.withTransaction(async () => {
            const account = await this.findAccount(MaTaiKhoan, session);
            if (!managedRoles.includes(account.VaiTro)) throw new ApiError(403, "Tài khoản quản trị chỉ được xem.");
            const profileData = extractProfile(account.VaiTro, body.profile);
            await lockDocument(this.accounts, { MaTaiKhoan }, session);
            const { collection, filter, projection } = this.profileTarget(account);
            const profile = await collection.findOneAndUpdate(filter, { $set: profileData }, {
                session, projection, returnDocument: "after",
            });
            if (!profile) throw new ApiError(409, "Không tìm thấy hồ sơ liên kết với tài khoản.");
            return { ...account, profile };
        }, transactionOptions));
    }

    async setStatus(id, user, body, TrangThai) {
        const MaTaiKhoan = readCode(id, "MaTaiKhoan");
        if (body !== undefined) checkFields(body, []);
        if (TrangThai === "BI_KHOA" && MaTaiKhoan === user.MaTaiKhoan) {
            throw new ApiError(403, "Bạn không thể khóa tài khoản đang đăng nhập.");
        }
        // Ghi vào cùng document và cùng _rev mà luồng mượn trả sử dụng.
        const account = await this.accounts.findOneAndUpdate(
            { MaTaiKhoan, VaiTro: { $in: managedRoles } },
            { $set: { TrangThai }, $inc: { _rev: Long.ONE } },
            { projection: accountProjection, returnDocument: "after" },
        );
        if (account) return account;
        await this.findAccount(MaTaiKhoan);
        throw new ApiError(403, "Tài khoản quản trị chỉ được xem.");
    }
}

module.exports = TaiKhoanService;
