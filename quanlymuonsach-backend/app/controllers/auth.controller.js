const AuthService = require("../services/auth.service");
const MongoDB = require("../utils/mongodb.util");

exports.register = async (req, res) => {
    const service = new AuthService(MongoDB.getClient());
    const user = await service.register(req.body);
    res.status(201).json({ user });
};

exports.login = async (req, res) => {
    const service = new AuthService(MongoDB.getClient());
    res.json(await service.login(req.body));
};

exports.me = (req, res) => {
    res.json({ user: req.user });
};

exports.logout = (req, res) => {
    res.json({ message: "Đã xác nhận đăng xuất." });
};
