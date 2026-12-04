const { Decimal128 } = require("mongodb");

const date = { bsonType: "date" };
const code = text(10);
const revision = { bsonType: "long", minimum: 0 };
const phone = { ...text(15), pattern: "^\\+?[0-9]+\\z" };
const password = {
    ...text(255),
    pattern: "^\\$2[ab]\\$(0[4-9]|[12][0-9]|3[01])\\$[./A-Za-z0-9]{53}\\z",
};
const money = decimal("999999999999");
const percentage = decimal("999.99");
const physicalViolations = ["RACH", "HU_HONG", "MAT_SACH"];

function text(maxLength, values) {
    const property = { bsonType: "string", minLength: 1, pattern: "\\S" };
    if (maxLength !== undefined) property.maxLength = maxLength;
    if (values) property.enum = values;
    return property;
}

function integer(minimum = 0, maximum) {
    const property = { bsonType: "int", minimum };
    if (maximum !== undefined) property.maximum = maximum;
    return property;
}

function decimal(maximum) {
    return {
        bsonType: "decimal",
        minimum: Decimal128.fromString("0"),
        maximum: Decimal128.fromString(maximum),
    };
}

function decimalPlaces(field, places) {
    const path = `$${field}`;
    return {
        $expr: {
            $cond: [
                { $eq: [{ $type: path }, "decimal"] },
                { $eq: [path, { $trunc: [path, places] }] },
                true,
            ],
        },
    };
}

function present(fields, exists = true) {
    return Object.fromEntries(fields.map((field) => [field, { $exists: exists }]));
}

function index(name, key, options = {}) {
    return { name, key, ...options };
}

function unique(name, key, options = {}) {
    return index(name, key, { unique: true, ...options });
}

function collection(properties, indexes, { optional = [], rules = [] } = {}) {
    const shape = {
        $jsonSchema: {
            bsonType: "object",
            additionalProperties: false,
            required: ["_id", ...Object.keys(properties).filter((field) => !optional.includes(field))],
            properties: { _id: { bsonType: "objectId" }, ...properties },
        },
    };
    return {
        validator: rules.length > 0 ? { $and: [shape, ...rules] } : shape,
        indexes,
    };
}

