const { Decimal128, Long } = require("mongodb");

const policyCode = "QDSEED01";
const daysPerLoan = 14;
const dailyFine = 5000;
const conditionFines = {
    RACH: { rate: "12.50", description: "Sách bị rách nhẹ, vẫn có thể cho mượn." },
    HU_HONG: { rate: "60.00", description: "Sách bị hư hỏng, không thể cho mượn." },
    MAT_SACH: { rate: "200.00", description: "Độc giả báo mất và thư viện đã xác nhận." },
};

const categories = [
    ["Văn học", "Truyện, thơ và tản văn."],
    ["Công nghệ thông tin", "Giáo trình và sách tham khảo về máy tính."],
    ["Khoa học tự nhiên", "Khám phá thế giới tự nhiên và phương pháp khoa học."],
    ["Lịch sử", "Tư liệu lịch sử, ký sự và văn hóa."],
    ["Kỹ năng", "Tài liệu rèn luyện kỹ năng học tập và làm việc."],
];

const publishers = [
    ["Nhà xuất bản Trẻ", "Quận 3, Thành phố Hồ Chí Minh"],
    ["Nhà xuất bản Kim Đồng", "Quận Hai Bà Trưng, Hà Nội"],
    ["Nhà xuất bản Giáo dục Việt Nam", "Quận Hoàn Kiếm, Hà Nội"],
    ["Nhà xuất bản Tri thức", "Quận Đống Đa, Hà Nội"],
    ["Nhà xuất bản Đại học Cần Thơ", "Quận Ninh Kiều, Cần Thơ"],
];

const books = [
    // Tên, tác giả, năm xuất bản, mã số nhà xuất bản, mã số thể loại, giá, số quyển ban đầu.
    ["Mùa gió qua bến sông", "Nguyễn Thanh Lam", 2023, 1, 1, 82000, 5],
    ["Những trang thơ tuổi nhỏ", "Vũ Minh Hà", 2024, 2, 1, 65000, 4],
    ["Nhập môn cơ sở dữ liệu", "Lê Quốc Anh", 2024, 5, 2, 135000, 6],
    ["Lập trình web căn bản", "Phạm Thùy Linh", 2025, 5, 2, 148000, 4],
    ["Nhập môn mạng máy tính", "Trần Văn Tâm", 2023, 3, 2, 118000, 5],
    ["Khám phá bầu trời đêm", "Đặng Lê Bình", 2024, 2, 3, 84004, 3],
    ["Dòng chảy và hệ sinh thái", "Võ Ngọc Hân", 2022, 5, 3, 92000, 4],
    ["Ký sự vùng đồng bằng", "Ngô Hoàng Long", 2023, 1, 4, 105000, 2],
    ["Đô thị Việt Nam qua thời kỳ", "Đỗ Thu Giang", 2024, 4, 4, 132000, 3],
    ["Văn hóa làng qua tư liệu", "Bùi Thành Phúc", 2021, 4, 4, 86000, 3],
    ["Phương pháp học chủ động", "Phan Mỹ Dung", 2025, 3, 5, 98000, 5],
    ["Ghi chép và tư duy phản biện", "Lý Minh Trí", 2024, 4, 5, 112000, 4],
    ["Làm việc nhóm hiệu quả", "Hồ Phương Mai", 2024, 1, 5, 76000, 3],
    ["Vật lý trong nhà bếp", "Mai Nhật Nam", 2025, 3, 3, 99000, 4],
    ["Chuyện bên hiên nhà", "Vương Thảo An", 2022, 2, 1, 73000, 3],
];

const readers = [
    ["Nguyễn Minh", "An", "2003-03-15", "Nam", "Ninh Kiều, Cần Thơ"],
    ["Trần Khánh", "Linh", "2004-07-21", "Nữ", "Bình Thủy, Cần Thơ"],
    ["Lê Gia", "Huy", "2002-11-09", "Nam", "Cái Răng, Cần Thơ"],
    ["Võ Thùy", "Mai", "2001-04-02", "Nữ", "Ô Môn, Cần Thơ"],
    ["Phạm Ngọc", "Tú", "2003-01-31", "Khác", "Phong Điền, Cần Thơ"],
];

