const { Decimal128 } = require("mongodb");
const config = require("../config");
const ApiError = require("../api-error");
const { businessCode } = require("../utils/account.util");
const { transactionOptions } = require("../utils/borrow.util");
const { checkFields, readCode, readText } = require("../utils/catalog.util");
const { libraryDay } = require("../utils/library-date.util");

const amountFields = ["MucPhatQuaHan", "TyLePhatRachSach", "TyLePhatHuHongSach", "TyLeBoiThuongMatSach"];
const fields = ["TenQuyDinh", "SoSachMuonToiDa", "SoNgayMuonToiDa", ...amountFields, "NgayApDung"];
const newestFirst = { NgayApDung: -1 };
const projection = { _id: 0 };

function readLimit(value, field) {
    if (!Number.isInteger(value) || value < 1 || value > 2147483647) {
        throw new ApiError(400, field + " phải là số nguyên từ 1 đến 2147483647.");
    }
    return value;
}

function readMoney(value) {
    if (!Number.isInteger(value) || value < 0 || value > 999999999999) {
        throw new ApiError(400, "MucPhatQuaHan phải là số đồng nguyên từ 0 đến 999999999999.");
    }
    return Decimal128.fromString(String(value));
}

function readRate(value, field) {
    if (typeof value !== "number" || value < 0 || value > 999.99 || !/^\d+(?:\.\d{1,2})?$/.test(String(value))) {
        throw new ApiError(400, field + " phải từ 0 đến 999.99 và có tối đa hai chữ số thập phân.");
    }
    return Decimal128.fromString(String(value));
}

function readDate(value) {
    if (typeof value !== "string" || value.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) {
        throw new ApiError(400, "NgayApDung phải có định dạng YYYY-MM-DD.");
    }
    const date = new Date(value + "T00:00:00.000Z");
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        throw new ApiError(400, "NgayApDung không phải ngày hợp lệ.");
    }
    return date;
}

function toJson(policy, today) {
    const result = { ...policy };
    if (policy.NgayApDung > today) {
        result.TrangThai = "CHUA_AP_DUNG";
    } else if (policy.NgayKetThuc && policy.NgayKetThuc <= today) {
        result.TrangThai = "HET_HIEU_LUC";
    } else {
        result.TrangThai = "DANG_AP_DUNG";
    }
    for (const field of amountFields) {
        result[field] = Number(policy[field].toString());
    }
    return result;
}

class QuyDinhMuonSachService {
    constructor(client) {
        this.client = client;
        this.policies = client.db(config.db.name).collection("quydinhmuonsach");
    }

    extractData(body) {
        checkFields(body, fields);
        return {
            TenQuyDinh: readText(body.TenQuyDinh, "TenQuyDinh", 150),
            SoSachMuonToiDa: readLimit(body.SoSachMuonToiDa, "SoSachMuonToiDa"),
            SoNgayMuonToiDa: readLimit(body.SoNgayMuonToiDa, "SoNgayMuonToiDa"),
            MucPhatQuaHan: readMoney(body.MucPhatQuaHan),
            TyLePhatRachSach: readRate(body.TyLePhatRachSach, "TyLePhatRachSach"),
            TyLePhatHuHongSach: readRate(body.TyLePhatHuHongSach, "TyLePhatHuHongSach"),
            TyLeBoiThuongMatSach: readRate(body.TyLeBoiThuongMatSach, "TyLeBoiThuongMatSach"),
            NgayApDung: readDate(body.NgayApDung),
        };
    }

    async findAll() {
        const today = libraryDay(new Date());
        const versions = await this.policies.find({}, { projection }).sort(newestFirst).toArray();
        return versions.map((policy) => toJson(policy, today));
    }

    async findCurrent() {
        const today = libraryDay(new Date());
        const policy = await this.policies.findOne({
            NgayApDung: { $lte: today },
            $or: [{ NgayKetThuc: { $exists: false } }, { NgayKetThuc: { $gt: today } }],
        }, { projection, sort: newestFirst });
        if (!policy) throw new ApiError(404, "Chưa có quy định mượn sách có hiệu lực.");
        return toJson(policy, today);
    }

    async findOne(id) {
        const MaQuyDinh = readCode(id, "MaQuyDinh");
        const policy = await this.policies.findOne({ MaQuyDinh }, { projection });
        if (!policy) throw new ApiError(404, "Không tìm thấy phiên bản quy định.");
        return toJson(policy, libraryDay(new Date()));
    }

    publish(body) {
        const data = this.extractData(body);
        return this.client.withSession(async (session) => {
            for (let attempt = 0; attempt < 3; attempt++) {
                const policy = { MaQuyDinh: businessCode("QD"), ...data, TrangThai: "CHUA_AP_DUNG" };
                try {
                    return await session.withTransaction(async () => {
                        const today = libraryDay(new Date());
                        if (data.NgayApDung <= today) {
                            throw new ApiError(400, "Ngày áp dụng phải sau ngày hiện tại tại Việt Nam.");
                        }
                        const latest = await this.policies.findOne({}, { session, sort: newestFirst });
                        if (!latest || Object.hasOwn(latest, "NgayKetThuc")) {
                            throw new ApiError(409, "Cần một phiên bản gần nhất đang mở để nối lịch hiệu lực.");
                        }
                        if (data.NgayApDung <= latest.NgayApDung) {
                            throw new ApiError(409, "Ngày áp dụng phải sau ngày bắt đầu của phiên bản gần nhất.");
                        }

                        // Các lần ban hành đồng thời cùng ghi lên phiên bản cuối đang mở.
                        const closed = await this.policies.updateOne(
                            { _id: latest._id, NgayKetThuc: { $exists: false } },
                            { $set: { NgayKetThuc: data.NgayApDung } },
                            { session },
                        );
                        if (closed.modifiedCount !== 1) {
                            throw new ApiError(409, "Lịch hiệu lực đã thay đổi. Vui lòng tải lại dữ liệu.");
                        }
                        await this.policies.insertOne({ ...policy }, { session });
                        return toJson(policy, today);
                    }, transactionOptions);
                } catch (error) {
                    if (error.code !== 11000) throw error;
                    if (error.keyPattern?.NgayApDung) throw new ApiError(409, "Ngày áp dụng đã được sử dụng.");
                    if (!error.keyPattern?.MaQuyDinh) throw error;
                }
            }
            throw new ApiError(500, "Không thể cấp mã quy định. Vui lòng thử lại.");
        });
    }
}

module.exports = QuyDinhMuonSachService;
