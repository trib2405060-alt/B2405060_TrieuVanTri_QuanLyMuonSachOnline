const express = require("express");
const taiKhoan = require("../controllers/taikhoan.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

const router = express.Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.use(authenticate, authorize("ADMIN"));
router.route("/").get(taiKhoan.findAll).post(taiKhoan.create);
router.route("/:id").get(taiKhoan.findOne).put(taiKhoan.update);
router.patch("/:id/khoa", taiKhoan.lock);
router.patch("/:id/mo-khoa", taiKhoan.unlock);

module.exports = router;
