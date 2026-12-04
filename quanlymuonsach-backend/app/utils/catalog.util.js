const { Long } = require("mongodb");
const ApiError = require("../api-error");

const vietnameseNames = { locale: "vi", strength: 2 };

function checkFields(body, fields) {
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).some((field) => !fields.includes(field))) {
        throw new ApiError(400, "Dữ liệu chứa trường không được phép hoặc không phải JSON object.");
    }
}

function readText(value, field, maximum = Infinity) {
    if (typeof value !== "string" || !value.trim()) {
        throw new ApiError(400, field + " phải là chuỗi không rỗng.");
    }
    const text = value.trim().normalize("NFC");
    if ([...text].length > maximum) {
        throw new ApiError(400, field + " được tối đa " + maximum + " ký tự.");
    }
    return text;
}

function readCode(value, field) {
    if (typeof value !== "string" || !value.trim() || [...value.trim()].length > 10) {
        throw new ApiError(400, field + " phải có từ 1 đến 10 ký tự.");
    }
    return value.trim();
}

function searchText(value, field, maximum) {
    const literal = readText(value, field, maximum).replace(/[.*+?^{}$()|[\]\\]/g, "\\$&");
    return { $regex: literal, $options: "i" };
}

function updateFields(data, optionalFields) {
    const unset = {};
    for (const field of optionalFields) {
        if (!Object.hasOwn(data, field)) unset[field] = "";
    }
    const update = { $set: data };
    if (Object.keys(unset).length) update.$unset = unset;
    return update;
}

async function saveUnique(work, message) {
    try {
        return await work();
    } catch (error) {
        if (error.code === 11000) throw new ApiError(409, message);
        throw error;
    }
}

function lockDocument(collection, filter, session) {
    // Ghi thật trước khi kiểm tra các document liên quan.
    return collection.findOneAndUpdate(filter, { $inc: { _rev: Long.ONE } }, { session });
}

async function deleteUnreferenced(client, collection, filter, references, message) {
    await client.withSession((session) => session.withTransaction(async () => {
        if (!await lockDocument(collection, filter, session)) {
            throw new ApiError(404, "Không tìm thấy dữ liệu.");
        }
        for (const reference of references) {
            if (await reference.findOne(filter, { session, projection: { _id: 1 } })) {
                throw new ApiError(409, message);
            }
        }
        await collection.deleteOne(filter, { session });
    }));
}

module.exports = { vietnameseNames, checkFields, readText, readCode, searchText,
    updateFields, saveUnique, lockDocument, deleteUnreferenced };
