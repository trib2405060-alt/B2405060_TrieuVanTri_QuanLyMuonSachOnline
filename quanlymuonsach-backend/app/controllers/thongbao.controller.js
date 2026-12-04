const ThongBaoService = require("../services/thongbao.service");
const MongoDB = require("../utils/mongodb.util");
const ApiError = require("../api-error");
const { checkFields } = require("../utils/catalog.util");

function checkEmptyBody(req) {
    if (req.body !== undefined) return checkFields(req.body, []);
    if (Number(req.get("Content-Length")) > 0 || req.get("Transfer-Encoding")) {
        throw new ApiError(400, "Body phải dùng application/json.");
    }
}

exports.findAll = async (req, res) => {
    const service = new ThongBaoService(MongoDB.getClient());
    res.json(await service.findAll(req.user.MaTaiKhoan, req.query));
};

exports.countUnread = async (req, res) => {
    const service = new ThongBaoService(MongoDB.getClient());
    res.json({ SoChuaDoc: await service.countUnread(req.user.MaTaiKhoan) });
};

exports.findOne = async (req, res) => {
    const service = new ThongBaoService(MongoDB.getClient());
    res.json(await service.findOne(req.user.MaTaiKhoan, req.params.id));
};

exports.markRead = async (req, res) => {
    checkEmptyBody(req);
    const service = new ThongBaoService(MongoDB.getClient());
    res.json(await service.markRead(req.user.MaTaiKhoan, req.params.id));
};

exports.markAllRead = async (req, res) => {
    checkEmptyBody(req);
    const service = new ThongBaoService(MongoDB.getClient());
    res.json({ SoDaDanhDau: await service.markAllRead(req.user.MaTaiKhoan) });
};
