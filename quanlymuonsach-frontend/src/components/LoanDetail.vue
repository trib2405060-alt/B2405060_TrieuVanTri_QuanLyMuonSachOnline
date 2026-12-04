<template>
    <div>
        <div class="d-flex flex-wrap align-items-center gap-2 mb-3">
            <h3 class="h6 mb-0 catalog-text">{{ loan.sach?.TenSach || loan.MaSach }}</h3>
            <span class="badge text-bg-light border">{{ loanStatusLabel(loan.TrangThai) }}</span>
            <span v-if="loan.DangQuaHan" class="badge text-bg-danger">Quá hạn</span>
        </div>
        <dl class="book-detail-fields row g-3 mx-0 mb-0">
            <div class="col-sm-6"><dt>Mã sách</dt><dd>{{ loan.MaSach }}</dd></div>
            <div class="col-sm-6"><dt>Độc giả</dt><dd class="catalog-text">{{ readerName }}</dd></div>
            <div class="col-sm-6"><dt>Ngày mượn</dt><dd>{{ formatDateTime(loan.NgayMuon) }}</dd></div>
            <div class="col-sm-6"><dt>Hạn trả</dt><dd>{{ formatDate(loan.HanTra) }}</dd></div>
            <div class="col-sm-6"><dt>Ngày trả</dt><dd>{{ loan.NgayTra ? formatDateTime(loan.NgayTra) : '—' }}</dd></div>
            <div class="col-sm-6"><dt>Ngày kết thúc</dt><dd>{{ loan.NgayKetThuc ? formatDateTime(loan.NgayKetThuc) : '—' }}</dd></div>
            <div class="col-sm-6">
                <dt>Tình trạng khi mượn</dt><dd class="book-description">{{ loan.TinhTrangKhiMuon || '—' }}</dd>
            </div>
            <div class="col-sm-6"><dt>Tình trạng khi trả</dt><dd>{{ loan.TinhTrangKhiTra ? bookConditionLabel(loan.TinhTrangKhiTra) : '—' }}</dd></div>
            <div class="col-sm-6"><dt>Mã yêu cầu</dt><dd>{{ loan.MaYeuCau }}</dd></div>
            <div class="col-sm-6"><dt>Quy định áp dụng</dt><dd>{{ loan.quyDinh?.TenQuyDinh || loan.MaQuyDinh }}</dd></div>
            <div v-if="loan.MSNVKetThuc" class="col-sm-6"><dt>Mã nhân viên kết thúc</dt><dd>{{ loan.MSNVKetThuc }}</dd></div>
        </dl>
    </div>
</template>

<script>
import { bookConditionLabel, formatDate, formatDateTime, loanStatusLabel } from '../utils/loan-display.js';

export default {
    props: {
        loan: { type: Object, required: true },
    },
    computed: {
        readerName() {
            const reader = this.loan.docGia;
            return reader ? `${reader.HoLot} ${reader.Ten} (${this.loan.MaDocGia})` : this.loan.MaDocGia;
        },
    },
    methods: { bookConditionLabel, formatDate, formatDateTime, loanStatusLabel },
};
</script>
