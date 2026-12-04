const express = require("express");
const quyDinh = require("../controllers/quydinhmuonsach.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

const router = express.Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.use(authenticate, authorize("ADMIN"));
router.route("/").get(quyDinh.findAll).post(quyDinh.publish);
router.get("/hien-hanh", quyDinh.findCurrent);
router.get("/:id", quyDinh.findOne);

module.exports = router;
