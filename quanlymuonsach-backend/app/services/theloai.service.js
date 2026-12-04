const { Long } = require("mongodb");
const config = require("../config");
const ApiError = require("../api-error");
const { checkFields, readText, readCode, searchText, updateFields,
    saveUnique, deleteUnreferenced } = require("../utils/catalog.util");

const projection = { _id: 0, _rev: 0 };
const fields = ["TenTheLoai", "MoTa"];
const duplicate = "Mã hoặc tên thể loại đã tồn tại.";

class TheLoaiService {
    constructor(client) {
        this.client = client;
        const db = client.db(config.db.name);
        this.categories = db.collection("theloai");
        this.books = db.collection("sach");
    }

    extractData(body, creating) {
        checkFields(body, creating ? ["MaTheLoai", ...fields] : fields);
        const data = { TenTheLoai: readText(body.TenTheLoai, "TenTheLoai", 100) };
        if (creating) data.MaTheLoai = readCode(body.MaTheLoai, "MaTheLoai");
        if (Object.hasOwn(body, "MoTa")) data.MoTa = readText(body.MoTa, "MoTa", 500);
        return data;
    }

    find(name) {
        const filter = name === undefined ? {} : { TenTheLoai: searchText(name, "name", 100) };
        return this.categories.find(filter, { projection }).sort({ TenTheLoai: 1, MaTheLoai: 1 }).toArray();
    }

    async findById(id) {
        const result = await this.categories.findOne({ MaTheLoai: readCode(id, "MaTheLoai") }, { projection });
        if (!result) throw new ApiError(404, "Không tìm thấy thể loại.");
        return result;
    }

    async create(body) {
        const data = this.extractData(body, true);
        await saveUnique(() => this.categories.insertOne({ ...data, _rev: Long.ZERO }), duplicate);
        return data;
    }

    async update(id, body) {
        const filter = { MaTheLoai: readCode(id, "MaTheLoai") };
        const change = updateFields(this.extractData(body, false), ["MoTa"]);
        change.$inc = { _rev: Long.ONE };
        const result = await saveUnique(() => this.categories.findOneAndUpdate(filter, change, {
            projection, returnDocument: "after",
        }), duplicate);
        if (!result) throw new ApiError(404, "Không tìm thấy thể loại.");
        return result;
    }

    delete(id) {
        return deleteUnreferenced(this.client, this.categories, { MaTheLoai: readCode(id, "MaTheLoai") },
            [this.books], "Thể loại đang được sách tham chiếu.");
    }
}

module.exports = TheLoaiService;
