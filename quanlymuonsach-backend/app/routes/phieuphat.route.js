const express = require("express");
const phieuPhat = require("../controllers/phieuphat.controller");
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

router.route("/quan-ly").get(managerOnly, phieuPhat.findAll);
router.route("/quan-ly/:id").get(managerOnly, phieuPhat.findOne);
router.route("/quan-ly/:id/xu-ly").patch(managerOnly, phieuPhat.resolve);
router.route("/").get(readerOnly, phieuPhat.findAll);
router.route("/:id").get(readerOnly, phieuPhat.findOne);

module.exports = router;
