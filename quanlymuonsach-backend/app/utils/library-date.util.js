const localCalendar = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
});

function libraryDay(now) {
    // Ngày lịch trong MongoDB là nhãn ngày Việt Nam lưu ở 00:00 UTC.
    return new Date(localCalendar.format(now) + "T00:00:00.000Z");
}

module.exports = { libraryDay };
