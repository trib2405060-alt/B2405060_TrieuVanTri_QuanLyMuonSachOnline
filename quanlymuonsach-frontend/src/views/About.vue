<template>
    <div class="container site-container book-page">
        <header class="mb-4">
            <h1 class="book-heading mb-2">Giới thiệu thư viện</h1>
            <p class="book-author mb-0">
                Kết nối tri thức – Đồng hành cùng học tập
            </p>
        </header>

        <div class="row g-3 mb-4">
            <div class="col-md-6">
                <section class="info-card h-100" aria-labelledby="about-goal">
                    <i class="fa fa-book" aria-hidden="true"></i>
                    <h2 id="about-goal" class="h5">Mục tiêu</h2>
                    <p class="mb-0">
                        Giúp độc giả dễ dàng tìm tài liệu phục vụ học tập, đọc và nghiên cứu,
                        đồng thời chủ động theo dõi tình trạng sách và hạn trả.
                    </p>
                </section>
            </div>
            <div class="col-md-6">
                <section class="info-card h-100" aria-labelledby="about-services">
                    <i class="fa fa-bookmark-o" aria-hidden="true"></i>
                    <h2 id="about-services" class="h5">Dịch vụ thư viện</h2>
                    <ul class="mb-0">
                        <li>Tra cứu tài liệu</li>
                        <li>Đăng ký mượn sách trực tuyến</li>
                        <li>Hỗ trợ học tập và nghiên cứu</li>
                    </ul>
                </section>
            </div>
        </div>

        <section class="book-surface p-3 p-md-4" aria-labelledby="about-borrowing">
            <h2 id="about-borrowing" class="h4 mb-3">Hướng dẫn mượn và trả sách</h2>
            <ol class="mb-4">
                <li class="mb-2">Đăng nhập bằng tài khoản độc giả.</li>
                <li class="mb-2">Chọn sách còn quyển trong danh mục và gửi yêu cầu từ trang chi tiết sách.</li>
                <li class="mb-2">
                    Theo dõi yêu cầu và nhận sách tại thư viện.
                    Nhân viên xác nhận giao sách để ghi nhận lượt mượn và hạn trả.
                </li>
                <li>Mang sách đến thư viện để trả chậm nhất vào hạn trả ghi trong lịch sử mượn.</li>
            </ol>
            <RouterLink class="btn btn-library" :to="{ name: 'book-search' }">Tra cứu sách</RouterLink>
        </section>
    </div>
</template>
