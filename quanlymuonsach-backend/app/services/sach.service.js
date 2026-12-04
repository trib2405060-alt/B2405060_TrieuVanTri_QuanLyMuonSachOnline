const { Decimal128, Long } = require("mongodb");
const config = require("../config");
const ApiError = require("../api-error");
const { checkFields, readText, readCode, searchText, updateFields,
    saveUnique, lockDocument, deleteUnreferenced } = require("../utils/catalog.util");

const projection = { _id: 0, _rev: 0 };
const optionalFields = ["HinhAnh", "MoTa"];
const fields = ["TenSach", "DonGia", "SoQuyen", "NamXuatBan", "MaNXB", "MaTheLoai", "NguonGoc/TacGia", ...optionalFields];
const libraryYear = new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "Asia/Ho_Chi_Minh" });

function readInteger(value, field, min, max) {
    if (!Number.isInteger(value) || value < min || value > max) {
        throw new ApiError(400, field + " phải là số nguyên từ " + min + " đến " + max + ".");
    }
    return value + 0;
}

function readImage(value) {
    const text = readText(value, "HinhAnh", 500);
    if (!/^https?:\/\//i.test(text) || !URL.canParse(text)) {
        throw new ApiError(400, "HinhAnh phải là URL HTTP hoặc HTTPS hợp lệ.");
    }
    return text;
}

function toJson(book) {
    return { ...book, DonGia: Number(book.DonGia.toString()) };
}

class SachService {
    constructor(client) {
        this.client = client;
        const db = client.db(config.db.name);
        this.books = db.collection("sach");
        this.publishers = db.collection("nhaxuatban");
        this.categories = db.collection("theloai");
        this.loans = db.collection("theodoimuonsach");
        this.requests = db.collection("yeucaumuonsach");
    }

    extractData(body, creating) {
        checkFields(body, creating ? ["MaSach", ...fields] : fields);
        const price = readInteger(body.DonGia, "DonGia", 0, 999999999999);
        const data = {
            TenSach: readText(body.TenSach, "TenSach", 255),
            DonGia: Decimal128.fromString(String(price)),
            SoQuyen: readInteger(body.SoQuyen, "SoQuyen", 0, 2147483647),
            NamXuatBan: readInteger(body.NamXuatBan, "NamXuatBan", 1, Number(libraryYear.format(new Date()))),
            MaNXB: readCode(body.MaNXB, "MaNXB"),
            MaTheLoai: readCode(body.MaTheLoai, "MaTheLoai"),
            "NguonGoc/TacGia": readText(body["NguonGoc/TacGia"], "NguonGoc/TacGia", 255),
        };
        if (creating) data.MaSach = readCode(body.MaSach, "MaSach");
        if (Object.hasOwn(body, "HinhAnh")) data.HinhAnh = readImage(body.HinhAnh);
        if (Object.hasOwn(body, "MoTa")) data.MoTa = readText(body.MoTa, "MoTa");
        return data;
    }

    async find(query) {
        const filter = {};
        if (query.q !== undefined) {
            const search = searchText(query.q, "q", 255);
            filter.$or = [{ TenSach: search }, { "NguonGoc/TacGia": search }];
        }
        if (query.MaNXB !== undefined) filter.MaNXB = readCode(query.MaNXB, "MaNXB");
        if (query.MaTheLoai !== undefined) filter.MaTheLoai = readCode(query.MaTheLoai, "MaTheLoai");
        const books = await this.books.find(filter, { projection }).sort({ TenSach: 1, MaSach: 1 }).toArray();
        return books.map(toJson);
    }

    async findById(id) {
        const result = await this.books.findOne({ MaSach: readCode(id, "MaSach") }, { projection });
        if (!result) throw new ApiError(404, "Không tìm thấy sách.");
        return toJson(result);
    }

    async lockCatalog(data, session) {
        // Dùng cùng thứ tự ghi với thiết kế để tránh cạnh tranh khi xóa danh mục.
        if (!await lockDocument(this.publishers, { MaNXB: data.MaNXB }, session)) {
            throw new ApiError(409, "Nhà xuất bản được chọn không tồn tại.");
        }
        if (!await lockDocument(this.categories, { MaTheLoai: data.MaTheLoai }, session)) {
            throw new ApiError(409, "Thể loại được chọn không tồn tại.");
        }
    }

    async create(body) {
        const data = this.extractData(body, true);
        const book = { ...data, SoQuyenCon: data.SoQuyen, SoQuyenHuHong: 0 };
        await saveUnique(() => this.client.withSession((session) => session.withTransaction(async () => {
            await this.lockCatalog(book, session);
            await this.books.insertOne({ ...book, _rev: Long.ZERO }, { session });
        })), "Mã sách đã tồn tại.");
        return toJson(book);
    }

    update(id, body) {
        const filter = { MaSach: readCode(id, "MaSach") };
        const data = this.extractData(body, false);
        return this.client.withSession((session) => session.withTransaction(async () => {
            const current = await lockDocument(this.books, filter, session);
            if (!current) throw new ApiError(404, "Không tìm thấy sách.");

            const borrowed = await this.loans.countDocuments({ ...filter, TrangThai: "DANG_MUON" }, { session });
            const available = data.SoQuyen - borrowed - current.SoQuyenHuHong;
            if (available < 0) {
                throw new ApiError(409, "Tổng số quyển phải đủ cho số đang mượn và số hư hỏng.");
            }
            await this.lockCatalog(data, session);
            const update = updateFields({ ...data, SoQuyenCon: available }, optionalFields);
            const result = await this.books.findOneAndUpdate(filter, update, {
                session, projection, returnDocument: "after",
            });
            return toJson(result);
        }));
    }

    delete(id) {
        return deleteUnreferenced(this.client, this.books, { MaSach: readCode(id, "MaSach") },
            [this.requests, this.loans], "Sách đã có yêu cầu hoặc giao dịch mượn tham chiếu.");
    }
}

module.exports = SachService;
