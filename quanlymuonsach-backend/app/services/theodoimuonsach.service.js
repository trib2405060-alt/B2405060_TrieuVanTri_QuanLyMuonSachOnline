const { randomBytes } = require("node:crypto");
const { Decimal128, ObjectId } = require("mongodb");
const config = require("../config");
const ApiError = require("../api-error");
const PhieuPhatService = require("./phieuphat.service");
const { checkFields, readCode, searchText, lockDocument } = require("../utils/catalog.util");
const { libraryDay } = require("../utils/library-date.util");
const { transactionOptions, lockBorrowAccounts } = require("../utils/borrow.util");

const statuses = ["DANG_MUON", "DA_TRA", "MAT_SACH"];
const loanProjection = {
    _id: 1, MaDocGia: 1, MaSach: 1, MaYeuCau: 1, MaQuyDinh: 1, TrangThai: 1,
    NgayMuon: 1, HanTra: 1, NgayTra: 1, NgayKetThuc: 1, TinhTrangKhiMuon: 1, TinhTrangKhiTra: 1,
};
const managerLoanProjection = { ...loanProjection, MSNVKetThuc: 1 };
const millisecondsPerDay = 24 * 60 * 60 * 1000;
const returnConditions = ["BINH_THUONG", "RACH", "HU_HONG"];
const stockChanges = {
    BINH_THUONG: { SoQuyenCon: 1 },
    RACH: { SoQuyenCon: 1 },
    HU_HONG: { SoQuyenHuHong: 1 },
    MAT_SACH: { SoQuyen: -1 },
};
const conditionRules = {
    RACH: { field: "TyLePhatRachSach", description: "Sách bị rách, vẫn có thể cho mượn." },
    HU_HONG: { field: "TyLePhatHuHongSach", description: "Sách bị hư hỏng, không thể cho mượn." },
    MAT_SACH: { field: "TyLeBoiThuongMatSach", description: "Xác nhận mất sách." },
};

function readLoanId(id) {
    if (typeof id !== "string" || !ObjectId.isValid(id)) {
        throw new ApiError(400, "Mã lượt mượn phải là ObjectId gồm 24 ký tự hệ thập lục phân.");
    }
    return new ObjectId(id);
}

function moneyToInteger(value) {
    // Tiền gốc là số đồng nguyên, tối đa 12 chữ số và nằm trong miền số nguyên an toàn.
    return BigInt(Number(value.toString()));
}

function fineAmount(amount) {
    if (amount > 999999999999n) throw new ApiError(409, "Số tiền phạt vượt miền lưu trữ.");
    return Decimal128.fromString(amount.toString());
}

class TheoDoiMuonSachService {
    constructor(client) {
        this.client = client;
        const db = client.db(config.db.name);
        this.loans = db.collection("theodoimuonsach");
        this.books = db.collection("sach");
        this.readers = db.collection("docgia");
        this.requests = db.collection("yeucaumuonsach");
        this.policies = db.collection("quydinhmuonsach");
        this.accounts = db.collection("taikhoan");
        this.fines = db.collection("phieuphat");
        this.notifications = db.collection("thongbao");
    }

    async findAll(user, query) {
        const manager = user.VaiTro === "QUAN_LY";
        const allowed = ["TrangThai", "DangQuaHan"];
        if (manager) allowed.push("q", "MaDocGia");
        checkFields(query, allowed);

        const today = libraryDay(new Date());
        const filter = manager ? {} : { MaDocGia: user.MaDocGia };
        if (query.MaDocGia !== undefined) filter.MaDocGia = readCode(query.MaDocGia, "MaDocGia");
        if (query.TrangThai !== undefined) {
            if (!statuses.includes(query.TrangThai)) throw new ApiError(400, "Trạng thái lượt mượn không hợp lệ.");
            filter.TrangThai = query.TrangThai;
        }
        if (query.DangQuaHan !== undefined) {
            const overdue = { TrangThai: "DANG_MUON", HanTra: { $lt: today } };
            if (query.DangQuaHan === "true") {
                filter.$and = [overdue];
            } else if (query.DangQuaHan === "false") {
                filter.$nor = [overdue];
            } else {
                throw new ApiError(400, "DangQuaHan phải là true hoặc false.");
            }
        }
        if (query.q !== undefined) filter.$or = await this.findSearchConditions(query.q);

        const projection = manager ? managerLoanProjection : loanProjection;
        const loans = await this.loans.find(filter, { projection }).sort({ NgayMuon: -1, _id: -1 }).toArray();
        return this.addLoanInfo(loans, today, user);
    }

