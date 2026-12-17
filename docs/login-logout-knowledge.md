# Kiến thức flow Login / Logout (ôn phỏng vấn)

Dự án: Node.js + Express 5 + TypeScript + MongoDB (Mongoose) + JWT RS256.

---

## 1. Tổng quan kiến trúc

```
Client ─► app.ts (helmet, compression, express.json)
       ─► routes/index.ts: checkAuth (x-api-key) ─► permission('0000')
       ─► routes/access/index.ts
            ├─ POST /shop/signup   (công khai)
            ├─ POST /shop/login    (công khai)
            ├─ router.use(authentication)   ← cổng xác thực token
            └─ POST /shop/logout   (được bảo vệ)
       ─► asyncHandler ─► Controller ─► Service ─► Model
       lỗi ─► .catch(next) ─► error handler cuối app.ts ─► { status, code, message }
```

Phân tầng: **route** (định tuyến) → **controller** (nhận/trả HTTP) → **service** (logic nghiệp vụ) → **model** (truy cập DB).

---

## 2. Flow Login: `POST /api/v1/shop/login`

```mermaid
flowchart TD
    A([POST /shop/login<br/>x-api-key, email, password, refreshToken?]) --> B{checkAuth + permission}
    B -- Sai --> E403[403]
    B -- Qua --> F{findOne email có shop?}
    F -- Không --> E401[401 Authentication error]
    F -- Có --> G{bcrypt.compare đúng?}
    G -- Không --> E401
    G -- Có --> H[generateKeyPairSync RSA 2048]
    H --> I[createTokenPair RS256<br/>access 2 ngày, refresh 7 ngày]
    I --> K[(upsertKeyToken<br/>$set publicKey, privateKey, refreshToken<br/>$addToSet refreshTokenUsed)]
    K --> OK([200 shop + tokens])
```

Các bước:
1. Tìm shop theo email. Không có → 401.
2. `bcrypt.compare(password, hash)`. Sai → 401 (cùng message với bước 1).
3. Tạo cặp key RSA mới, ký access token và refresh token bằng `privateKey`.
4. Upsert document trong collection `keys`: ghi `publicKey`, `privateKey`, `refreshToken` hiện tại; nếu client gửi refresh token cũ thì đẩy vào `refreshTokenUsed`.
5. Trả về `{ shop: { _id, name, email }, tokens }`.

---

## 3. Flow Logout: `POST /api/v1/shop/logout`

```mermaid
flowchart TD
    A([POST /shop/logout<br/>x-api-key, x-client-id, authorization]) --> B{checkAuth + permission}
    B -- Sai --> E403[403]
    B -- Qua --> C{x-client-id hợp lệ?}
    C -- Không --> E1[401 Invalid request]
    C -- Có --> D{có keyStore?}
    D -- Không --> E2[401 Not found keyStore]
    D -- Có --> G{jwt.verify bằng publicKey?}
    G -- Sai --> E3[401 Invalid token]
    G -- Đúng --> H{decoded.userId == x-client-id?}
    H -- Không --> E4[401 Invalid userId]
    H -- Có --> K[(removeKeyById: xoá keyStore)]
    K --> OK([200 Logout success])
```

Logout = **xoá document keyStore** của user. Không còn `publicKey` thì mọi access token và refresh token đã cấp đều không verify được, dù chưa hết hạn.

---

## 4. Middleware `authentication`

Mục đích: xác định **người gọi là ai** và còn hiệu lực không, trước khi vào logic nghiệp vụ.

1. Lấy `userId` từ header `x-client-id`, kiểm tra là ObjectId hợp lệ.
2. Tìm keyStore của user. Không có → coi như chưa login hoặc đã logout.
3. Lấy access token từ header `authorization`.
4. `jwt.verify(token, keyStore.publicKey, { algorithms: ['RS256'] })`.
5. Đối chiếu `decoded.userId === x-client-id`.
6. Gắn `req.keyStore`, `req.user` rồi `next()`.

Phạm vi áp dụng:
- Chỉ route đăng ký **sau** `router.use(authentication)` mới bị kiểm tra (Express chạy middleware theo thứ tự khai báo).
- `signup`, `login` đặt trước nên công khai.
- Router khác (sản phẩm, giỏ hàng…) phải tự gắn `authentication`.
- Mọi request sau login phải gửi đủ: `x-api-key`, `x-client-id`, `authorization`.

