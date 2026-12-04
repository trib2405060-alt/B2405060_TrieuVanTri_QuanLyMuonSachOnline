const express = require("express");
const yeuCau = require("../controllers/yeucaumuonsach.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

const router = express.Router();

router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.use(authenticate);
const readerOnly = authorize("DOC_GIA");
const managerOnly = authorize("QUAN_LY");

router.route("/quan-ly").get(managerOnly, yeuCau.findAllForManager);
router.route("/quan-ly/:id").get(managerOnly, yeuCau.findOneForManager);
router.route("/quan-ly/:id/chap-nhan").patch(managerOnly, yeuCau.approve);
router.route("/quan-ly/:id/tu-choi").patch(managerOnly, yeuCau.reject);

router.route("/").get(readerOnly, yeuCau.findAll).post(readerOnly, yeuCau.create);
router.route("/:id").get(readerOnly, yeuCau.findOne);
router.route("/:id/huy").patch(readerOnly, yeuCau.cancel);

module.exports = router;
