const path = require("node:path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

const port = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT phải là số nguyên từ 1 đến 65535.");
}

function parseJwtDuration(value) {
    const match = /^([1-9]\d*)([smhd])?$/.exec(value);
    if (!match || match[0] !== value) return undefined;
    const units = { s: 1, m: 60, h: 3600, d: 86400 };
    return Number(match[1]) * units[match[2] ?? "s"];
}

const jwt = {
    secret: process.env.JWT_SECRET,
    expiresIn: parseJwtDuration(process.env.JWT_EXPIRES_IN ?? "2h"),
    issuer: "quanlymuonsach",
    audience: "quanlymuonsach-api",
};

function validateJwt() {
    if (!jwt.secret?.trim() || Buffer.byteLength(jwt.secret, "utf8") < 32) {
        throw new Error("JWT_SECRET phải chứa ít nhất 32 byte UTF-8.");
    }
    if (!Number.isSafeInteger(jwt.expiresIn) ||
        !Number.isSafeInteger(Math.floor(Date.now() / 1000) + jwt.expiresIn)) {
        throw new Error("JWT_EXPIRES_IN phải là thời lượng dương hợp lệ, ví dụ 2h.");
    }
}

module.exports = {
    app: { port },
    db: {
        uri: process.env.MONGODB_URI ?? "mongodb://localhost:27018/?replicaSet=libraryRS",
        name: process.env.MONGODB_DB ?? "quanlymuonsach",
    },
    jwt,
    validateJwt,
};
