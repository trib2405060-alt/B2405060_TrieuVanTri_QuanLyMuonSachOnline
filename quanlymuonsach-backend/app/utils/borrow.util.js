const ApiError = require("../api-error");
const { lockDocument } = require("./catalog.util");

const transactionOptions = {
    readPreference: "primary",
    readConcern: { level: "snapshot" },
    writeConcern: { w: "majority" },
};

function managerAccountFilter(user) {
    return { MaTaiKhoan: user.MaTaiKhoan, MSNV: user.MSNV, VaiTro: "QUAN_LY", TrangThai: "HOAT_DONG" };
}

async function lockBorrowAccounts(accounts, user, MaDocGia, session, deniedMessage = "Tài khoản không còn quyền quản lý.") {
    const account = await accounts.findOne({ MaDocGia, VaiTro: "DOC_GIA" }, {
        session, projection: { MaTaiKhoan: 1 },
    });
    if (!account) throw new ApiError(409, "Không tìm thấy tài khoản của độc giả.");

    const managerFilter = managerAccountFilter(user);
    const readerFilter = { MaTaiKhoan: account.MaTaiKhoan, MaDocGia, VaiTro: "DOC_GIA" };
    // Các nghiệp vụ mượn, trả ghi theo mã tài khoản trước khi ghi sách.
    const filters = [managerFilter, readerFilter].sort((a, b) => a.MaTaiKhoan.localeCompare(b.MaTaiKhoan));
    let reader;
    for (const filter of filters) {
        const locked = await lockDocument(accounts, filter, session);
        if (filter === managerFilter && !locked) throw new ApiError(403, deniedMessage);
        if (filter === readerFilter) {
            if (!locked) throw new ApiError(409, "Không tìm thấy tài khoản của độc giả.");
            reader = locked;
        }
    }
    return reader;
}

module.exports = { transactionOptions, managerAccountFilter, lockBorrowAccounts };
