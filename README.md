# Cloud-CRM

<div align="center">
  <img width="180" src="./Frontend/src/assets/logo.png" alt="Cloud-CRM Logo" />

  <h1>Cloud-CRM</h1>

  <p>
    <strong>Hệ thống Quản lý Quan hệ Khách hàng (CRM) tích hợp Hạ tầng Đám mây AWS</strong>
  </p>
</div>

---

## Tổng quan

**Cloud-CRM** là nền tảng quản lý quan hệ khách hàng tập trung, hỗ trợ doanh nghiệp số hóa toàn bộ quy trình từ lưu trữ thông tin công ty, quản lý đầu mối liên hệ đến theo dõi tiến độ bán hàng.

Hệ thống được phát triển theo kiến trúc tách biệt **Frontend** và **Backend API**, đóng gói container hóa bằng **Docker** và triển khai trên nền tảng **Cloud Computing của Amazon Web Services (AWS)**, đảm bảo khả năng mở rộng, tính ổn định và bảo mật dữ liệu.

## Chức năng chính

- **Quản lý Công ty & Khách hàng (Accounts & Contacts):** Lưu trữ hồ sơ doanh nghiệp, danh bạ người liên hệ và lịch sử giao dịch tập trung.
- **Quản lý Quy trình Bán hàng (Sales Pipeline):** Theo dõi trạng thái cơ hội kinh doanh theo từng giai đoạn, cập nhật tiến độ và giá trị hợp đồng.
- **Quản lý Hoạt động & Lịch trình (Activities & Tasks):** Ghi nhận cuộc gọi, cuộc họp, ghi chú chăm sóc khách hàng và nhắc nhở công việc.
- **Xác thực & Phân quyền (Authentication & RBAC):** Quản lý đăng nhập an toàn và phân quyền truy cập chức năng theo vai trò người dùng.
- **Lưu trữ & Vận hành trên Đám mây (AWS Integration):** Tích hợp lưu trữ tài liệu, cơ sở dữ liệu đám mây và quy trình triển khai tự động hóa.

## Kiến trúc công nghệ

| Lớp hệ thống | Công nghệ & Hạ tầng |
| :--- | :--- |
| **Frontend** | React, TypeScript, Tailwind CSS |
| **Backend** | .NET (`CRM.Api`), RESTful API |
| **Database** | PostgreSQL |
| **Cloud & DevOps** | AWS (EC2, RDS, S3, VPC, CloudFront), Docker, Nginx, GitHub Actions |

## Thành viên thực hiện

| Họ và tên | Vai trò & Phụ trách |
| :--- | :--- |
| **Trương Bình Minh** | Phát triển Frontend và xây dựng Backend API |
| **Bùi Công Thiệt** | Thiết kế kiến trúc hệ thống, Cơ sở dữ liệu (Database), Docker và triển khai hạ tầng AWS |

## Hướng dẫn cài đặt & Khởi chạy

### 1. Yêu cầu môi trường

Trước khi cài đặt, cần chuẩn bị các công cụ sau:

- [Git](https://git-scm.com/)
- [Node.js](https://nodejs.org/) (v18+)
- [.NET SDK](https://dotnet.microsoft.com/) (v8.0 hoặc v10.0)
- [PostgreSQL](https://www.postgresql.org/)
- [Docker & Docker Compose](https://www.docker.com/) *(nếu chạy qua container)*

### 2. Tải mã nguồn

```bash
git clone <link-repository-cua-du-an>
cd Cloud-CRM
```

### 3. Cấu hình môi trường

- **Frontend:** Tạo tệp `.env` trong thư mục `./Frontend` và khai báo địa chỉ Backend API.

  Ví dụ:

  ```env
  VITE_API_URL=http://localhost:5000
  ```

- **Backend:** Cập nhật chuỗi kết nối cơ sở dữ liệu (`ConnectionStrings`) và thông số dịch vụ AWS trong tệp `appsettings.Development.json` tại `./Backend/CRM.Api`.

### 4. Cài đặt & Chạy trực tiếp (Local)

**Bước 1 — Khởi chạy Backend (`./Backend/CRM.Api`):**

```bash
cd Backend/CRM.Api
dotnet restore
dotnet run
```

**Bước 2 — Khởi chạy Frontend (`./Frontend`):**

Mở một cửa sổ Terminal mới và thực hiện:

```bash
cd Frontend
npm install
npm run dev
```

## Bản quyền & Liên hệ

> **Thông báo bản quyền:** Dự án hiện tại **không phải là mã nguồn mở**. Mọi hành vi sao chép, phân phối hoặc khai thác mã nguồn vì mục đích thương mại khi chưa có sự cho phép của nhóm tác giả đều vi phạm quyền sở hữu trí tuệ.

Mọi thắc mắc hoặc nhu cầu trao đổi hợp tác, vui lòng liên hệ:

- **Email:** `2451012100thiet@ou.edu.vn`
- **GitHub:** [github.com/ThietBuiCong](https://github.com/ThietBuiCong)