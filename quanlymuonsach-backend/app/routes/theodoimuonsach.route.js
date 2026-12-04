const express = require("express");
const luotMuon = require("../controllers/theodoimuonsach.controller");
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

router.route("/quan-ly").get(managerOnly, luotMuon.findAll);
router.route("/quan-ly/:id").get(managerOnly, luotMuon.findOne);
router.route("/quan-ly/:id/tra-sach").patch(managerOnly, luotMuon.returnBook);
router.route("/quan-ly/:id/mat-sach").patch(managerOnly, luotMuon.reportLost);
router.route("/").get(readerOnly, luotMuon.findAll);
router.route("/:id").get(readerOnly, luotMuon.findOne);

module.exports = router;