const employees = [
    ["Đặng Thu Trang", "Quản lý thư viện"],
    ["Bùi Văn Minh", "Quản lý thư viện"],
    ["Hoàng Gia Bảo", "Quản trị hệ thống"],
];

const borrowing = [
    // Độc giả, sách, ngày giao tính từ mốc chính sách, ngày kết thúc, tình trạng kết thúc.
    [1, 1, 26],
    [2, 1, 52],
    [3, 3, 48],
    [1, 4, 10, 18, "BINH_THUONG"],
    [4, 5, 18, 36, "BINH_THUONG"],
    [5, 6, 20, 37, "RACH"],
    [3, 7, 25, 37, "HU_HONG"],
    [4, 8, 23, 39, "MAT_SACH"],
];

const otherRequests = [
    [1, 9, 59, "CHO_DUYET"],
    [3, 10, 58, "CHO_DUYET"],
    [2, 11, 54, "TU_CHOI"],
    [4, 12, 56, "DA_HUY"],
];

const requestMessages = {
    CHAP_NHAN: ["Đã giao sách", "Thư viện đã duyệt yêu cầu và giao sách."],
    CHO_DUYET: ["Đã nhận yêu cầu", "Yêu cầu đã được tiếp nhận và đang chờ xét duyệt."],
    TU_CHOI: ["Yêu cầu bị từ chối", "Lịch phục vụ không phù hợp với thời gian nhận sách."],
    DA_HUY: ["Yêu cầu đã hủy", "Độc giả đã hủy yêu cầu khi chưa nhận sách."],
};

const decimal = (value) => Decimal128.fromString(String(value));
const seedCode = (prefix, sequence) => `${prefix}SEED${String(sequence).padStart(2, "0")}`;

