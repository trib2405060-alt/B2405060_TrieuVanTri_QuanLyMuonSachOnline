<template>
    <section ref="panel" class="book-surface p-3 p-md-4 mb-4" tabindex="-1" aria-labelledby="fine-detail-title">
        <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
            <h2 id="fine-detail-title" class="h5 mb-0">Chi tiết phiếu phạt {{ fine.MaPhieuPhat }}</h2>
            <button class="btn btn-sm btn-outline-secondary" type="button" :disabled="busy" @click="$emit('close')">
                Đóng
            </button>
        </div>
        <dl class="book-detail-fields row g-3 mx-0 mb-3">
            <div class="col-sm-6">
                <dt>Sách</dt>
                <dd class="catalog-text">{{ fine.sach?.TenSach || fine.luotMuon?.MaSach || '—' }}</dd>
            </div>
            <div v-if="fine.docGia" class="col-sm-6">
                <dt>Độc giả</dt>
                <dd class="catalog-text">{{ fine.docGia.HoLot }} {{ fine.docGia.Ten }} ({{ fine.docGia.MaDocGia }})</dd>
            </div>
            <div class="col-sm-6"><dt>Mã yêu cầu mượn</dt><dd>{{ fine.MaYeuCau }}</dd></div>
            <div class="col-sm-6"><dt>Mã quy định áp dụng</dt><dd>{{ fine.MaQuyDinh }}</dd></div>
            <div class="col-sm-6"><dt>Loại vi phạm</dt><dd>{{ violationLabel(fine.LoaiViPham) }}</dd></div>
            <div class="col-sm-6"><dt>Trạng thái</dt><dd>{{ fineStatusLabel(fine.TrangThai) }}</dd></div>
            <div class="col-sm-6"><dt>Ngày lập</dt><dd>{{ formatDateTime(fine.NgayLap) }}</dd></div>
            <div class="col-sm-6"><dt>Ngày xử lý</dt><dd>{{ formatDateTime(fine.NgayXuLy) }}</dd></div>
            <div v-if="fine.MSNVLap" class="col-sm-6"><dt>Mã nhân viên lập</dt><dd>{{ fine.MSNVLap }}</dd></div>
            <div v-if="fine.luotMuon?.HanTra" class="col-sm-6"><dt>Hạn trả</dt><dd>{{ formatDate(fine.luotMuon.HanTra) }}</dd></div>
            <div v-if="fine.SoNgayQuaHan != null" class="col-sm-6">
                <dt>Số ngày quá hạn</dt><dd>{{ fine.SoNgayQuaHan }}</dd>
            </div>
            <div v-if="fine.MucPhatApDung != null" class="col-sm-6">
                <dt>Mức phạt mỗi ngày</dt><dd>{{ formatMoney(fine.MucPhatApDung) }}</dd>
            </div>
            <div v-if="fine.DonGiaApDung != null" class="col-sm-6">
                <dt>Đơn giá áp dụng</dt><dd>{{ formatMoney(fine.DonGiaApDung) }}</dd>
            </div>
            <div v-if="fine.TyLePhatApDung != null" class="col-sm-6">
                <dt>Tỷ lệ phạt</dt><dd>{{ formatFineRate(fine.TyLePhatApDung) }}</dd>
            </div>
            <div class="col-sm-6"><dt>Số tiền phạt</dt><dd>{{ formatMoney(fine.SoTienPhat) }}</dd></div>
            <div class="col-12"><dt>Mô tả vi phạm</dt><dd class="book-description">{{ fine.MoTaViPham }}</dd></div>
            <div v-if="fine.GhiChu" class="col-12">
                <dt>Ghi chú</dt><dd class="book-description">{{ fine.GhiChu }}</dd>
            </div>
        </dl>
        <slot></slot>
    </section>
</template>

<script>
import { fineStatusLabel, formatDate, formatDateTime, formatMoney, violationLabel } from '../utils/loan-display.js';

const rateFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export default {
    props: {
        fine: { type: Object, required: true },
        busy: Boolean,
    },
    emits: ['close'],
    methods: {
        fineStatusLabel,
        formatDate,
        formatDateTime,
        formatMoney,
        violationLabel,
        formatFineRate(value) {
            return rateFormat.format(value) + '%';
        },
        focus() {
            this.$refs.panel.focus();
        },
    },
};
</script>
