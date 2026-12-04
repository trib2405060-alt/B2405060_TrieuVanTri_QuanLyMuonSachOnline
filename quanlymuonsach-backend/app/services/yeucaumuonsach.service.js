const { randomBytes } = require("node:crypto");
const config = require("../config");
const ApiError = require("../api-error");
const { checkFields, readCode, readText, searchText, lockDocument } = require("../utils/catalog.util");
const { libraryDay } = require("../utils/library-date.util");
const { transactionOptions, lockBorrowAccounts } = require("../utils/borrow.util");

const statuses = ["CHO_DUYET", "CHAP_NHAN", "TU_CHOI", "DA_HUY"];
const projection = {
    _id: 0, MaYeuCau: 1, MaDocGia: 1, MaSach: 1, TrangThai: 1,
    NgayDangKy: 1, NgayHuy: 1, NgayXuLy: 1, LyDoTuChoi: 1, MSNVXetDuyet: 1,
};
function readStatus(value) {
    if (!statuses.includes(value)) throw new ApiError(400, "Trạng thái yêu cầu không hợp lệ.");
    return value;
}

class YeuCauMuonSachService {
    constructor(client) {
        this.client = client;
        const db = client.db(config.db.name);
        this.accounts = db.collection("taikhoan");
        this.readers = db.collection("docgia");
        this.books = db.collection("sach");
        this.requests = db.collection("yeucaumuonsach");
        this.loans = db.collection("theodoimuonsach");
        this.policies = db.collection("quydinhmuonsach");
        this.notifications = db.collection("thongbao");
    }

    async lockReaderAccount(user, session) {
        const filter = {
            MaTaiKhoan: user.MaTaiKhoan,
            MaDocGia: user.MaDocGia,
            VaiTro: "DOC_GIA",
            TrangThai: "HOAT_DONG",
        };
        if (!await lockDocument(this.accounts, filter, session)) {
            throw new ApiError(403, "Tài khoản không có quyền gửi hoặc hủy yêu cầu.");
        }
    }

    async checkLoanLimit(MaDocGia, day, session, message = "Bạn đã đạt giới hạn số sách đang mượn.") {
        const policy = await this.policies.findOne({
            NgayApDung: { $lte: day },
            $or: [{ NgayKetThuc: { $exists: false } }, { NgayKetThuc: { $gt: day } }],
        }, {
            session, sort: { NgayApDung: -1 },
            projection: { _id: 0, MaQuyDinh: 1, SoSachMuonToiDa: 1, SoNgayMuonToiDa: 1 },
        });
        if (!policy) {
            throw new ApiError(409, "Chưa có quy định mượn sách có hiệu lực.");
        }

        const activeCount = await this.loans.countDocuments({ MaDocGia, TrangThai: "DANG_MUON" }, { session });
        if (activeCount >= policy.SoSachMuonToiDa) {
            throw new ApiError(409, message);
        }
        return policy;
    }