function buildSeedData(anchorDay) {
    if (!(anchorDay instanceof Date) || !Number.isFinite(anchorDay.getTime()) || anchorDay.getTime() % 86400000 !== 0) {
        throw new Error("NgayApDung của quy định mẫu phải là một ngày BSON tại 00:00 UTC.");
    }

    // Mốc chính sách là nhãn ngày Việt Nam; các giờ 02–07 UTC cũng nằm trong ngày Việt Nam tương ứng.
    const date = (offset, hour = 0) => {
        const value = new Date(anchorDay);
        value.setUTCDate(value.getUTCDate() + offset);
        value.setUTCHours(hour);
        return value;
    };

    const policy = {
        MaQuyDinh: policyCode,
        TenQuyDinh: "Quy định mượn sách mẫu",
        SoSachMuonToiDa: 3,
        SoNgayMuonToiDa: daysPerLoan,
        MucPhatQuaHan: decimal(dailyFine),
        TyLePhatRachSach: decimal(conditionFines.RACH.rate),
        TyLePhatHuHongSach: decimal(conditionFines.HU_HONG.rate),
        TyLeBoiThuongMatSach: decimal(conditionFines.MAT_SACH.rate),
        NgayApDung: date(0),
        TrangThai: "DANG_AP_DUNG",
    };

    const categoryDocuments = categories.map(([TenTheLoai, MoTa], index) => ({
        MaTheLoai: seedCode("TL", index + 1), TenTheLoai, MoTa, _rev: Long.ZERO,
    }));
    const publisherDocuments = publishers.map(([TenNXB, DiaChi], index) => ({
        MaNXB: seedCode("NXB", index + 1), TenNXB, DiaChi, _rev: Long.ZERO,
    }));
    const readerDocuments = readers.map(([HoLot, Ten, birthDate, Phai, DiaCHi], index) => ({
        MaDocGia: seedCode("DG", index + 1), HoLot, Ten,
        NgaySinh: new Date(`${birthDate}T00:00:00.000Z`), Phai, DiaCHi,
        DienThoai: `090000010${index + 1}`,
    }));
    const employeeDocuments = employees.map(([HoTenNV, Chucvu], index) => ({
        MSNV: seedCode("NV", index + 1), HoTenNV, Chucvu,
        Diachi: "Ninh Kiều, Cần Thơ", SoDienThoai: `090000020${index + 1}`,
    }));
    const readerAccounts = readerDocuments.map(({ MaDocGia }, index) => ({
        MaTaiKhoan: seedCode("TK", index + 1),
        TenDangNhap: `seed.docgia${index + 1}`,
        VaiTro: "DOC_GIA", TrangThai: index === 4 ? "BI_KHOA" : "HOAT_DONG",
        NgayTao: date(0, 2), MaDocGia, _rev: Long.ZERO,
    }));
    const employeeAccounts = employeeDocuments.map(({ MSNV }, index) => ({
        MaTaiKhoan: seedCode("TK", index + readerAccounts.length + 1),
        TenDangNhap: index === 2 ? "seed.admin" : `seed.quanly${index + 1}`,
        VaiTro: index === 2 ? "ADMIN" : "QUAN_LY", TrangThai: "HOAT_DONG",
        NgayTao: date(0, 2), MSNV, _rev: Long.ZERO,
    }));

    const acceptedRequests = borrowing.map(([reader, book, start], index) => ({
        MaYeuCau: seedCode("YC", index + 1), MaDocGia: seedCode("DG", reader), MaSach: seedCode("S", book),
        NgayDangKy: date(start - 1, 7), NgayXuLy: date(start, 3), TrangThai: "CHAP_NHAN",
        MSNVXetDuyet: seedCode("NV", index % 2 + 1),
    }));
    const remainingRequests = otherRequests.map(([reader, book, start, TrangThai], index) => {
        const request = {
            MaYeuCau: seedCode("YC", index + acceptedRequests.length + 1), MaDocGia: seedCode("DG", reader),
            MaSach: seedCode("S", book), NgayDangKy: date(start, 2), TrangThai,
        };
        if (TrangThai === "TU_CHOI") {
            Object.assign(request, {
                NgayXuLy: date(start, 4), MSNVXetDuyet: seedCode("NV", 2),
                LyDoTuChoi: requestMessages.TU_CHOI[1],
            });
        }
        if (TrangThai === "DA_HUY") request.NgayHuy = date(start, 3);
        return request;
    });
    const requestDocuments = [...acceptedRequests, ...remainingRequests];

    const loanDocuments = borrowing.map(([, , start, end, condition], index) => {
        const { MaYeuCau, MaDocGia, MaSach, NgayXuLy } = acceptedRequests[index];
        const loan = {
            MaYeuCau, MaDocGia, MaSach, MaQuyDinh: policyCode, NgayMuon: NgayXuLy,
            HanTra: date(start + daysPerLoan), TinhTrangKhiMuon: "Sách còn tốt", TrangThai: "DANG_MUON",
        };
        if (end === undefined) return loan;

        const isLost = condition === "MAT_SACH";
        return {
            ...loan, TrangThai: isLost ? "MAT_SACH" : "DA_TRA", TinhTrangKhiTra: condition,
            ...(isLost ? {} : { NgayTra: date(end, 4) }),
            NgayKetThuc: date(end, 5), MSNVKetThuc: seedCode("NV", (index + 1) % 2 + 1),
        };
    });

    const bookDocuments = books.map(([TenSach, author, NamXuatBan, publisher, category, price, openingStock], index) => {
        const MaSach = seedCode("S", index + 1);
        const loans = loanDocuments.filter((loan) => loan.MaSach === MaSach);
        const lost = loans.filter((loan) => loan.TrangThai === "MAT_SACH").length;
        const active = loans.filter((loan) => loan.TrangThai === "DANG_MUON").length;
        const SoQuyen = openingStock - lost;
        const SoQuyenHuHong = loans.filter((loan) => loan.TinhTrangKhiTra === "HU_HONG").length;
        return {
            MaSach, TenSach, DonGia: decimal(price), SoQuyen, NamXuatBan,
            MaNXB: seedCode("NXB", publisher), "NguonGoc/TacGia": author,
            SoQuyenCon: SoQuyen - SoQuyenHuHong - active, SoQuyenHuHong,
            MaTheLoai: seedCode("TL", category), _rev: Long.ZERO,
        };
    });

    const fineDocuments = [];
    const addFine = (loan, LoaiViPham, MoTaViPham, SoTienPhat, basis) => {
        const ordinal = fineDocuments.length + 1;
        const processed = ordinal <= 2;
        fineDocuments.push({
            MaPhieuPhat: seedCode("PP", ordinal), LoaiViPham, MoTaViPham, SoTienPhat: decimal(SoTienPhat),
            NgayLap: loan.NgayKetThuc, TrangThai: processed ? "DA_XU_LY" : "CHUA_XU_LY",
            ...(processed ? { NgayXuLy: new Date(loan.NgayKetThuc.getTime() + 3600000) } : {}),
            MaYeuCau: loan.MaYeuCau, MSNVLap: loan.MSNVKetThuc, MaQuyDinh: loan.MaQuyDinh, ...basis,
        });
    };
    for (const [index, loan] of loanDocuments.entries()) {
        const [, , start, end, condition] = borrowing[index];
        if (end === undefined) continue;

        const overdue = end - start - daysPerLoan;
        if (overdue > 0) {
            addFine(loan, "QUA_HAN", `Giao dịch kết thúc sau hạn ${overdue} ngày.`, BigInt(overdue) * BigInt(dailyFine), {
                SoNgayQuaHan: overdue, MucPhatApDung: policy.MucPhatQuaHan,
            });
        }
        const rule = conditionFines[condition];
        if (rule) {
            const book = bookDocuments.find(({ MaSach }) => MaSach === loan.MaSach);
            const rate = BigInt(rule.rate.replace(".", ""));
            const amount = (BigInt(book.DonGia.toString()) * rate + 5000n) / 10000n;
            addFine(loan, condition, rule.description, amount, {
                DonGiaApDung: book.DonGia, TyLePhatApDung: decimal(rule.rate),
            });
        }
    }

    const noticeDocuments = [];
    const addNotice = (request, TieuDe, NoiDung, LoaiThongBao, ThoiGianTao = request.NgayXuLy ?? request.NgayHuy ?? request.NgayDangKy, DaDoc = false) => {
        const { MaTaiKhoan } = readerAccounts.find(({ MaDocGia }) => MaDocGia === request.MaDocGia);
        noticeDocuments.push({
            MaThongBao: seedCode("TB", noticeDocuments.length + 1), TieuDe, NoiDung, LoaiThongBao, ThoiGianTao, DaDoc,
            ...(DaDoc ? { ThoiGianDoc: new Date(ThoiGianTao.getTime() + 3600000) } : {}),
            MaTaiKhoan, MaYeuCau: request.MaYeuCau,
        });
    };

    for (const request of requestDocuments) {
        const [title, content] = requestMessages[request.TrangThai];
        addNotice(request, title, content, "YEU_CAU_MUON", undefined, request.TrangThai === "CHAP_NHAN");
    }
    addNotice(acceptedRequests[0], "Sách đã quá hạn", "Vui lòng mang sách đến thư viện để trả.", "HAN_TRA", date(41, 2));
    addNotice(acceptedRequests[2], "Sắp đến hạn trả sách", "Giao dịch còn ba ngày trước hạn trả.", "HAN_TRA", date(59, 2));
    for (const [index, loan] of loanDocuments.entries()) {
        if (!fineDocuments.some(({ MaYeuCau }) => MaYeuCau === loan.MaYeuCau)) continue;
        addNotice(acceptedRequests[index], "Có phiếu phạt mới", "Vui lòng kiểm tra chi tiết giao dịch và liên hệ thư viện.", "PHAT", loan.NgayKetThuc);
    }

    return {
        quydinhmuonsach: { key: "MaQuyDinh", documents: [policy] },
        nhaxuatban: { key: "MaNXB", documents: publisherDocuments },
        theloai: { key: "MaTheLoai", documents: categoryDocuments },
        docgia: { key: "MaDocGia", documents: readerDocuments },
        nhanvien: { key: "MSNV", documents: employeeDocuments },
        taikhoan: { key: "MaTaiKhoan", documents: [...readerAccounts, ...employeeAccounts] },
        sach: { key: "MaSach", documents: bookDocuments },
        yeucaumuonsach: { key: "MaYeuCau", documents: requestDocuments },
        theodoimuonsach: { key: "MaYeuCau", documents: loanDocuments },
        phieuphat: { key: "MaPhieuPhat", documents: fineDocuments },
        thongbao: { key: "MaThongBao", documents: noticeDocuments },
    };
}

module.exports = { buildSeedData, policyCode };
