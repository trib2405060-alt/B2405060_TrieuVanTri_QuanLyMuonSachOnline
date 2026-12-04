const { isDeepStrictEqual } = require("node:util");
const bcrypt = require("bcrypt");
const { BSON, MongoServerError } = require("mongodb");
const config = require("../app/config");
const MongoDB = require("../app/utils/mongodb.util");
const { inspectSchema } = require("./init-db");
const { buildSeedData, policyCode } = require("./seed-data");

const profileCollections = new Set(["docgia", "nhanvien"]);

function initialPolicyDate(now) {
    const formatter = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    });
    const parts = formatter.formatToParts(now).filter(({ type }) => type !== "literal");
    const { year, month, day } = Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
    return new Date(Date.UTC(year, month - 1, day - 60));
}

async function inspectSeed(db, seedData) {
    const entries = [];
    let existingCount = 0;

    for (const [name, { key, documents }] of Object.entries(seedData)) {
        const collection = db.collection(name);
        existingCount += await collection.countDocuments();
        const existing = await collection.find({ [key]: { $in: documents.map((doc) => doc[key]) } }, {
            promoteValues: false,
        }).toArray();
        const byKey = new Map(existing.map((doc) => [doc[key], doc]));

        for (const document of documents) {
            entries.push({ name, key, document, existing: byKey.get(document[key]) });
        }
    }

    return { entries, existingCount };
}

async function checkResume(entries, existingCount, matchedCount, password) {
    if (existingCount !== matchedCount) {
        throw new Error("Có dữ liệu ngoài bộ seed. Hãy đối chiếu dữ liệu trước khi chạy tiếp.");
    }

    // Khi mất điện hoặc ngắt tiến trình, các lần insert đã thành công tạo thành một tiền tố.
    for (const [position, { name, key, document, existing }] of entries.entries()) {
        if (Boolean(existing) !== (position < matchedCount)) {
            throw new Error("Dữ liệu hiện có không theo thứ tự của một lần seed bị gián đoạn.");
        }
        if (!existing) continue;

        const { _id, Password, ...stored } = existing;
        const sameData = isDeepStrictEqual(BSON.EJSON.serialize(stored), BSON.EJSON.serialize(document));
        const samePassword = !profileCollections.has(name) || (
            typeof Password === "string" && await bcrypt.compare(password, Password)
        );
        if (!sameData || !samePassword) {
            throw new Error(`Dữ liệu seed tại ${name}.${key}=${document[key]} đã khác, dừng khôi phục.`);
        }
    }
}

async function seedDatabase(db, { resume, password }) {
    const { newCollections, missingIndexes, conflicts } = await inspectSchema(db);
    if (newCollections.length || missingIndexes.length || conflicts.length) {
        throw new Error("Cấu trúc database chưa khớp. Chạy npm run db:init và xem các khác biệt trước khi seed.");
    }

    const policy = await db.collection("quydinhmuonsach").findOne({ MaQuyDinh: policyCode });
    const seedData = buildSeedData(policy?.NgayApDung ?? initialPolicyDate(new Date()));
    const { entries, existingCount } = await inspectSeed(db, seedData);
    const matchedCount = entries.filter(({ existing }) => existing).length;

    if (matchedCount === entries.length) {
        console.log(`Đã có đủ ${matchedCount} mã của bộ seed. Bỏ qua thao tác ghi.`);
        return;
    }

    if (existingCount && !resume) {
        throw new Error("Database đã có dữ liệu và bộ seed chưa đủ. Chỉ dùng --resume nếu lần seed trước bị ngắt.");
    }
    if (!password || Buffer.byteLength(password, "utf8") > 72) {
        throw new Error("Cần đặt SEED_PASSWORD từ 1 đến 72 byte UTF-8 trước khi chèn dữ liệu mẫu.");
    }
    if (existingCount) {
        await checkResume(entries, existingCount, matchedCount, password);
    }

    const insertedByCollection = {};
    for (const { name, document } of entries.slice(matchedCount)) {
        const seedDocument = { ...document };
        if (profileCollections.has(name)) {
            seedDocument.Password = await bcrypt.hash(password, 12);
        }
        await db.collection(name).insertOne(seedDocument);
        insertedByCollection[name] = (insertedByCollection[name] ?? 0) + 1;
    }

    for (const [name, count] of Object.entries(insertedByCollection)) {
        console.log(`${name}: thêm ${count} document.`);
    }
    console.log(`Seed hoàn tất (${entries.length} mã dự kiến, ${matchedCount} đã có).`);
}

async function main() {
    try {
        if (process.env.NODE_ENV === "production") {
            throw new Error("Seed chỉ dùng trong môi trường phát triển hoặc kiểm thử.");
        }

        const [argument, ...extraArguments] = process.argv.slice(2);
        if ((argument && argument !== "--resume") || extraArguments.length) {
            throw new Error("Cách chạy: npm run db:seed hoặc npm run db:seed -- --resume.");
        }

        const db = await MongoDB.connect(config.db.uri, config.db.name);
        console.log(`Kiểm tra dữ liệu mẫu trên database ${db.databaseName}.`);
        await seedDatabase(db, { resume: argument === "--resume", password: process.env.SEED_PASSWORD });
    } catch (error) {
        const message = error instanceof MongoServerError
            ? `MongoDB trả lỗi ${error.codeName ?? error.code ?? "ghi dữ liệu"}.`
            : error.message;
        console.error(`Seed thất bại. ${message}`);
        process.exitCode = 1;
    } finally {
        await MongoDB.close().catch(() => {
            console.error("Không thể đóng kết nối MongoDB sau khi seed.");
            process.exitCode = 1;
        });
    }
}

if (require.main === module) {
    void main();
}
