# Quản lý mượn trả sách trực tuyến

Website hỗ trợ tra cứu sách, đăng ký mượn, xét duyệt, giao và trả sách, theo dõi phiếu phạt và thông báo. Quản lý thư viện phụ trách danh mục, độc giả và mượn trả. Quản trị viên phụ trách tài khoản và quy định mượn sách.

Backend dùng Node.js, Express và MongoDB Driver. Frontend dùng Vue 3, Vite, Vue Router và Axios. Hai phần cài đặt và chạy riêng, giao tiếp qua REST API.

| Thư mục | Nội dung |
| --- | --- |
| `quanlymuonsach-backend/app/` | Route, Controller, Service, middleware và cấu hình Backend |
| `quanlymuonsach-backend/scripts/` | Validator, index, lệnh khởi tạo và bộ seed dành cho kiểm thử |
| `quanlymuonsach-frontend/src/` | Trang, thành phần giao diện, điều hướng và lớp gọi API |
| `quanlymuonsach-frontend/public/` | Tài nguyên tĩnh dùng khi chạy Frontend |

## Yêu cầu môi trường

- Node.js 24 LTS và npm. Các phiên bản đã dùng để kiểm tra là Node.js 24.16.0 và npm 11.13.0.
- MongoDB Server hỗ trợ Replica Set. Môi trường dự án dùng MongoDB 9.0.4, Replica Set `libraryRS` tại `localhost:27018`.
- Hai cổng mặc định là `3000` cho Backend và `3001` cho Frontend. Các lệnh dưới đây dùng PowerShell trên Windows.

## 1. Chuẩn bị MongoDB

Dùng Replica Set hiện có nếu đã cấu hình. Kết nối với URI `mongodb://localhost:27018/?replicaSet=libraryRS` và kiểm tra `db.adminCommand({ hello: 1 })` trả `setName: "libraryRS"` và `isWritablePrimary: true`.

Với máy mới, thêm thư mục chứa `mongod.exe` vào `PATH`, rồi chạy MongoDB trong một cửa sổ PowerShell riêng. Đường dẫn dữ liệu nằm ngoài repository.

```powershell
$libraryData = Join-Path $env:LOCALAPPDATA 'quanlymuonsach\libraryRS'
New-Item -ItemType Directory -Path $libraryData -Force | Out-Null
mongod --dbpath $libraryData --port 27018 --bind_ip 127.0.0.1 --replSet libraryRS
```

Chỉ với thư mục dữ liệu mới, dùng `mongosh` hoặc MongoDB Shell trong Compass kết nối trực tiếp tới `mongodb://localhost:27018/?directConnection=true`, rồi khởi tạo Replica Set một lần.

```javascript
rs.initiate({
    _id: "libraryRS",
    members: [{ _id: 0, host: "localhost:27018" }]
})
```

Chờ MongoDB trở thành `PRIMARY` trước khi chạy Backend.

## 2. Cài đặt và chạy Backend

Từ thư mục gốc của repository, chạy các lệnh sau cho bản cài đặt mới.

```powershell
Set-Location .\quanlymuonsach-backend
npm.cmd ci
Copy-Item .env.example .env
```

Điền `JWT_SECRET` trong `.env` bằng giá trị ngẫu nhiên riêng, dài ít nhất 32 byte UTF-8. Có thể tạo giá trị mới bằng lệnh sau và chỉ lưu giá trị đó vào `.env` cục bộ.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Các giá trị mặc định trong mẫu dùng cổng `3000`, Replica Set `libraryRS`, database `quanlymuonsach` và JWT có hạn `2h`. Với database mới, chạy `npm.cmd run db:init` một lần để tạo collection, validator và index. Sau đó khởi động Backend.

```powershell
npm.cmd run serve
```

Mở `http://localhost:3000/api/health`. Khi kết nối ổn, API trả `{"status":"ok","database":"connected"}`. Có thể dùng `npm.cmd start` để chạy với Nodemon khi phát triển.

## 3. Cài đặt và chạy Frontend

Mở một cửa sổ PowerShell khác tại thư mục gốc của repository.

```powershell
Set-Location .\quanlymuonsach-frontend
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run dev
```

Mở `http://localhost:3001`. `VITE_API_URL` mặc định là `http://localhost:3000/api`. Nếu đổi cổng Backend, cập nhật giá trị này trong `.env` của Frontend và khởi động lại Vite. Chạy `npm.cmd run build` trong thư mục Frontend để tạo bản build tại `dist/`.

## Dữ liệu cho bản cài đặt mới

`db:init` chỉ tạo cấu trúc. Để dùng dữ liệu thật, kết nối vào database đã chuẩn bị có tài khoản ADMIN và quy định mượn sách đang hiệu lực. Để chạy thử đầy đủ các vai trò bằng dữ liệu mẫu, dùng một database demo trống riêng. Trong thư mục Backend và trước khi khởi động Backend cho buổi demo, chạy:

```powershell
$env:MONGODB_DB = 'quanlymuonsach_demo'
npm.cmd run db:init
if ($LASTEXITCODE -ne 0) { throw 'Khởi tạo database demo thất bại.' }

$seedInput = Read-Host 'Nhập mật khẩu cho các tài khoản mẫu' -AsSecureString
$env:SEED_PASSWORD = [System.Net.NetworkCredential]::new('', $seedInput).Password
try {
    npm.cmd run db:seed
    if ($LASTEXITCODE -ne 0) { throw 'Seed database demo thất bại.' }
} finally {
    Remove-Item Env:SEED_PASSWORD -ErrorAction SilentlyContinue
    $seedInput.Dispose()
}

npm.cmd run serve
```

Dùng cùng cửa sổ PowerShell để Backend nhận giá trị `MONGODB_DB` của database demo. Tài khoản mẫu `seed.admin`, `seed.quanly1` và `seed.docgia1` dùng mật khẩu vừa nhập. Tài khoản và dữ liệu demo nằm trong database cục bộ.