    async findOne(user, id) {
        const filter = { _id: readLoanId(id) };
        const today = libraryDay(new Date());
        const manager = user.VaiTro === "QUAN_LY";
        if (!manager) filter.MaDocGia = user.MaDocGia;

        const projection = manager ? managerLoanProjection : loanProjection;
        const loan = await this.loans.findOne(filter, { projection });
        if (!loan) throw new ApiError(404, "Không tìm thấy lượt mượn sách.");
        const [result] = await this.addLoanInfo([loan], today, user);
        return result;
    }

    async findSearchConditions(keyword) {
        const search = searchText(keyword, "q", 255);
        const [bookCodes, readerCodes] = await Promise.all([
            this.books.distinct("MaSach", { TenSach: search }),
            this.readers.distinct("MaDocGia", {
                $expr: { $regexMatch: {
                    input: { $concat: ["$HoLot", " ", "$Ten"] },
                    regex: search.$regex, options: search.$options,
                } },
            }),
        ]);
        return [
            { MaSach: search }, { MaDocGia: search },
            { MaSach: { $in: bookCodes } }, { MaDocGia: { $in: readerCodes } },
        ];
    }

    async addLoanInfo(loans, today, user) {
        if (!loans.length) return loans;
        const bookCodes = [...new Set(loans.map((loan) => loan.MaSach))];
        const readerCodes = [...new Set(loans.map((loan) => loan.MaDocGia))];
        const requestCodes = [...new Set(loans.map((loan) => loan.MaYeuCau))];
        const policyCodes = [...new Set(loans.map((loan) => loan.MaQuyDinh))];
        const requestFilter = { MaYeuCau: { $in: requestCodes } };
        const requestProjection = { _id: 0, MaYeuCau: 1, TrangThai: 1, NgayDangKy: 1, NgayXuLy: 1 };
        if (user.VaiTro === "QUAN_LY") {
            requestProjection.MSNVXetDuyet = 1;
        } else {
            requestFilter.MaDocGia = user.MaDocGia;
        }

        const [books, readers, requests, policies] = await Promise.all([
            this.books.find({ MaSach: { $in: bookCodes } }, {
                projection: { _id: 0, MaSach: 1, TenSach: 1, "NguonGoc/TacGia": 1, HinhAnh: 1 },
            }).toArray(),
            this.readers.find({ MaDocGia: { $in: readerCodes } }, {
                projection: { _id: 0, MaDocGia: 1, HoLot: 1, Ten: 1 },
            }).toArray(),
            this.requests.find(requestFilter, { projection: requestProjection }).toArray(),
            this.policies.find({ MaQuyDinh: { $in: policyCodes } }, {
                projection: {
                    _id: 0, MaQuyDinh: 1, TenQuyDinh: 1, SoNgayMuonToiDa: 1,
                    SoSachMuonToiDa: 1, NgayApDung: 1, NgayKetThuc: 1,
                },
            }).toArray(),
        ]);
        const byBook = new Map(books.map((book) => [book.MaSach, book]));
        const byReader = new Map(readers.map((reader) => [reader.MaDocGia, reader]));
        const byRequest = new Map(requests.map((request) => [request.MaYeuCau, request]));
        const byPolicy = new Map(policies.map((policy) => [policy.MaQuyDinh, policy]));
        return loans.map((loan) => ({
            ...loan,
            NgayTra: loan.NgayTra ?? null,
            NgayKetThuc: loan.NgayKetThuc ?? null,
            TinhTrangKhiTra: loan.TinhTrangKhiTra ?? null,
            DangQuaHan: loan.TrangThai === "DANG_MUON" && loan.HanTra < today,
            sach: byBook.get(loan.MaSach) ?? null,
            docGia: byReader.get(loan.MaDocGia) ?? null,
            yeuCau: byRequest.get(loan.MaYeuCau) ?? null,
            quyDinh: byPolicy.get(loan.MaQuyDinh) ?? null,
        }));
    }

