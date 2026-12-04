const express = require("express");
const catalog = require("../controllers/nhaxuatban.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

const router = express.Router();
const managerOnly = [authenticate, authorize("QUAN_LY")];

router.route("/")
    .get(catalog.findAll)
    .post(managerOnly, catalog.create);

router.route("/:id")
    .get(catalog.findOne)
    .put(managerOnly, catalog.update)
    .delete(managerOnly, catalog.delete);

module.exports = router;