    async create(user, body) {
        checkFields(body, ["MaSach"]);
        const MaSach = readCode(body.MaSach, "MaSach");
        const { MaDocGia } = user;
        const NgayDangKy = new Date();

        return this.client.withSession(async (session) => {
            for (let attempt = 0; attempt < 3; attempt++) {
                const MaYeuCau = "YC" + randomBytes(4).toString("hex").toUpperCase();
                const request = { MaYeuCau, MaDocGia, MaSach, NgayDangKy, TrangThai: "CHO_DUYET" };
                try {
                    await session.withTransaction(async () => {
                        // Ghi _rev theo thứ tự tài khoản rồi sách trước khi kiểm tra tham chiếu và hạn mức.
                        await this.lockReaderAccount(user, session);
                        const book = await lockDocument(this.books, { MaSach }, session);
                        if (!book) throw new ApiError(404, "Không tìm thấy sách.");
                        if (book.SoQuyenCon <= 0) throw new ApiError(409, "Sách hiện không còn quyển để mượn.");

                        if (await this.requests.findOne({ MaDocGia, MaSach, TrangThai: "CHO_DUYET" }, { session })) {
                            throw new ApiError(409, "Bạn đã có yêu cầu chờ duyệt cho sách này.");
                        }
                        if (await this.loans.findOne({ MaDocGia, MaSach, TrangThai: "DANG_MUON" }, { session })) {
                            throw new ApiError(409, "Bạn đang mượn sách này.");
                        }
                        await this.checkLoanLimit(MaDocGia, libraryDay(NgayDangKy), session);
                        await this.requests.insertOne({ ...request }, { session });
                    }, transactionOptions);
                    return request;
                } catch (error) {
                    if (error.code !== 11000) throw error;
                    if (error.keyPattern?.MaDocGia && error.keyPattern?.MaSach) {
                        throw new ApiError(409, "Bạn đã có yêu cầu chờ duyệt cho sách này.");
                    }
                    if (!error.keyPattern?.MaYeuCau) throw error;
                }
            }
            throw new ApiError(500, "Không thể cấp mã yêu cầu. Vui lòng thử lại.");
        });
    }

    findAll(MaDocGia, query) {
        checkFields(query, ["TrangThai"]);
        const filter = { MaDocGia };
        if (query.TrangThai !== undefined) {
            filter.TrangThai = readStatus(query.TrangThai);
        }
        return this.requests.find(filter, { projection }).sort({ NgayDangKy: -1, MaYeuCau: 1 }).toArray();
    }

    async findOne(MaDocGia, id) {
        const MaYeuCau = readCode(id, "MaYeuCau");
        const request = await this.requests.findOne({ MaYeuCau, MaDocGia }, { projection });
        if (!request) throw new ApiError(404, "Không tìm thấy yêu cầu mượn sách.");
        return request;
    }

    cancel(user, id, body) {
        if (body !== undefined) checkFields(body, []);
        const MaYeuCau = readCode(id, "MaYeuCau");
        const filter = { MaYeuCau, MaDocGia: user.MaDocGia };
        const NgayHuy = new Date();
        return this.client.withSession((session) => session.withTransaction(async () => {
            await this.lockReaderAccount(user, session);
            const canceled = await this.requests.findOneAndUpdate(
                { ...filter, TrangThai: "CHO_DUYET" },
                { $set: { TrangThai: "DA_HUY", NgayHuy } },
                { session, projection, returnDocument: "after" },
            );
            if (canceled) return canceled;

            const request = await this.requests.findOne(filter, { session, projection });
            if (!request) throw new ApiError(404, "Không tìm thấy yêu cầu mượn sách.");
            if (request.TrangThai === "DA_HUY") return request;
            throw new ApiError(409, "Chỉ được hủy yêu cầu đang chờ duyệt.");
        }, transactionOptions));
    }

    async findAllForManager(query) {
        checkFields(query, ["TrangThai", "q"]);
        const filter = {};
        if (query.TrangThai !== undefined) filter.TrangThai = readStatus(query.TrangThai);
        if (query.q !== undefined) {
            const search = searchText(query.q, "q", 255);
            const [bookCodes, readerCodes] = await Promise.all([
                this.books.distinct("MaSach", { TenSach: search }),
                this.readers.distinct("MaDocGia", {
                    $expr: { $regexMatch: {
                        input: { $concat: ["$HoLot", " ", "$Ten"] },
                        regex: search.$regex, options: search.$options,
                    } },
                }),
            ]);
            filter.$or = [
                { MaYeuCau: search }, { MaDocGia: search }, { MaSach: search },
                { MaSach: { $in: bookCodes } }, { MaDocGia: { $in: readerCodes } },
            ];
        }
        const requests = await this.requests.find(filter, { projection }).sort({ NgayDangKy: -1, MaYeuCau: 1 }).toArray();
        return this.addReviewInfo(requests);
    }

