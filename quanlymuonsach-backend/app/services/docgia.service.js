const config = require("../config");
const ApiError = require("../api-error");
const { checkFields, readCode, searchText } = require("../utils/catalog.util");
const { readerFields, readerProjection, checkBody, extractReaderProfile } = require("../utils/reader-profile.util");

class DocGiaService {
    constructor(client) {
        const db = client.db(config.db.name);
        this.readers = db.collection("docgia");
        this.accounts = db.collection("taikhoan");
    }

    async findAll(query) {
        checkFields(query, ["q"]);
        const filter = {};
        if (query.q !== undefined) {
            const search = searchText(query.q, "q", 255);
            filter.$or = [
                { MaDocGia: search },
                { DienThoai: search },
                { $expr: { $regexMatch: {
                    input: { $concat: ["$HoLot", " ", "$Ten"] },
                    regex: search.$regex, options: search.$options,
                } } },
            ];
        }
        const readers = await this.readers.find(filter, { projection: readerProjection }).sort({ MaDocGia: 1 }).toArray();
        return this.attachAccountStatus(readers);
    }

    async findOne(id) {
        const MaDocGia = readCode(id, "MaDocGia");
        const reader = await this.readers.findOne({ MaDocGia }, { projection: readerProjection });
        if (!reader) throw new ApiError(404, "Không tìm thấy độc giả.");
        const [result] = await this.attachAccountStatus([reader]);
        return result;
    }

    async update(id, body) {
        const MaDocGia = readCode(id, "MaDocGia");
        checkBody(body, readerFields);
        const profile = extractReaderProfile(body);
        const reader = await this.readers.findOneAndUpdate({ MaDocGia }, { $set: profile }, {
            projection: readerProjection, returnDocument: "after",
        });
        if (!reader) throw new ApiError(404, "Không tìm thấy độc giả.");
        const [result] = await this.attachAccountStatus([reader]);
        return result;
    }

    async attachAccountStatus(readers) {
        if (!readers.length) return readers;
        const codes = readers.map((reader) => reader.MaDocGia);
        const accounts = await this.accounts.find({ MaDocGia: { $in: codes }, VaiTro: "DOC_GIA" }, {
            projection: { _id: 0, MaDocGia: 1, TrangThai: 1 },
        }).toArray();
        const statuses = new Map(accounts.map((account) => [account.MaDocGia, { TrangThai: account.TrangThai }]));
        return readers.map((reader) => ({ ...reader, taiKhoan: statuses.get(reader.MaDocGia) ?? null }));
    }
}

module.exports = DocGiaService;
