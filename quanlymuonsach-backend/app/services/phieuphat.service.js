const config = require("../config");
const ApiError = require("../api-error");
const { checkFields, lockDocument, readCode, readText, searchText } = require("../utils/catalog.util");
const { managerAccountFilter, transactionOptions } = require("../utils/borrow.util");

const statuses = ["CHUA_XU_LY", "DA_XU_LY"];
const violations = ["QUA_HAN", "RACH", "HU_HONG", "MAT_SACH"];
const decimalFields = ["DonGiaApDung", "MucPhatApDung", "TyLePhatApDung", "SoTienPhat"];
const readerProjection = {
    _id: 0, MaPhieuPhat: 1, MaYeuCau: 1, MaQuyDinh: 1, LoaiViPham: 1, MoTaViPham: 1,
    SoNgayQuaHan: 1, DonGiaApDung: 1, MucPhatApDung: 1, TyLePhatApDung: 1, SoTienPhat: 1,
    NgayLap: 1, TrangThai: 1, NgayXuLy: 1,
};
const managerProjection = { ...readerProjection, MSNVLap: 1, GhiChu: 1 };

class PhieuPhatService {
    constructor(client) {
        this.client = client;
        const db = client.db(config.db.name);
        this.fines = db.collection("phieuphat");
        this.loans = db.collection("theodoimuonsach");
        this.readers = db.collection("docgia");
        this.books = db.collection("sach");
        this.accounts = db.collection("taikhoan");
    }

    static toJson(fine) {
        const { _id, ...result } = fine;
        for (const field of decimalFields) {
            if (result[field] !== undefined) result[field] = Number(result[field].toString());
        }
        return result;
    }

    async findAll(user, query) {
        const manager = user.VaiTro === "QUAN_LY";
        checkFields(query, manager ? ["TrangThai", "LoaiViPham", "q", "MaDocGia"] : []);
        const filter = {};
        if (query.TrangThai !== undefined) {
            if (!statuses.includes(query.TrangThai)) throw new ApiError(400, "Trạng thái phiếu phạt không hợp lệ.");
            filter.TrangThai = query.TrangThai;
        }
        if (query.LoaiViPham !== undefined) {
            if (!violations.includes(query.LoaiViPham)) throw new ApiError(400, "Loại vi phạm không hợp lệ.");
            filter.LoaiViPham = query.LoaiViPham;
        }
        if (query.q !== undefined) filter.$or = await this.findSearchConditions(query.q);
        if (!manager || query.MaDocGia !== undefined) {
            const readerCode = manager ? readCode(query.MaDocGia, "MaDocGia") : user.MaDocGia;
            const codes = await this.loans.distinct("MaYeuCau", { MaDocGia: readerCode });
            filter.MaYeuCau = { $in: codes };
        }

        const projection = manager ? managerProjection : readerProjection;
        const fines = await this.fines.find(filter, { projection }).sort({ NgayLap: -1, MaPhieuPhat: 1 }).toArray();
        return this.addFineInfo(fines, user);
    }

    async findOne(user, id) {
        const MaPhieuPhat = readCode(id, "MaPhieuPhat");
        const manager = user.VaiTro === "QUAN_LY";
        const projection = manager ? managerProjection : readerProjection;
        const fine = await this.fines.findOne({ MaPhieuPhat }, { projection });
        if (!fine) throw new ApiError(404, "Không tìm thấy phiếu phạt.");
        const [result] = await this.addFineInfo([fine], user);
        if (!result) throw new ApiError(404, "Không tìm thấy phiếu phạt.");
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
        const loanCodes = await this.loans.distinct("MaYeuCau", {
            $or: [
                { MaSach: search }, { MaDocGia: search },
                { MaSach: { $in: bookCodes } }, { MaDocGia: { $in: readerCodes } },
            ],
        });
        return [{ MaPhieuPhat: search }, { MaYeuCau: search }, { MaYeuCau: { $in: loanCodes } }];
    }

    async addFineInfo(fines, user) {
        if (!fines.length) return fines;
        const manager = user.VaiTro === "QUAN_LY";
        const loanCodes = [...new Set(fines.map((fine) => fine.MaYeuCau))];
        const loanFilter = { MaYeuCau: { $in: loanCodes } };
        if (!manager) loanFilter.MaDocGia = user.MaDocGia;

        const loans = await this.loans.find(loanFilter, {
            projection: {
                _id: 1, MaYeuCau: 1, MaDocGia: 1, MaSach: 1, TrangThai: 1,
                NgayMuon: 1, HanTra: 1, NgayTra: 1, NgayKetThuc: 1,
            },
        }).toArray();
        if (!manager && !loans.length) return [];
        const bookCodes = [...new Set(loans.map((loan) => loan.MaSach))];
        const readerCodes = [...new Set(loans.map((loan) => loan.MaDocGia))];
        const [books, readers] = await Promise.all([
            this.books.find({ MaSach: { $in: bookCodes } }, {
                projection: { _id: 0, MaSach: 1, TenSach: 1 },
            }).toArray(),
            this.readers.find({ MaDocGia: { $in: readerCodes } }, {
                projection: { _id: 0, MaDocGia: 1, HoLot: 1, Ten: 1 },
            }).toArray(),
        ]);
        const byLoan = new Map(loans.map((loan) => [loan.MaYeuCau, loan]));
        const byBook = new Map(books.map((book) => [book.MaSach, book]));
        const byReader = new Map(readers.map((reader) => [reader.MaDocGia, reader]));
        const visibleFines = manager ? fines : fines.filter((fine) => byLoan.has(fine.MaYeuCau));
        return visibleFines.map((fine) => {
            const loan = byLoan.get(fine.MaYeuCau);
            return {
                ...PhieuPhatService.toJson(fine),
                luotMuon: loan ?? null,
                sach: byBook.get(loan?.MaSach) ?? null,
                docGia: byReader.get(loan?.MaDocGia) ?? null,
            };
        });
    }

    resolve(user, id, body) {
        const MaPhieuPhat = readCode(id, "MaPhieuPhat");
        const NgayXuLy = new Date();
        const changes = { TrangThai: "DA_XU_LY", NgayXuLy };
        if (body !== undefined) {
            checkFields(body, ["GhiChu"]);
            if (Object.hasOwn(body, "GhiChu")) changes.GhiChu = readText(body.GhiChu, "GhiChu", 500);
        }

        return this.client.withSession((session) => session.withTransaction(async () => {
            if (!await lockDocument(this.accounts, managerAccountFilter(user), session)) {
                throw new ApiError(403, "Tài khoản không còn quyền xử lý phiếu phạt.");
            }
            const fine = await this.fines.findOneAndUpdate(
                { MaPhieuPhat, TrangThai: "CHUA_XU_LY", NgayLap: { $lte: NgayXuLy } },
                { $set: changes },
                { session, projection: managerProjection, returnDocument: "after" },
            );
            if (fine) return PhieuPhatService.toJson(fine);

            const current = await this.fines.findOne({ MaPhieuPhat }, { session, projection: { TrangThai: 1 } });
            if (!current) throw new ApiError(404, "Không tìm thấy phiếu phạt.");
            if (current.TrangThai === "DA_XU_LY") throw new ApiError(409, "Phiếu phạt đã được xử lý.");
            throw new ApiError(409, "Thời điểm xử lý sớm hơn ngày lập phiếu phạt.");
        }, transactionOptions));
    }
}

module.exports = PhieuPhatService;
