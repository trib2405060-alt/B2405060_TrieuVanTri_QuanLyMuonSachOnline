const timeZone = 'Asia/Ho_Chi_Minh';
const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric', timeZone,
});
const dateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZone,
});
const moneyFormatter = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

const loanStatuses = { DANG_MUON: 'Đang mượn', DA_TRA: 'Đã trả', MAT_SACH: 'Mất sách' };
const fineStatuses = { CHUA_XU_LY: 'Chưa xử lý', DA_XU_LY: 'Đã xử lý' };
const violations = { QUA_HAN: 'Quá hạn', RACH: 'Rách sách', HU_HONG: 'Hư hỏng', MAT_SACH: 'Mất sách' };

export function formatDate(value) {
    return value ? dateFormatter.format(new Date(value)) : '—';
}

export function formatDateTime(value) {
    return value ? dateTimeFormatter.format(new Date(value)) : '—';
}

export function formatMoney(value) {
    return typeof value === 'number' ? moneyFormatter.format(value) : '—';
}

export function loanStatusLabel(value) {
    return loanStatuses[value] || value || '—';
}

export function fineStatusLabel(value) {
    return fineStatuses[value] || value || '—';
}

export function violationLabel(value) {
    return violations[value] || value || '—';
}

export function bookConditionLabel(value) {
    return value === 'BINH_THUONG' ? 'Bình thường' : violationLabel(value);
}
