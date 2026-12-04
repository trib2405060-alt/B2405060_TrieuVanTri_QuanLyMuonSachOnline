const { Long } = require("mongodb");
const config = require("../config");
const ApiError = require("../api-error");
const { vietnameseNames, checkFields, readText, readCode, searchText,
    saveUnique, deleteUnreferenced } = require("../utils/catalog.util");

const projection = { _id: 0, _rev: 0 };
const fields = ["TenNXB", "DiaChi"];
let pendingWrite = Promise.resolve();

function writePublisher(work) {
    // Tuần tự hóa kiểm tra tên và ghi trong tiến trình Backend vì TenNXB chưa có unique index.
    const next = pendingWrite.then(work);
    pendingWrite = next.catch(() => {});
    return next;
}

class NhaXuatBanService {
    constructor(client) {
        this.client = client;
        const db = client.db(config.db.name);
        this.publishers = db.collection("nhaxuatban");
        this.books = db.collection("sach");
    }

    extractData(body, creating) {
        checkFields(body, creating ? ["MaNXB", ...fields] : fields);
        const data = { TenNXB: readText(body.TenNXB, "TenNXB", 150), DiaChi: readText(body.DiaChi, "DiaChi", 255) };
        if (creating) data.MaNXB = readCode(body.MaNXB, "MaNXB");
        return data;
    }

    find(name) {
        const filter = name === undefined ? {} : { TenNXB: searchText(name, "name", 150) };
        return this.publishers.find(filter, { projection }).sort({ TenNXB: 1, MaNXB: 1 }).toArray();
    }

    async findById(id) {
        const result = await this.publishers.findOne({ MaNXB: readCode(id, "MaNXB") }, { projection });
        if (!result) throw new ApiError(404, "Không tìm thấy nhà xuất bản.");
        return result;
    }

    async checkName(TenNXB, excludedId) {
        const filter = { TenNXB };
        if (excludedId) filter._id = { $ne: excludedId };
        const match = await this.publishers.findOne(filter, { collation: vietnameseNames });
        if (match) throw new ApiError(409, "Tên nhà xuất bản đã tồn tại.");
    }

    create(body) {
        const data = this.extractData(body, true);
        return writePublisher(async () => {
            await this.checkName(data.TenNXB);
            await saveUnique(() => this.publishers.insertOne({ ...data, _rev: Long.ZERO }), "Mã nhà xuất bản đã tồn tại.");
            return data;
        });
    }

    update(id, body) {
        const data = this.extractData(body, false);
        const MaNXB = readCode(id, "MaNXB");
        return writePublisher(async () => {
            const current = await this.publishers.findOne({ MaNXB }, { projection: { _id: 1 } });
            if (!current) throw new ApiError(404, "Không tìm thấy nhà xuất bản.");
            await this.checkName(data.TenNXB, current._id);
            const result = await this.publishers.findOneAndUpdate({ MaNXB }, {
                $set: data, $inc: { _rev: Long.ONE },
            }, { projection, returnDocument: "after" });
            if (!result) throw new ApiError(404, "Không tìm thấy nhà xuất bản.");
            return result;
        });
    }

    delete(id) {
        return deleteUnreferenced(this.client, this.publishers, { MaNXB: readCode(id, "MaNXB") },
            [this.books], "Nhà xuất bản đang được sách tham chiếu.");
    }
}

module.exports = NhaXuatBanService;
