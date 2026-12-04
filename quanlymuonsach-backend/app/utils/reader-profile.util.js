const ApiError = require("../api-error");
const { libraryDay } = require("./library-date.util");

const readerFields = ["HoLot", "Ten", "NgaySinh", "Phai", "DiaCHi", "DienThoai"];
const readerProjection = {
    _id: 0, MaDocGia: 1, HoLot: 1, Ten: 1, NgaySinh: 1, Phai: 1, DiaCHi: 1, DienThoai: 1,
};

function checkBody(body, fields) {
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).some((field) => !fields.includes(field))) {
        throw new ApiError(400, "Request Body chứa trường không được phép hoặc không phải JSON object.");
    }
    for (const field of fields) {
        if (typeof body[field] !== "string" || !/\S/.test(body[field])) {
            throw new ApiError(400, field + " là chuỗi bắt buộc.");
        }
    }
}

function readText(value, name, maximum) {
    const text = value.trim();
    if ([...text].length > maximum) throw new ApiError(400, name + " được tối đa " + maximum + " ký tự.");
    return text;
}

function extractBirthDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.length !== 10 || value.startsWith("0000")) {
        throw new ApiError(400, "NgaySinh phải có định dạng YYYY-MM-DD.");
    }
    const date = new Date(value + "T00:00:00.000Z");
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value ||
        date > libraryDay(new Date())) {
        throw new ApiError(400, "NgaySinh không hợp lệ hoặc nằm trong tương lai.");
    }
    return date;
}

function extractReaderProfile(body) {
    const Phai = body.Phai.trim();
    const DienThoai = readText(body.DienThoai, "DienThoai", 15);
    if (!["Nam", "Nữ", "Khác"].includes(Phai)) throw new ApiError(400, "Phai phải là Nam, Nữ hoặc Khác.");
    if (!/^\+?\d+$/.test(DienThoai)) throw new ApiError(400, "DienThoai chỉ gồm chữ số và dấu + tùy chọn ở đầu.");
    return {
        HoLot: readText(body.HoLot, "HoLot", 60),
        Ten: readText(body.Ten, "Ten", 30),
        NgaySinh: extractBirthDate(body.NgaySinh),
        Phai,
        DiaCHi: readText(body.DiaCHi, "DiaCHi", 255),
        DienThoai,
    };
}

module.exports = { readerFields, readerProjection, checkBody, extractReaderProfile };
