const express = require("express");
const thongBao = require("../controllers/thongbao.controller");
const { authenticate } = require("../middlewares/auth.middleware");

const router = express.Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.use(authenticate);
router.get("/", thongBao.findAll);
router.get("/dem-chua-doc", thongBao.countUnread);
router.get("/:id", thongBao.findOne);
router.patch("/doc-tat-ca", thongBao.markAllRead);
router.patch("/:id/da-doc", thongBao.markRead);

module.exports = router;