    async findOneForManager(id) {
        const MaYeuCau = readCode(id, "MaYeuCau");
        const request = await this.requests.findOne({ MaYeuCau }, { projection });
        if (!request) throw new ApiError(404, "Không tìm thấy yêu cầu mượn sách.");
        const [result] = await this.addReviewInfo([request]);
        return result;
    }

    async addReviewInfo(requests) {
        if (!requests.length) return requests;
        const bookCodes = [...new Set(requests.map((request) => request.MaSach))];
        const readerCodes = [...new Set(requests.map((request) => request.MaDocGia))];
        const [books, readers] = await Promise.all([
            this.books.find({ MaSach: { $in: bookCodes } }, {
                projection: { _id: 0, MaSach: 1, TenSach: 1, SoQuyenCon: 1 },
            }).toArray(),
            this.readers.find({ MaDocGia: { $in: readerCodes } }, {
                projection: { _id: 0, MaDocGia: 1, HoLot: 1, Ten: 1 },
            }).toArray(),
        ]);
        const byBook = new Map(books.map((book) => [book.MaSach, book]));
        const byReader = new Map(readers.map((reader) => [reader.MaDocGia, reader]));
        return requests.map((request) => ({
            ...request,
            sach: byBook.get(request.MaSach) ?? null,
            docGia: byReader.get(request.MaDocGia) ?? null,
        }));
    }

    approve(user, id, body) {
        checkFields(body, ["TinhTrangKhiMuon"]);
        const TinhTrangKhiMuon = readText(body.TinhTrangKhiMuon, "TinhTrangKhiMuon", 255);
        return this.review(user, id, { TrangThai: "CHAP_NHAN", TinhTrangKhiMuon });
    }

    reject(user, id, body) {
        checkFields(body, ["LyDoTuChoi"]);
        const LyDoTuChoi = readText(body.LyDoTuChoi, "LyDoTuChoi", 500);
        return this.review(user, id, { TrangThai: "TU_CHOI", LyDoTuChoi });
    }

    async lendBook(request, reader, TinhTrangKhiMuon, NgayMuon, session) {
        const { MaYeuCau, MaDocGia, MaSach } = request;
        if (reader.TrangThai !== "HOAT_DONG") throw new ApiError(409, "Tài khoản độc giả không hoạt động.");
        if (!await this.readers.findOne({ MaDocGia }, { session, projection: { _id: 1 } })) {
            throw new ApiError(409, "Không tìm thấy hồ sơ độc giả.");
        }

        const book = await lockDocument(this.books, { MaSach }, session);
        if (!book) throw new ApiError(404, "Không tìm thấy sách.");
        if (book.SoQuyenCon <= 0) throw new ApiError(409, "Sách hiện không còn quyển để giao.");
        if (await this.loans.findOne({ MaDocGia, MaSach, TrangThai: "DANG_MUON" }, { session })) {
            throw new ApiError(409, "Độc giả đang mượn sách này.");
        }

        const day = libraryDay(NgayMuon);
        const policy = await this.checkLoanLimit(MaDocGia, day, session, "Độc giả đã đạt giới hạn số sách đang mượn.");
        const HanTra = new Date(day);
        HanTra.setUTCDate(HanTra.getUTCDate() + policy.SoNgayMuonToiDa);
        if (!Number.isFinite(HanTra.getTime())) throw new ApiError(409, "Không tính được hạn trả theo quy định hiện hành.");

        const luotMuon = {
            MaYeuCau, MaDocGia, MaSach, NgayMuon, HanTra, TinhTrangKhiMuon,
            MaQuyDinh: policy.MaQuyDinh, TrangThai: "DANG_MUON",
        };
        const stock = await this.books.updateOne({ MaSach, SoQuyenCon: { $gt: 0 } }, {
            $inc: { SoQuyenCon: -1 },
        }, { session });
        if (stock.modifiedCount !== 1) throw new ApiError(409, "Sách hiện không còn quyển để giao.");
        await this.loans.insertOne({ ...luotMuon }, { session });
        return luotMuon;
    }

