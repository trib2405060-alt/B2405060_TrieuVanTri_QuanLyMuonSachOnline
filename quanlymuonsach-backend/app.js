const express = require("express");
const cors = require("cors");
const { MongoNetworkError, MongoServerSelectionError, MongoNotConnectedError, MongoTopologyClosedError } = require("mongodb");
const ApiError = require("./app/api-error");
const MongoDB = require("./app/utils/mongodb.util");
const authRouter = require("./app/routes/auth.route");
const nhaxuatbanRouter = require("./app/routes/nhaxuatban.route");
const theloaiRouter = require("./app/routes/theloai.route");
const sachRouter = require("./app/routes/sach.route");
const yeuCauMuonSachRouter = require("./app/routes/yeucaumuonsach.route");
const theoDoiMuonSachRouter = require("./app/routes/theodoimuonsach.route");
const phieuPhatRouter = require("./app/routes/phieuphat.route");
const docGiaRouter = require("./app/routes/docgia.route");
const taiKhoanRouter = require("./app/routes/taikhoan.route");
const quyDinhMuonSachRouter = require("./app/routes/quydinhmuonsach.route");
const thongBaoRouter = require("./app/routes/thongbao.route");

const app = express();

if (process.env.NODE_ENV !== "production") {
    app.use(cors());
}
app.use(express.json());

app.get("/", (req, res) => {
    res.json({ message: "Backend quản lý mượn trả sách đang hoạt động." });
});

app.get("/api/health", async (req, res, next) => {
    try {
        const database = MongoDB.getDatabase();
        await database.command({ ping: 1 }, { timeoutMS: 3000 });
    } catch {
        return next(new ApiError(503, "MongoDB chưa sẵn sàng."));
    }

    return res.json({ status: "ok", database: "connected" });
});

app.use("/api/auth", authRouter);
app.use("/api/nhaxuatban", nhaxuatbanRouter);
app.use("/api/theloai", theloaiRouter);
app.use("/api/sach", sachRouter);
app.use("/api/yeucaumuonsach", yeuCauMuonSachRouter);
app.use("/api/theodoimuonsach", theoDoiMuonSachRouter);
app.use("/api/phieuphat", phieuPhatRouter);
app.use("/api/docgia", docGiaRouter);
app.use("/api/taikhoan", taiKhoanRouter);
app.use("/api/quydinhmuonsach", quyDinhMuonSachRouter);
app.use("/api/thongbao", thongBaoRouter);

app.use((req, res, next) => {
    next(new ApiError(404, "Không tìm thấy tài nguyên."));
});

app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    if (error instanceof ApiError) {
        return res.status(error.statusCode).json({ message: error.message });
    }

    if (error instanceof MongoNetworkError || error instanceof MongoServerSelectionError ||
        error instanceof MongoNotConnectedError || error instanceof MongoTopologyClosedError) {
        return res.status(503).json({ message: "MongoDB chưa sẵn sàng." });
    }

    if (error.type === "entity.parse.failed") {
        return res.status(400).json({ message: "Dữ liệu JSON không hợp lệ." });
    }

    if (error.type === "entity.too.large") {
        return res.status(413).json({ message: "Dữ liệu gửi lên quá lớn." });
    }

    return res.status(500).json({ message: "Lỗi máy chủ nội bộ." });
});

module.exports = app;