const schemas = {
    docgia: collection({
        MaDocGia: code,
        HoLot: text(60),
        Ten: text(30),
        NgaySinh: date,
        Phai: text(10, ["Nam", "Nữ", "Khác"]),
        DiaCHi: text(255),
        DienThoai: phone,
        Password: password,
    }, [unique("U01", { MaDocGia: 1 })]),

    sach: collection({
        MaSach: code,
        TenSach: text(255),
        DonGia: money,
        SoQuyen: integer(),
        NamXuatBan: integer(1, 9999),
        MaNXB: code,
        "NguonGoc/TacGia": text(255),
        SoQuyenCon: integer(),
        SoQuyenHuHong: integer(),
        HinhAnh: text(500),
        MoTa: text(),
        MaTheLoai: code,
        _rev: revision,
    }, [
        unique("U02", { MaSach: 1 }),
        index("Q01", { MaNXB: 1 }),
        index("Q02", { MaTheLoai: 1, SoQuyenCon: 1 }),
        index("Q03", { TenSach: "text", "NguonGoc/TacGia": "text" }, { default_language: "none" }),
    ], {
        optional: ["HinhAnh", "MoTa"],
        rules: [
            { $expr: { $lte: [{ $sum: ["$SoQuyenCon", "$SoQuyenHuHong"] }, "$SoQuyen"] } },
            decimalPlaces("DonGia", 0),
        ],
    }),

    nhaxuatban: collection({
        MaNXB: code,
        TenNXB: text(150),
        DiaChi: text(255),
        _rev: revision,
    }, [unique("U03", { MaNXB: 1 })]),

    theodoimuonsach: collection({
        MaDocGia: code,
        MaSach: code,
        NgayMuon: date,
        NgayTra: date,
        HanTra: date,
        TrangThai: text(15, ["DANG_MUON", "DA_TRA", "MAT_SACH"]),
        TinhTrangKhiMuon: text(255),
        TinhTrangKhiTra: text(255, ["BINH_THUONG", ...physicalViolations]),
        NgayKetThuc: date,
        MSNVKetThuc: code,
        MaYeuCau: code,
        MaQuyDinh: code,
    }, [
        unique("U04", { MaDocGia: 1, MaSach: 1, NgayMuon: 1 }),
        unique("U05", { MaYeuCau: 1 }),
        unique("U06", { MaDocGia: 1, MaSach: 1 }, { partialFilterExpression: { TrangThai: "DANG_MUON" } }),
        index("Q05", { MaDocGia: 1, NgayMuon: -1 }),
        index("Q06", { MaSach: 1, TrangThai: 1 }),
        index("Q07", { TrangThai: 1, HanTra: 1 }),
    ], {
        optional: ["NgayTra", "TinhTrangKhiTra", "NgayKetThuc", "MSNVKetThuc"],
        rules: [{
            $or: [
                { TrangThai: "DANG_MUON", ...present(["NgayTra", "TinhTrangKhiTra", "NgayKetThuc", "MSNVKetThuc"], false) },
                {
                    TrangThai: "DA_TRA",
                    TinhTrangKhiTra: { $in: ["BINH_THUONG", "RACH", "HU_HONG"] },
                    ...present(["NgayTra", "NgayKetThuc", "MSNVKetThuc"]),
                    $expr: { $and: [{ $lte: ["$NgayMuon", "$NgayTra"] }, { $lte: ["$NgayTra", "$NgayKetThuc"] }] },
                },
                {
                    TrangThai: "MAT_SACH",
                    TinhTrangKhiTra: "MAT_SACH",
                    ...present(["NgayKetThuc", "MSNVKetThuc"]),
                    ...present(["NgayTra"], false),
                    $expr: { $lte: ["$NgayMuon", "$NgayKetThuc"] },
                },
            ],
        }],
    }),

    nhanvien: collection({
        MSNV: code,
        HoTenNV: text(100),
        Password: password,
        Chucvu: text(50),
        Diachi: text(255),
        SoDienThoai: phone,
    }, [unique("U07", { MSNV: 1 })]),

    taikhoan: collection({
        MaTaiKhoan: code,
        TenDangNhap: { ...text(50), pattern: "^[a-z0-9._-]+\\z" },
        VaiTro: text(15, ["DOC_GIA", "QUAN_LY", "ADMIN"]),
        TrangThai: text(15, ["HOAT_DONG", "BI_KHOA"]),
        NgayTao: date,
        MaDocGia: code,
        MSNV: code,
        _rev: revision,
    }, [
        unique("U08", { MaTaiKhoan: 1 }),
        unique("U09", { TenDangNhap: 1 }),
        unique("U10", { MaDocGia: 1 }, { partialFilterExpression: { MaDocGia: { $type: "string" } } }),
        unique("U11", { MSNV: 1 }, { partialFilterExpression: { MSNV: { $type: "string" } } }),
        index("Q10", { TrangThai: 1, VaiTro: 1, NgayTao: -1 }),
    ], {
        optional: ["MaDocGia", "MSNV"],
        rules: [{
            $or: [
                { VaiTro: "DOC_GIA", ...present(["MaDocGia"]), ...present(["MSNV"], false) },
                { VaiTro: { $in: ["QUAN_LY", "ADMIN"] }, ...present(["MSNV"]), ...present(["MaDocGia"], false) },
            ],
        }],
    }),

    theloai: collection({
        MaTheLoai: code,
        TenTheLoai: text(100),
        MoTa: text(500),
        _rev: revision,
    }, [
        unique("U12", { MaTheLoai: 1 }),
        unique("U13", { TenTheLoai: 1 }, { collation: { locale: "vi", strength: 2 } }),
    ], { optional: ["MoTa"] }),

    yeucaumuonsach: collection({
        MaYeuCau: code,
        NgayDangKy: date,
        TrangThai: text(15, ["CHO_DUYET", "CHAP_NHAN", "TU_CHOI", "DA_HUY"]),
        NgayXuLy: date,
        LyDoTuChoi: text(500),
        NgayHuy: date,
        MaDocGia: code,
        MaSach: code,
        MSNVXetDuyet: code,
    }, [
        unique("U14", { MaYeuCau: 1 }),
        unique("U15", { MaDocGia: 1, MaSach: 1 }, { partialFilterExpression: { TrangThai: "CHO_DUYET" } }),
        index("Q11", { MaDocGia: 1, NgayDangKy: -1 }),
        index("Q12", { TrangThai: 1, NgayDangKy: 1 }),
        index("Q13", { MaSach: 1 }),
    ], {
        optional: ["NgayXuLy", "LyDoTuChoi", "NgayHuy", "MSNVXetDuyet"],
        rules: [{
            $or: [
                { TrangThai: "CHO_DUYET", ...present(["NgayXuLy", "LyDoTuChoi", "NgayHuy", "MSNVXetDuyet"], false) },
                {
                    TrangThai: "CHAP_NHAN",
                    ...present(["NgayXuLy", "MSNVXetDuyet"]),
                    ...present(["LyDoTuChoi", "NgayHuy"], false),
                    $expr: { $lte: ["$NgayDangKy", "$NgayXuLy"] },
                },
                {
                    TrangThai: "TU_CHOI",
                    ...present(["NgayXuLy", "MSNVXetDuyet", "LyDoTuChoi"]),
                    ...present(["NgayHuy"], false),
                    $expr: { $lte: ["$NgayDangKy", "$NgayXuLy"] },
                },
                {
                    TrangThai: "DA_HUY",
                    ...present(["NgayHuy"]),
                    ...present(["NgayXuLy", "LyDoTuChoi", "MSNVXetDuyet"], false),
                    $expr: { $lte: ["$NgayDangKy", "$NgayHuy"] },
                },
            ],
        }],
    }),

    thongbao: collection({
        MaThongBao: code,
        TieuDe: text(150),
        NoiDung: text(),
        LoaiThongBao: text(30, ["YEU_CAU_MUON", "HAN_TRA", "PHAT"]),
        ThoiGianTao: date,
        DaDoc: { bsonType: "bool" },
        ThoiGianDoc: date,
        MaTaiKhoan: code,
        MaYeuCau: code,
    }, [
        unique("U16", { MaThongBao: 1 }),
        index("Q16", { MaTaiKhoan: 1, ThoiGianTao: -1 }),
    ], {
        optional: ["ThoiGianDoc", "MaYeuCau"],
        rules: [{
            $or: [
                { DaDoc: false, ...present(["ThoiGianDoc"], false) },
                { DaDoc: true, ...present(["ThoiGianDoc"]), $expr: { $lte: ["$ThoiGianTao", "$ThoiGianDoc"] } },
            ],
        }],
    }),

    phieuphat: collection({
        MaPhieuPhat: code,
        LoaiViPham: text(15, ["QUA_HAN", ...physicalViolations]),
        MoTaViPham: text(500),
        SoNgayQuaHan: integer(1),
        DonGiaApDung: money,
        MucPhatApDung: money,
        TyLePhatApDung: percentage,
        SoTienPhat: money,
        NgayLap: date,
        TrangThai: text(15, ["CHUA_XU_LY", "DA_XU_LY"]),
        NgayXuLy: date,
        GhiChu: text(500),
        MaYeuCau: code,
        MSNVLap: code,
        MaQuyDinh: code,
    }, [
        unique("U17", { MaPhieuPhat: 1 }),
        unique("U20", { MaYeuCau: 1 }, { partialFilterExpression: { LoaiViPham: "QUA_HAN" } }),
        unique("U21", { MaYeuCau: 1 }, { partialFilterExpression: { LoaiViPham: { $in: physicalViolations } } }),
        index("Q18", { MaYeuCau: 1, LoaiViPham: 1 }),
        index("Q19", { TrangThai: 1, NgayLap: -1 }),
    ], {
        optional: ["SoNgayQuaHan", "DonGiaApDung", "MucPhatApDung", "TyLePhatApDung", "NgayXuLy", "GhiChu"],
        rules: [
            {
                $or: [
                    {
                        LoaiViPham: "QUA_HAN",
                        ...present(["SoNgayQuaHan", "MucPhatApDung"]),
                        ...present(["DonGiaApDung", "TyLePhatApDung"], false),
                    },
                    {
                        LoaiViPham: { $in: physicalViolations },
                        ...present(["DonGiaApDung", "TyLePhatApDung"]),
                        ...present(["SoNgayQuaHan", "MucPhatApDung"], false),
                    },
                ],
            },
            {
                $or: [
                    { TrangThai: "CHUA_XU_LY", ...present(["NgayXuLy"], false) },
                    { TrangThai: "DA_XU_LY", ...present(["NgayXuLy"]), $expr: { $lte: ["$NgayLap", "$NgayXuLy"] } },
                ],
            },
            decimalPlaces("SoTienPhat", 0),
            decimalPlaces("DonGiaApDung", 0),
            decimalPlaces("MucPhatApDung", 0),
            decimalPlaces("TyLePhatApDung", 2),
        ],
    }),

    quydinhmuonsach: collection({
        MaQuyDinh: code,
        TenQuyDinh: text(150),
        SoSachMuonToiDa: integer(1),
        SoNgayMuonToiDa: integer(1),
        MucPhatQuaHan: money,
        TyLePhatRachSach: percentage,
        TyLePhatHuHongSach: percentage,
        TyLeBoiThuongMatSach: percentage,
        NgayApDung: date,
        NgayKetThuc: date,
        TrangThai: text(20, ["CHUA_AP_DUNG", "DANG_AP_DUNG", "HET_HIEU_LUC"]),
    }, [
        unique("U18", { MaQuyDinh: 1 }),
        unique("U19", { NgayApDung: -1 }),
    ], {
        optional: ["NgayKetThuc"],
        rules: [
            { $or: [{ ...present(["NgayKetThuc"], false) }, { $expr: { $lt: ["$NgayApDung", "$NgayKetThuc"] } }] },
            decimalPlaces("MucPhatQuaHan", 0),
            decimalPlaces("TyLePhatRachSach", 2),
            decimalPlaces("TyLePhatHuHongSach", 2),
            decimalPlaces("TyLeBoiThuongMatSach", 2),
        ],
    }),
};

module.exports = { schemas };