    returnBook(user, id, body) {
        checkFields(body, ["TinhTrangKhiTra"]);
        if (!returnConditions.includes(body.TinhTrangKhiTra)) {
            throw new ApiError(400, "TinhTrangKhiTra phải là BINH_THUONG, RACH hoặc HU_HONG.");
        }
        return this.closeLoan(user, readLoanId(id), body.TinhTrangKhiTra);
    }

    reportLost(user, id, body) {
        if (body !== undefined) checkFields(body, []);
        return this.closeLoan(user, readLoanId(id), "MAT_SACH");
    }

    closeLoan(user, id, condition) {
        const endedAt = new Date();
        return this.client.withSession(async (session) => {
            for (let attempt = 0; attempt < 3; attempt++) {
                // Giữ các mã qua những lần withTransaction tự chạy lại cùng thao tác.
                const codes = {
                    overdue: "PP" + randomBytes(4).toString("hex").toUpperCase(),
                    condition: "PP" + randomBytes(4).toString("hex").toUpperCase(),
                    notice: "TB" + randomBytes(4).toString("hex").toUpperCase(),
                };
                try {
                    return await session.withTransaction(
                        () => this.finishLoan(user, id, condition, endedAt, codes, session),
                        transactionOptions,
                    );
                } catch (error) {
                    if (error.code !== 11000) throw error;
                    if (error.keyPattern?.MaYeuCau) {
                        throw new ApiError(409, "Lượt mượn đã có phiếu phạt cùng nhóm vi phạm.");
                    }
                    if (!error.keyPattern?.MaPhieuPhat && !error.keyPattern?.MaThongBao) throw error;
                }
            }
            throw new ApiError(500, "Không thể cấp mã phiếu phạt hoặc thông báo. Vui lòng thử lại.");
        });
    }

