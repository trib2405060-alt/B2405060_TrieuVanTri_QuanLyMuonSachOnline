const TheLoaiService = require("../services/theloai.service");
const MongoDB = require("../utils/mongodb.util");

exports.findAll = async (req, res) => {
    const service = new TheLoaiService(MongoDB.getClient());
    res.json(await service.find(req.query.name));
};

exports.findOne = async (req, res) => {
    const service = new TheLoaiService(MongoDB.getClient());
    res.json(await service.findById(req.params.id));
};

exports.create = async (req, res) => {
    const service = new TheLoaiService(MongoDB.getClient());
    const document = await service.create(req.body);
    res.status(201).json(document);
};

exports.update = async (req, res) => {
    const service = new TheLoaiService(MongoDB.getClient());
    res.json(await service.update(req.params.id, req.body));
};

exports.delete = async (req, res) => {
    const service = new TheLoaiService(MongoDB.getClient());
    await service.delete(req.params.id);
    res.json({ message: "Đã xóa thể loại." });
};
