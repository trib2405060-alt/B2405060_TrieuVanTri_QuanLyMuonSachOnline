<template>
    <div class="container site-container">
        <section class="hero row g-0" aria-labelledby="home-title">
            <div class="hero-content col-lg-6 d-flex flex-column justify-content-center align-items-start">
                <h1 id="home-title">Thư viện<br>trực tuyến</h1>
                <p>Tìm sách theo tên hoặc tác giả và xem số quyển còn tại thư viện.</p>
                <RouterLink class="btn hero-button" :to="{ name: 'book-search' }">
                    <i class="fa fa-search me-2" aria-hidden="true"></i>Tra cứu sách
                </RouterLink>
            </div>
            <div class="hero-photo col-lg-6">
                <img src="/library-reading-room.jpg" alt="Phòng đọc thư viện với kệ sách và dãy bàn gỗ">
            </div>
        </section>

        <section id="gioi-thieu" class="library-intro row gy-4 align-items-start" aria-labelledby="intro-title">
            <div class="col-lg-5">
                <h2 id="intro-title">Về thư viện</h2>
                <p>Tài liệu phục vụ học tập, đọc và nghiên cứu.</p>
            </div>
            <div class="col-lg-7">
                <div class="row g-3">
                    <div class="col-sm-6">
                        <article class="info-card h-100">
                            <i class="fa fa-search" aria-hidden="true"></i>
                            <h3>Tra cứu sách</h3>
                            <p>Tìm tài liệu theo tên sách hoặc tác giả.</p>
                        </article>
                    </div>
                    <div class="col-sm-6">
                        <article class="info-card h-100">
                            <i class="fa fa-bookmark-o" aria-hidden="true"></i>
                            <h3>Mượn và trả sách</h3>
                            <p>Nhận và trả sách trực tiếp tại thư viện.</p>
                        </article>
                    </div>
                </div>
            </div>
        </section>
    </div>
</template>