    async savedReview(request, user, decision, session) {
        if (request.TrangThai === decision.TrangThai && request.MSNVXetDuyet === user.MSNV) {
            if (decision.TrangThai === "TU_CHOI" && request.LyDoTuChoi === decision.LyDoTuChoi) {
                return { yeuCau: request };
            }
            if (decision.TrangThai === "CHAP_NHAN") {
                const luotMuon = await this.loans.findOne({ MaYeuCau: request.MaYeuCau }, {
                    session, projection: { _id: 0 },
                });
                if (luotMuon?.TinhTrangKhiMuon === decision.TinhTrangKhiMuon) return { yeuCau: request, luotMuon };
            }
        }
        throw new ApiError(409, "Yêu cầu không còn ở trạng thái chờ duyệt.");
    }

    review(user, id, decision) {
        const MaYeuCau = readCode(id, "MaYeuCau");
        const NgayXuLy = new Date();
        const approved = decision.TrangThai === "CHAP_NHAN";
        return this.client.withSession(async (session) => {
            for (let attempt = 0; attempt < 3; attempt++) {
                const MaThongBao = "TB" + randomBytes(4).toString("hex").toUpperCase();
                try {
                    return await session.withTransaction(async () => {
                        const request = await this.requests.findOne({ MaYeuCau }, { session, projection });
                        if (!request) throw new ApiError(404, "Không tìm thấy yêu cầu mượn sách.");
                        const reader = await lockBorrowAccounts(
                            this.accounts, user, request.MaDocGia, session, "Tài khoản không còn quyền xét duyệt.",
                        );
                        if (request.TrangThai !== "CHO_DUYET") return this.savedReview(request, user, decision, session);

                        const changes = { TrangThai: decision.TrangThai, NgayXuLy, MSNVXetDuyet: user.MSNV };
                        let luotMuon;
                        if (approved) {
                            luotMuon = await this.lendBook(request, reader, decision.TinhTrangKhiMuon, NgayXuLy, session);
                        } else {
                            changes.LyDoTuChoi = decision.LyDoTuChoi;
                        }
                        const yeuCau = await this.requests.findOneAndUpdate(
                            { MaYeuCau, TrangThai: "CHO_DUYET" }, { $set: changes },
                            { session, projection, returnDocument: "after" },
                        );
                        if (!yeuCau) throw new ApiError(409, "Yêu cầu không còn ở trạng thái chờ duyệt.");

                        const TieuDe = approved ? "Đã giao sách" : "Yêu cầu mượn bị từ chối";
                        const NoiDung = approved
                            ? `Yêu cầu ${MaYeuCau} đã được chấp nhận và sách đã được giao.`
                            : `Yêu cầu ${MaYeuCau} bị từ chối. Lý do: ${decision.LyDoTuChoi}`;
                        await this.notifications.insertOne({
                            MaThongBao, MaTaiKhoan: reader.MaTaiKhoan, MaYeuCau, TieuDe, NoiDung,
                            LoaiThongBao: "YEU_CAU_MUON", ThoiGianTao: NgayXuLy, DaDoc: false,
                        }, { session });
                        return approved ? { yeuCau, luotMuon } : { yeuCau };
                    }, transactionOptions);
                } catch (error) {
                    if (error.code !== 11000) throw error;
                    if (!error.keyPattern?.MaThongBao) {
                        throw new ApiError(409, "Đã có lượt mượn cho yêu cầu hoặc đầu sách này.");
                    }
                }
            }
            throw new ApiError(500, "Không thể cấp mã thông báo. Vui lòng thử lại.");
        });
    }
}

module.exports = YeuCauMuonSachService;
