const express = require("express");
const auth = require("../controllers/auth.controller");
const { authenticate } = require("../middlewares/auth.middleware");

const router = express.Router();

router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});

router.route("/register").post(auth.register);
router.route("/login").post(auth.login);
router.route("/logout").post(authenticate, auth.logout);
router.route("/me").get(authenticate, auth.me);

module.exports = router;