---

## 5. Các khái niệm cần nắm

### 5.1 Mật khẩu
- Chỉ lưu **hash** (bcrypt, salt rounds = 10), kiểm tra bằng `compare`. Hash không giải ngược được.
- bcrypt chậm có chủ đích để chống brute force.
- Email không tồn tại và sai mật khẩu trả **cùng một lỗi** → chống **user enumeration**.

### 5.2 JWT và RS256
- JWT gồm `header.payload.signature`. Payload chỉ được mã hoá base64, **không bí mật**, nên không để thông tin nhạy cảm.
- **RS256** là bất đối xứng: ký bằng `privateKey`, verify bằng `publicKey`.
- HS256 là đối xứng: một secret dùng cho cả ký và verify.
- Dự án tạo **cặp key riêng cho từng user** và lưu trong DB.
- Access token sống ngắn (2 ngày), refresh token sống dài (7 ngày).
- Nên chỉ định `algorithms` khi verify để tránh tấn công đổi thuật toán (`alg: none`).

### 5.3 Access token và refresh token
- **Access token**: gửi kèm mọi request để chứng minh danh tính, hạn ngắn để giảm thiệt hại nếu bị lộ.
- **Refresh token**: chỉ dùng để xin cặp token mới khi access token hết hạn, hạn dài.
- `refreshToken` (hiện tại) và `refreshTokenUsed` (các token đã dùng) cho phép phát hiện **reuse**: token cũ bị dùng lại là dấu hiệu bị đánh cắp, khi đó nên huỷ toàn bộ phiên.

### 5.4 Hai lớp xác thực
| | API key | Access token |
|---|---|---|
| Nhận diện | Ứng dụng client (web, mobile…) | Người dùng |
| Header | `x-api-key` | `authorization` + `x-client-id` |
| Bí mật? | Không (nằm trong app client) | Có |
| Tạo khi | Admin tạo thủ công cho mỗi client | Mỗi lần login |

- Người dùng cuối **không** lấy API key; dev nhúng key vào cấu hình app.
- API key dùng để chặn client lạ và phân quyền (`permissions`), khoá nhanh bằng `status: false`.

### 5.5 Mongoose / MongoDB
- `findOneAndUpdate` + `{ upsert: true, new: true }`: tạo nếu chưa có, cập nhật nếu có, trả document mới.
- `$set` ghi đè field, `$addToSet` thêm vào mảng không trùng, `$push` thêm vào mảng (có thể trùng), `$pull` gỡ phần tử.
- Không thể `$pull` và `$push` cùng một field trong một update (xung đột đường dẫn). Tách field ra là cách tránh.
- `.lean()` trả plain object, nhanh hơn và nhẹ hơn document Mongoose.
- Chuỗi userId phải chuyển sang `ObjectId` khi so khớp; kiểm tra `Types.ObjectId.isValid` trước để tránh `CastError` thành lỗi 500.

### 5.6 Express
- Middleware chạy theo **thứ tự khai báo**; gọi `next()` để đi tiếp, trả response để dừng.
- `router.use(mw)` áp dụng cho các route khai báo **sau** nó trong router đó.
- Express 5 tự chuyển promise bị reject tới error handler, **nhưng chỉ khi handler trả về promise**.
- Wrapper `asyncHandler` phải `return fn(req, res, next).catch(next)`. Nếu quên `return` và `.catch`, lỗi `throw` trong hàm async không tới error handler: request treo và có thể gây unhandled rejection.
- Error handler có 4 tham số `(err, req, res, next)` và đặt **cuối cùng**.

### 5.7 Xử lý lỗi và response thống nhất
- `ErrorResponse extends Error` có thêm `status`; các lớp con: `BadRequestError` (400), `AuthFailureError` (401), `ForbiddenError` (403), `ConflictRequestError` (409).
- `SuccessResponse`, `OK`, `CREATED` đóng gói `{ message, status, metadata }` và có `send(res)`.
- Dùng bảng mã HTTP và reason phrase tập trung thay vì viết tay từng nơi.
- Lợi ích: service chỉ cần `throw`, định dạng JSON thống nhất ở một chỗ.

