const YeuCauMuonSachService = require("../services/yeucaumuonsach.service");
const MongoDB = require("../utils/mongodb.util");

exports.create = async (req, res) => {
    const service = new YeuCauMuonSachService(MongoDB.getClient());
    res.status(201).json(await service.create(req.user, req.body));
};

exports.findAll = async (req, res) => {
    const service = new YeuCauMuonSachService(MongoDB.getClient());
    res.json(await service.findAll(req.user.MaDocGia, req.query));
};

exports.findOne = async (req, res) => {
    const service = new YeuCauMuonSachService(MongoDB.getClient());
    res.json(await service.findOne(req.user.MaDocGia, req.params.id));
};

exports.cancel = async (req, res) => {
    const service = new YeuCauMuonSachService(MongoDB.getClient());
    res.json(await service.cancel(req.user, req.params.id, req.body));
};

exports.findAllForManager = async (req, res) => {
    const service = new YeuCauMuonSachService(MongoDB.getClient());
    res.json(await service.findAllForManager(req.query));
};

exports.findOneForManager = async (req, res) => {
    const service = new YeuCauMuonSachService(MongoDB.getClient());
    res.json(await service.findOneForManager(req.params.id));
};

exports.approve = async (req, res) => {
    const service = new YeuCauMuonSachService(MongoDB.getClient());
    res.json(await service.approve(req.user, req.params.id, req.body));
};

exports.reject = async (req, res) => {
    const service = new YeuCauMuonSachService(MongoDB.getClient());
    res.json(await service.reject(req.user, req.params.id, req.body));
};
