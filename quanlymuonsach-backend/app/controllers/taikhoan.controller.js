const TaiKhoanService = require("../services/taikhoan.service");
const MongoDB = require("../utils/mongodb.util");
const ApiError = require("../api-error");

exports.findAll = async (req, res) => {
    const service = new TaiKhoanService(MongoDB.getClient());
    res.json(await service.findAll(req.query));
};

exports.findOne = async (req, res) => {
    const service = new TaiKhoanService(MongoDB.getClient());
    res.json(await service.findOne(req.params.id));
};

exports.create = async (req, res) => {
    const service = new TaiKhoanService(MongoDB.getClient());
    res.status(201).json(await service.create(req.body));
};

exports.update = async (req, res) => {
    const service = new TaiKhoanService(MongoDB.getClient());
    res.json(await service.update(req.params.id, req.body));
};

function changeStatus(status) {
    return async (req, res) => {
        const hasBody = Number(req.get("Content-Length")) > 0 || req.get("Transfer-Encoding");
        if (hasBody && req.body === undefined) throw new ApiError(400, "Body phải dùng application/json.");
        const service = new TaiKhoanService(MongoDB.getClient());
        res.json(await service.setStatus(req.params.id, req.user, req.body, status));
    };
}

exports.lock = changeStatus("BI_KHOA");
exports.unlock = changeStatus("HOAT_DONG");
