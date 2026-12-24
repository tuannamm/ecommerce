# MongoDB Full-Text Search (ôn phỏng vấn)

## Mục lục

1. [Full-text search là gì?](#1-full-text-search-là-gì)
2. [Áp dụng trong dự án](#2-áp-dụng-trong-dự-án)
3. [Cú pháp `$search`](#3-cú-pháp-search)
4. [Xếp hạng kết quả](#4-xếp-hạng-kết-quả)
5. [Giới hạn và lưu ý](#5-giới-hạn-và-lưu-ý)
6. [So sánh `$text`, regex, Atlas Search](#6-so-sánh-text-regex-atlas-search)
7. [Lỗi đã gặp](#7-lỗi-đã-gặp)
8. [Câu hỏi phỏng vấn](#8-câu-hỏi-phỏng-vấn)

## 1. Full-text search là gì?

Tìm theo **từ** bên trong nội dung văn bản, thay vì so khớp nguyên giá trị của field.

MongoDB làm việc này bằng **text index**, một dạng **inverted index** (chỉ mục đảo ngược): thay vì "document chứa những từ nào", index lưu "từ này nằm ở những document nào".

```
doc1: "Áo thun cotton"        ao     -> doc1, doc2
doc2: "Áo khoác"              thun   -> doc1
                              cotton -> doc1
                              khoac  -> doc2
```

Khi tìm, MongoDB tra từ trong index, không phải đọc từng document.

## 2. Áp dụng trong dự án

**Khai báo index** (`src/models/product.model.ts`):

```ts
productSchema.index({ product_name: 'text', product_description: 'text' });
```

**Query** (`src/models/repositories/product.repo.ts`):

```ts
export const searchProductByUser = async ({ keySearch }: { keySearch: string }) => {
    return await product
        .find(
            { $text: { $search: keySearch }, isPublished: true }, // điều kiện lọc
            { score: { $meta: 'textScore' } },                    // projection: thêm điểm
        )
        .sort({ score: { $meta: 'textScore' } })                  // khớp nhất đứng đầu
        .limit(50)
        .lean()
        .exec();
};
```

- `isPublished: true`: người mua không được thấy sản phẩm draft.
- `.lean()`: trả về object thường thay vì Mongoose document, nhẹ và nhanh hơn khi chỉ đọc.
- API: `GET /v1/api/product/search/:keySearch`, không cần đăng nhập (vẫn cần `x-api-key`). Trả tối đa 50 kết quả, chưa có phân trang bằng `skip`.

## 3. Cú pháp `$search`

| Chuỗi tìm | Ý nghĩa |
|---|---|
| `ao thun` | có `ao` **hoặc** `thun` |
| `"ao thun"` (nằm trong ngoặc kép) | đúng cụm `ao thun` |
| `ao -thun` | có `ao`, loại kết quả có `thun` |

`$search` nhận **chuỗi**, không nhận `RegExp`. Mặc định không phân biệt hoa thường và dấu (`ao` khớp `áo`).

Quy tắc cần nhớ:

- Các từ rời nhau được nối bằng **OR**.
- Cụm từ phải viết kèm ngoặc kép đã escape: `"\"ao thun\""`.
- Có cụm từ **và** từ lẻ (`"\"ao thun\" cotton"`): chỉ trả về document chứa cụm từ.
- Chỉ toàn từ phủ định (`-thun`): **không trả về gì**.
- `-` đứng trước từ là phủ định; `-` nằm giữa từ (`pre-market`) chỉ là dấu tách từ.

Tùy chọn của `$text`:

```js
{ $text: { $search: '...', $language: 'none', $caseSensitive: false, $diacriticSensitive: false } }
```

`$caseSensitive` và `$diacriticSensitive` mặc định `false`; bật lên có thể làm chậm.

## 4. Xếp hạng kết quả

`textScore` cho biết document khớp đến mức nào. Có thể đặt **trọng số** để khớp ở tên quan trọng hơn khớp ở mô tả:

```ts
productSchema.index(
    { product_name: 'text', product_description: 'text' },
    { weights: { product_name: 10, product_description: 1 } },
);
```

Dự án **chưa** đặt trọng số, nên hai field có trọng số bằng nhau (1).

## 5. Giới hạn và lưu ý

- Mỗi collection chỉ có **một** text index (nhưng index đó gồm được tối đa 32 field).
- Không có text index thì `$text` báo lỗi.
- Đổi định nghĩa index (field, trọng số, ngôn ngữ) thì phải **xóa index cũ** rồi tạo lại.
- Không tìm được một phần từ (`thu` không ra `thun`) và không sửa lỗi gõ sai.
- Ngôn ngữ mặc định là tiếng Anh: có rút gọn về từ gốc (`running` khớp `run`) và bỏ qua từ phổ biến (stop words như `the`, `an`, `to`). MongoDB không hỗ trợ tiếng Việt; có thể đặt `{ default_language: 'none' }` để tắt hai xử lý này.
- Index làm đọc nhanh hơn nhưng làm **ghi chậm hơn** và tốn thêm dung lượng. Text index thường khá lớn.
- Trong aggregation, `$match` chứa `$text` phải là stage đầu tiên, và chỉ sau stage đó mới lấy được `textScore`.

### 5.1 Ràng buộc của `$text`

- Mỗi query chỉ có một `$text`.
- Không dùng trong `$nor` hoặc `$elemMatch`. Trong aggregation còn không dùng trong `$or`, `$not`.
- Dùng trong `$or` của `find` thì mọi nhánh đều phải có index.
- Không dùng được `hint()`, sort `$natural`, hoặc toán tử cần index đặc biệt khác như `$near`.
- Không dùng trên view.
- Không tự sắp xếp theo điểm: phải gọi `.sort` với `textScore`.
- Từ MongoDB 8.3, bước `TextOr` bị giới hạn 100 MB; vượt quá thì cần `allowDiskUse: true`.

### 5.2 Ràng buộc và tùy chọn của text index

- **Compound index:** ghép được với key thường (`{ product_type: 1, product_name: 'text' }`). Nếu có key đứng **trước** key text thì query bắt buộc lọc bằng (`=`) trên key đó. Các key text phải nằm liền nhau. Không ghép với multikey hoặc geo.
- **Wildcard:** `{ '$**': 'text' }` index mọi field kiểu chuỗi; tiện nhưng ghi chậm hơn.
- **Sparse:** text index luôn sparse, document thiếu field thì không có trong index.
- **`language_override`:** cho mỗi document tự khai ngôn ngữ (mặc định đọc field `language`).
- **Collation:** không hỗ trợ; collection có collation riêng thì tạo index với `{ collation: { locale: 'simple' } }`.
- Text index không cover query và không giúp sort nhanh hơn.
- Phiên bản index mặc định là 3 (từ MongoDB 3.2).

Đổi index:

```js
db.products.getIndexes();
db.products.dropIndex('product_name_text_product_description_text');
// rồi khởi động lại app để Mongoose tạo index mới
```

## 6. So sánh `$text`, regex, Atlas Search

| | `$text` | Regex | Atlas Search |
|---|---|---|---|
| Tìm một phần từ | Không | Có | Có (cấu hình autocomplete) |
| Sai chính tả | Không | Không | Có (fuzzy) |
| Xếp hạng độ khớp | Có | Không | Có |
| Tốc độ với dữ liệu lớn | Nhanh | Chậm nếu không neo đầu chuỗi | Nhanh |
| Cần gì thêm | Text index | Không | MongoDB Atlas hoặc bản triển khai có hỗ trợ Search |

Tài liệu MongoDB hiện **khuyến nghị dùng MongoDB Search** (stage `$search`) thay cho `$text`. MongoDB Search cho phép nhiều index trên một collection và chấm điểm tốt hơn. Trên bản tự cài (Community, Enterprise) phải tự cài và vận hành tiến trình `mongot`. Trang `$text` lại ghi `$search` chỉ có trên Atlas, nên hãy kiểm tra theo phiên bản đang dùng.

Regex neo đầu chuỗi và phân biệt hoa thường (`/^Ao/`) dùng index hiệu quả. Regex như `/thun/i` phải quét toàn bộ index hoặc collection.

Nếu dùng regex với dữ liệu người dùng nhập, phải **escape** ký tự đặc biệt để tránh lỗi và tấn công ReDoS:

```ts
const safe = keySearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const regex = new RegExp(safe, 'i');
```

## 7. Lỗi đã gặp

| Lỗi | Nguyên nhân | Cách sửa |
|---|---|---|
| `Type 'RegExp' is not assignable to type 'string'` | `$search: new RegExp(keySearch)` | `$search: keySearch` |
| Lỗi cú pháp | đặt `score` trong object điều kiện lọc | tách thành tham số thứ hai của `find` |
| Hàm trả về `undefined` | thiếu `return` | `return await ...` |

## 8. Câu hỏi phỏng vấn

**1. Text index hoạt động thế nào?**
Nó tách nội dung thành từ, chuẩn hóa (hoa thường, dấu, từ gốc, bỏ stop words) rồi lưu inverted index từ từ đến document.

**2. Vì sao không dùng regex để tìm kiếm?**
Regex không neo đầu chuỗi phải quét toàn bộ, không xếp hạng được. `$text` dùng index và có `textScore`. Đổi lại, regex tìm được một phần từ.

**3. `textScore` là gì?**
Điểm đo độ liên quan, dựa trên tần suất từ khớp và trọng số của field. Dùng `$meta: 'textScore'` để lấy và sắp xếp.

**4. Một collection có nhiều text index được không?**
Không. Chỉ một, nhưng gồm được nhiều field.

**5. Khi nào nên chuyển sang Atlas Search hoặc Elasticsearch?**
Khi cần autocomplete, chịu lỗi chính tả, phân tích ngôn ngữ tốt hơn, hoặc lọc và thống kê kết quả phức tạp. Elasticsearch đòi hỏi thêm hạ tầng và việc đồng bộ dữ liệu.

**6. Phân trang kết quả tìm kiếm thế nào?**
Dùng `skip` và `limit`. `skip` lớn sẽ chậm vì database vẫn phải đi qua các bản ghi bị bỏ.

## 9. Nguồn

Đối chiếu ngày 24/12/2026 với MongoDB Manual 9.0 (phần regex và so sánh regex ở mục 6 chưa đối chiếu):

- [Toán tử `$text`](https://www.mongodb.com/docs/manual/reference/operator/query/text/)
- [Text index](https://www.mongodb.com/docs/manual/core/indexes/index-types/index-text/)
- [Thuộc tính](https://www.mongodb.com/docs/manual/core/indexes/index-types/index-text/text-index-properties/) và [ràng buộc](https://www.mongodb.com/docs/manual/core/indexes/index-types/index-text/text-index-restrictions/)
- [Trọng số và điểm](https://www.mongodb.com/docs/manual/core/indexes/index-types/index-text/control-text-search-results/)
- [Ngôn ngữ được hỗ trợ](https://www.mongodb.com/docs/manual/reference/text-search-languages/)
- [`$text` trong aggregation](https://www.mongodb.com/docs/manual/tutorial/text-search-in-aggregation/)