### 5.8 TypeScript
- `declare global { namespace Express { interface Request { ... } } }` để thêm `objKey`, `keyStore`, `user` vào `req` mà vẫn đúng type.
- `InferSchemaType<typeof schema>` suy ra kiểu từ schema Mongoose.
- `Awaited<ReturnType<typeof fn>>` lấy kiểu kết quả của hàm async.

---

## 6. Trạng thái dữ liệu (collection `keys`)

```
Sau login   : { users, publicKey, privateKey, refreshToken: R1, refreshTokenUsed: [] }
Login lại   : { ..., publicKey/privateKey MỚI, refreshToken: R2, refreshTokenUsed: [R1] }
              (R1 chỉ được thêm nếu client gửi R1 lúc login)
Sau logout  : document bị xoá → mọi token cũ vô hiệu
```

Hệ quả của thiết kế hiện tại:
- Mỗi user chỉ có một keyStore → login ở thiết bị mới làm token thiết bị cũ mất hiệu lực.
- Muốn nhiều thiết bị phải lưu mỗi phiên một key riêng.

---

## 7. Câu hỏi phỏng vấn thường gặp

**1. Vì sao dùng RS256 thay vì HS256?**
RS256 tách quyền ký (private) khỏi quyền verify (public). Service khác có thể verify mà không giữ khả năng phát hành token. Với HS256, ai verify được cũng ký được.

**2. Logout với JWT stateless như thế nào?**
JWT không thu hồi được trước hạn. Dự án giải quyết bằng cách lưu `publicKey` trong DB và xoá khi logout, nên verify thất bại. Cách khác là blacklist token hoặc dùng token sống rất ngắn.

**3. Khác nhau giữa access token và refresh token?**
Access token ngắn hạn, gửi mọi request. Refresh token dài hạn, chỉ gửi tới endpoint cấp token mới, nên ít bị lộ hơn.

**4. `refreshTokenUsed` dùng làm gì?**
Phát hiện token reuse: nếu refresh token đã dùng bị gửi lại, có khả năng bị đánh cắp, hệ thống huỷ phiên và buộc đăng nhập lại.

**5. Vì sao login sai email và sai mật khẩu trả cùng lỗi?**
Chống user enumeration: kẻ tấn công không dò được email nào đã đăng ký.

**6. API key khác access token thế nào?**
API key nhận diện ứng dụng, không bí mật. Access token nhận diện người dùng, bí mật, có hạn.

**7. Vì sao cần cả `x-client-id` lẫn token?**
`x-client-id` cho biết cần lấy `publicKey` của ai để verify (key theo từng user). Sau verify phải đối chiếu `userId` trong token với `x-client-id`.

**8. Middleware Express hoạt động ra sao?**
Chạy tuần tự theo thứ tự khai báo; mỗi middleware gọi `next()` hoặc kết thúc response. Lỗi được chuyển tới error handler 4 tham số.

**9. Vì sao `asyncHandler` phải `return` promise?**
Để Express (và `.catch(next)`) bắt được rejection. Thiếu thì lỗi trong hàm async bị bỏ qua.

**10. `upsert` là gì và vì sao dùng?**
Update nếu có, insert nếu chưa. Gom hai thao tác thành một lệnh nguyên tử, tránh race condition giữa kiểm tra và tạo.

**11. `privateKey` lưu trong DB có an toàn không?**
Là điểm yếu: ai đọc được DB có thể ký token giả. Production nên mã hoá, dùng KMS/HSM, hoặc chỉ lưu `publicKey` và giữ `privateKey` ở nơi an toàn hơn.

**12. Mật khẩu nên bảo vệ thế nào?**
Hash bằng thuật toán chậm có salt (bcrypt, argon2), không lưu plaintext, giới hạn số lần thử (rate limit), validate đầu vào.

---

## 8. Giới hạn hiện tại / việc làm tiếp

- `POST /shop/refresh-token` (body `refreshToken`) cấp cặp token mới; token đã dùng mà gửi lại thì xoá keyStore và trả 403.
- Access token và refresh token ký cùng key, `authentication` chưa phân biệt được: refresh token vẫn dùng được như access token.
- Một user chỉ có một keyStore, chưa hỗ trợ nhiều thiết bị.
- Chưa validate body (định dạng email, độ dài mật khẩu).
- `privateKey` lưu thẳng trong DB.
- Chưa có rate limit cho login.
- Collection `keys` cũ (trước khi tách `refreshToken` thành String) cần xoá hoặc migrate.
