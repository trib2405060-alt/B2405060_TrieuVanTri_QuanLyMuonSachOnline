const express = require("express");
const docGia = require("../controllers/docgia.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

const router = express.Router();

router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.use(authenticate, authorize("QUAN_LY"));
router.route("/").get(docGia.findAll);
router.route("/:id").get(docGia.findOne).put(docGia.update);

module.exports = router;
