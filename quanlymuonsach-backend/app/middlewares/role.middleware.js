const ApiError = require("../api-error");

function authorize(...roles) {
    return (req, res, next) => {
        if (!req.user) return next(new ApiError(401, "Bạn cần đăng nhập."));
        if (!roles.includes(req.user.VaiTro)) return next(new ApiError(403, "Bạn không có quyền truy cập."));
        return next();
    };
}

module.exports = { authorize };
