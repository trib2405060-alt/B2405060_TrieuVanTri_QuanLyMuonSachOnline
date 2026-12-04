const QuyDinhMuonSachService = require("../services/quydinhmuonsach.service");
const MongoDB = require("../utils/mongodb.util");

exports.findAll = async (req, res) => {
    const service = new QuyDinhMuonSachService(MongoDB.getClient());
    res.json(await service.findAll());
};

exports.findCurrent = async (req, res) => {
    const service = new QuyDinhMuonSachService(MongoDB.getClient());
    res.json(await service.findCurrent());
};

exports.findOne = async (req, res) => {
    const service = new QuyDinhMuonSachService(MongoDB.getClient());
    res.json(await service.findOne(req.params.id));
};

exports.publish = async (req, res) => {
    const service = new QuyDinhMuonSachService(MongoDB.getClient());
    res.status(201).json(await service.publish(req.body));
};
