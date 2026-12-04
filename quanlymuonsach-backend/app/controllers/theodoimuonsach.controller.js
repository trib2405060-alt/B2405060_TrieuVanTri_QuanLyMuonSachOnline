const TheoDoiMuonSachService = require("../services/theodoimuonsach.service");
const MongoDB = require("../utils/mongodb.util");
const ApiError = require("../api-error");

exports.findAll = async (req, res) => {
    const service = new TheoDoiMuonSachService(MongoDB.getClient());
    res.json(await service.findAll(req.user, req.query));
};

exports.findOne = async (req, res) => {
    const service = new TheoDoiMuonSachService(MongoDB.getClient());
    res.json(await service.findOne(req.user, req.params.id));
};

exports.returnBook = async (req, res) => {
    const service = new TheoDoiMuonSachService(MongoDB.getClient());
    res.json(await service.returnBook(req.user, req.params.id, req.body));
};

exports.reportLost = async (req, res) => {
    const hasBody = Number(req.get("Content-Length")) > 0 || req.get("Transfer-Encoding");
    if (hasBody && req.body === undefined) throw new ApiError(400, "Body phải dùng application/json.");
    const service = new TheoDoiMuonSachService(MongoDB.getClient());
    res.json(await service.reportLost(req.user, req.params.id, req.body));
};
