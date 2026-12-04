const jwt = require("jsonwebtoken");
const config = require("../config");
const ApiError = require("../api-error");
const AuthService = require("../services/auth.service");
const MongoDB = require("../utils/mongodb.util");

async function authenticate(req, res, next) {
    const match = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(req.get("Authorization") ?? "");
    if (!match) throw new ApiError(401, "Cần Authorization: Bearer token hợp lệ.");

    let claims;
    try {
        claims = jwt.verify(match[1], config.jwt.secret, {
            algorithms: ["HS256"], issuer: config.jwt.issuer, audience: config.jwt.audience,
        });
    } catch (error) {
        if (error instanceof jwt.TokenExpiredError) throw new ApiError(401, "Token đã hết hạn.");
        if (error instanceof jwt.JsonWebTokenError) throw new ApiError(401, "Token không hợp lệ.");
        throw error;
    }

    const now = Math.floor(Date.now() / 1000);
    if (!claims || typeof claims !== "object" || typeof claims.sub !== "string" ||
        !/\S/.test(claims.sub) || [...claims.sub].length > 10 ||
        !Number.isSafeInteger(claims.iat) || !Number.isSafeInteger(claims.exp) ||
        claims.iat <= 0 || claims.iat > now || claims.exp <= claims.iat) {
        throw new ApiError(401, "Token thiếu thông tin phiên đăng nhập hợp lệ.");
    }

    const service = new AuthService(MongoDB.getClient());
    req.user = await service.getAuthenticatedUser(claims.sub);
    next();
}

module.exports = { authenticate };
