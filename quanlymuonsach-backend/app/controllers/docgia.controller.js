const DocGiaService = require("../services/docgia.service");
const MongoDB = require("../utils/mongodb.util");

exports.findAll = async (req, res) => {
    const service = new DocGiaService(MongoDB.getClient());
    res.json(await service.findAll(req.query));
};

exports.findOne = async (req, res) => {
    const service = new DocGiaService(MongoDB.getClient());
    res.json(await service.findOne(req.params.id));
};

exports.update = async (req, res) => {
    const service = new DocGiaService(MongoDB.getClient());
    res.json(await service.update(req.params.id, req.body));
};