    async finishLoan(user, id, condition, endedAt, codes, session) {
        const loan = await this.loans.findOne({ _id: id }, { session, projection: loanProjection });
        if (!loan) throw new ApiError(404, "Không tìm thấy lượt mượn sách.");
        const { MaDocGia, MaSach, MaYeuCau, MaQuyDinh } = loan;
        const reader = await lockBorrowAccounts(this.accounts, user, MaDocGia, session);
        if (loan.TrangThai !== "DANG_MUON") throw new ApiError(409, "Lượt mượn đã kết thúc.");
        if (endedAt < loan.NgayMuon) throw new ApiError(409, "Thời điểm kết thúc phải từ thời điểm mượn trở đi.");

        const book = await lockDocument(this.books, { MaSach }, session);
        if (!book) throw new ApiError(409, "Không tìm thấy sách của lượt mượn.");
        const borrowed = await this.loans.countDocuments({ MaSach, TrangThai: "DANG_MUON" }, { session });
        if (book.SoQuyen !== book.SoQuyenCon + book.SoQuyenHuHong + borrowed) {
            throw new ApiError(409, "Số lượng tồn kho không khớp. Cần đối soát trước khi kết thúc lượt mượn.");
        }
        const request = await this.requests.findOne(
            { MaYeuCau, MaDocGia, MaSach, TrangThai: "CHAP_NHAN" }, { session, projection: { _id: 1 } },
        );
        if (!request) throw new ApiError(409, "Yêu cầu mượn gốc không khớp với lượt mượn.");
        const policy = await this.policies.findOne({ MaQuyDinh }, { session });
        if (!policy) throw new ApiError(409, "Không tìm thấy phiên bản quy định của lượt mượn.");

        const lost = condition === "MAT_SACH";
        const changes = {
            TrangThai: lost ? "MAT_SACH" : "DA_TRA",
            NgayKetThuc: endedAt, TinhTrangKhiTra: condition, MSNVKetThuc: user.MSNV,
        };
        if (!lost) changes.NgayTra = endedAt;
        const luotMuon = await this.loans.findOneAndUpdate(
            { _id: id, TrangThai: "DANG_MUON" }, { $set: changes },
            { session, projection: managerLoanProjection, returnDocument: "after" },
        );
        if (!luotMuon) throw new ApiError(409, "Lượt mượn đã kết thúc.");

        const stock = await this.books.updateOne({ MaSach }, { $inc: stockChanges[condition] }, { session });
        if (stock.modifiedCount !== 1) throw new ApiError(409, "Không cập nhật được tồn kho.");
        const fines = this.buildFines(luotMuon, book.DonGia, policy, codes);
        for (const fine of fines) {
            await this.fines.insertOne({ ...fine }, { session });
        }

        const TieuDe = lost ? "Đã xác nhận mất sách" : "Đã nhận trả sách";
        const statusMessage = lost ? "Thư viện đã ghi nhận mất sách" : "Thư viện đã nhận lại sách";
        let NoiDung = `${statusMessage} cho yêu cầu ${MaYeuCau}.`;
        if (fines.length) NoiDung += ` Phát sinh ${fines.length} phiếu phạt, vui lòng xem chi tiết phiếu.`;
        await this.notifications.insertOne({
            MaThongBao: codes.notice, MaTaiKhoan: reader.MaTaiKhoan, MaYeuCau, TieuDe, NoiDung,
            LoaiThongBao: fines.length ? "PHAT" : "YEU_CAU_MUON", ThoiGianTao: endedAt, DaDoc: false,
        }, { session });
        return {
            luotMuon: { ...luotMuon, NgayTra: luotMuon.NgayTra ?? null, DangQuaHan: false },
            phieuPhat: fines.map((fine) => PhieuPhatService.toJson(fine)),
        };
    }

    buildFines(loan, DonGiaApDung, policy, codes) {
        const dayDifference = (libraryDay(loan.NgayTra ?? loan.NgayKetThuc) - loan.HanTra) / millisecondsPerDay;
        if (!Number.isInteger(dayDifference)) {
            throw new ApiError(409, "Không tính được số ngày quá hạn từ hạn trả đã lưu.");
        }
        const SoNgayQuaHan = Math.max(0, dayDifference);
        const base = {
            MaYeuCau: loan.MaYeuCau, MaQuyDinh: loan.MaQuyDinh, MSNVLap: loan.MSNVKetThuc,
            NgayLap: loan.NgayKetThuc, TrangThai: "CHUA_XU_LY",
        };
        const fines = [];
        if (SoNgayQuaHan > 0) {
            const MucPhatApDung = policy.MucPhatQuaHan;
            fines.push({
                ...base, MaPhieuPhat: codes.overdue, LoaiViPham: "QUA_HAN",
                MoTaViPham: `Lượt mượn kết thúc sau hạn ${SoNgayQuaHan} ngày.`,
                SoNgayQuaHan, MucPhatApDung,
                SoTienPhat: fineAmount(BigInt(SoNgayQuaHan) * moneyToInteger(MucPhatApDung)),
            });
        }
        const rule = conditionRules[loan.TinhTrangKhiTra];
        if (rule) {
            const TyLePhatApDung = policy[rule.field];
            // Đổi phần trăm thành phần vạn rồi làm tròn half-up bằng số nguyên.
            const rate = BigInt(Math.round(Number(TyLePhatApDung.toString()) * 100));
            const amount = (moneyToInteger(DonGiaApDung) * rate + 5000n) / 10000n;
            fines.push({
                ...base, MaPhieuPhat: codes.condition, LoaiViPham: loan.TinhTrangKhiTra, MoTaViPham: rule.description,
                DonGiaApDung, TyLePhatApDung, SoTienPhat: fineAmount(amount),
            });
        }
        return fines;
    }
}

module.exports = TheoDoiMuonSachService;
