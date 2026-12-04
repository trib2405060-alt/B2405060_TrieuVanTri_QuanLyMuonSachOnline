const { isDeepStrictEqual } = require("node:util");
const MongoDB = require("../app/utils/mongodb.util");
const { schemas } = require("./db-schema");

function normalizeCollation(collation) {
    if (!collation || collation.locale === "simple") return null;
    const { version, ...options } = collation;
    return {
        caseLevel: false,
        caseFirst: "off",
        strength: 3,
        numericOrdering: false,
        alternate: "non-ignorable",
        maxVariable: "punct",
        // MongoDB expands the omitted ICU defaults in listIndexes().
        normalization: collation.locale === "vi",
        backwards: false,
        ...options,
    };
}

function normalizeIndex(specification) {
    const {
        name, key, v, ns, background, collation, unique, sparse, hidden,
        weights, default_language, language_override, textIndexVersion, ...options
    } = specification;
    const keys = Object.entries(key);
    const textKeys = keys.filter(([field, kind]) => field !== "_fts" && kind === "text");
    const textWeights = weights ?? (textKeys.length ? Object.fromEntries(textKeys.map(([field]) => [field, 1])) : null);

    return {
        keys: textWeights ? keys.filter(([field, kind]) => field !== "_fts" && field !== "_ftsx" && kind !== "text") : keys,
        collation: normalizeCollation(collation),
        unique: unique ?? false,
        sparse: sparse ?? false,
        hidden: hidden ?? false,
        text: textWeights && {
            weights: textWeights,
            defaultLanguage: default_language ?? "english",
            languageOverride: language_override ?? "language",
            version: textIndexVersion ?? 3,
        },
        options,
    };
}

function inspectIndexes(collectionName, expected, existing, result) {
    const recognized = new Set(["_id_"]);
    const required = [];

    for (const spec of expected) {
        const sameName = existing.find((index) => index.name === spec.name);
        const normalized = normalizeIndex(spec);
        if (sameName) {
            recognized.add(sameName.name);
            if (!isDeepStrictEqual(normalizeIndex(sameName), normalized)) {
                result.conflicts.push(`${collectionName}.${spec.name}: khóa hoặc tùy chọn index khác thiết kế.`);
            }
            continue;
        }

        const equivalent = existing.find((index) => isDeepStrictEqual(normalizeIndex(index), normalized));
        if (equivalent) {
            recognized.add(equivalent.name);
            result.notices.push(`${collectionName}.${equivalent.name}: tương đương ${spec.name}, giữ tên hiện có.`);
        } else {
            required.push(spec);
        }
    }

    for (const index of existing) {
        if (!recognized.has(index.name)) {
            result.notices.push(`${collectionName}.${index.name}: index ngoài danh sách thiết kế, giữ nguyên.`);
        }
    }

    if (required.length) result.missingIndexes.push({ collectionName, indexes: required });
}

async function inspectSchema(db) {
    const result = { newCollections: [], missingIndexes: [], conflicts: [], notices: [] };
    const collections = await db.listCollections({}, { nameOnly: false }).toArray();
    const collectionByName = new Map(collections.map((collection) => [collection.name, collection]));

    for (const [name, { validator, indexes }] of Object.entries(schemas)) {
        const existing = collectionByName.get(name);
        if (!existing) {
            result.newCollections.push(name);
            result.missingIndexes.push({ collectionName: name, indexes });
            continue;
        }

        const options = existing.options ?? {};
        if (existing.type !== "collection" || options.capped || options.clusteredIndex || normalizeCollation(options.collation)) {
            result.conflicts.push(`${name}: loại collection, cấu hình lưu trữ hoặc collation mặc định khác thiết kế.`);
            continue;
        }

        if (!isDeepStrictEqual(options.validator, validator)) {
            result.conflicts.push(`${name}: validator hiện có khác thiết kế hoặc chưa được khai báo.`);
        }

        if ((options.validationLevel ?? "strict") !== "strict" || (options.validationAction ?? "error") !== "error") {
            result.conflicts.push(`${name}: yêu cầu validationLevel strict và validationAction error.`);
        }

        const existingIndexes = await db.collection(name).listIndexes().toArray();
        const idIndex = existingIndexes.find((index) => index.name === "_id_");
        if (!idIndex || !isDeepStrictEqual(idIndex.key, { _id: 1 })) {
            result.conflicts.push(`${name}: thiếu index mặc định _id_ hợp lệ.`);
        }
        inspectIndexes(name, indexes, existingIndexes, result);
    }

    for (const name of collectionByName.keys()) {
        if (!Object.hasOwn(schemas, name)) result.notices.push(`${name}: collection ngoài thiết kế, giữ nguyên.`);
    }
    return result;
}

async function initializeDatabase(db) {
    console.log(`Kiểm tra cấu trúc database ${db.databaseName}.`);
    const { newCollections, missingIndexes, conflicts, notices } = await inspectSchema(db);
    for (const notice of notices) console.warn(notice);
    if (conflicts.length) {
        for (const conflict of conflicts) console.error(conflict);
        throw new Error("Cấu trúc hiện tại cần đối chiếu trước khi thực hiện thay đổi.");
    }

    for (const [name, { validator, indexes }] of Object.entries(schemas)) {
        if (newCollections.includes(name)) {
            await db.createCollection(name, { validator, validationLevel: "strict", validationAction: "error" });
            console.log(`Đã tạo ${name} với validator.`);
        } else {
            console.log(`${name}: validator đã khớp thiết kế.`);
        }

        const missing = missingIndexes.find((entry) => entry.collectionName === name);
        if (missing) {
            console.log(`${name}: tạo index ${missing.indexes.map((index) => index.name).join(", ")}.`);
            const created = await db.collection(name).createIndexes(missing.indexes);
            console.log(`${name}: đã tạo ${created.length} index.`);
        } else {
            console.log(`${name}: đã có đủ ${indexes.length} index theo thiết kế.`);
        }
    }
    console.log(`Đã kiểm tra đủ ${Object.keys(schemas).length} collection.`);
}

async function main() {
    try {
        const { db: config } = require("../app/config");
        const db = await MongoDB.connect(config.uri, config.name);
        await initializeDatabase(db);
    } finally {
        await MongoDB.close();
    }
}

if (require.main === module) {
    main().catch((error) => {
        const detail = error.code !== undefined ? `${error.name} (${error.codeName ?? error.code})` : error.message;
        console.error(`Khởi tạo database thất bại. ${detail}`);
        process.exitCode = 1;
    });
}

module.exports = { inspectSchema, initializeDatabase };
