const config = require("../config");
const ApiError = require("../api-error");
const { checkFields, readCode } = require("../utils/catalog.util");

const projection = {
    _id: 0, MaThongBao: 1, TieuDe: 1, NoiDung: 1, LoaiThongBao: 1,
    ThoiGianTao: 1, DaDoc: 1, ThoiGianDoc: 1, MaYeuCau: 1,
};

// Dùng giờ máy chủ MongoDB và giữ thời điểm đọc từ lúc tạo thông báo trở đi.
const markReadUpdate = [{ $set: { DaDoc: true, ThoiGianDoc: { $max: ["$$NOW", "$ThoiGianTao"] } } }];

class ThongBaoService {
    constructor(client) {
        this.notifications = client.db(config.db.name).collection("thongbao");
    }

    findAll(MaTaiKhoan, query) {
        checkFields(query, ["DaDoc"]);
        const filter = { MaTaiKhoan };
        if (query.DaDoc !== undefined) {
            if (!["true", "false"].includes(query.DaDoc)) {
                throw new ApiError(400, "DaDoc phải là true hoặc false.");
            }
            filter.DaDoc = query.DaDoc === "true";
        }
        return this.notifications.find(filter, { projection }).sort({ ThoiGianTao: -1, MaThongBao: 1 }).toArray();
    }

    countUnread(MaTaiKhoan) {
        return this.notifications.countDocuments({ MaTaiKhoan, DaDoc: false });
    }

    async findOne(MaTaiKhoan, id) {
        const MaThongBao = readCode(id, "MaThongBao");
        const notification = await this.notifications.findOne({ MaTaiKhoan, MaThongBao }, { projection });
        if (!notification) throw new ApiError(404, "Không tìm thấy thông báo.");
        return notification;
    }

    async markRead(MaTaiKhoan, id) {
        const MaThongBao = readCode(id, "MaThongBao");
        const updated = await this.notifications.findOneAndUpdate(
            { MaTaiKhoan, MaThongBao, DaDoc: false }, markReadUpdate, { projection, returnDocument: "after" },
        );
        return updated ?? this.findOne(MaTaiKhoan, MaThongBao);
    }

    async markAllRead(MaTaiKhoan) {
        const result = await this.notifications.updateMany({ MaTaiKhoan, DaDoc: false }, markReadUpdate);
        return result.modifiedCount;
    }
}

module.exports = ThongBaoService;
