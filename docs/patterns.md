# Design Patterns: ghi chú học và ôn phỏng vấn

## Mục lục

1. Factory Pattern

---

## 1. Factory Pattern

### 1.1 Là gì?

Factory pattern là nhóm mẫu thiết kế **khởi tạo** (creational). Nơi gọi không tự `new` từng class cụ thể mà nhờ một "nhà máy" tạo object dựa trên thông tin đầu vào (ví dụ `type`).

```ts
// Không có factory: controller phải biết mọi class
if (type === 'Clothing') await new Clothing(body).createProduct();
else if (type === 'Electronics') await new Electronics(body).createProduct();

// Có factory: controller chỉ biết một chỗ
await ProductFactory.createProduct(type, body);
```

### 1.2 Ba biến thể thường gặp

| Biến thể | Cách làm | Dùng khi |
|---|---|---|
| Simple Factory | Một hàm `switch`/map chọn class | Số loại ít, một họ object |
| Factory Method | Class cha khai báo method tạo object, mỗi class con quyết định tạo gì | Việc tạo gắn với hành vi của class con |
| Abstract Factory | Một factory tạo ra cả **bộ** object đi cùng nhau | Nhiều họ sản phẩm phải khớp nhau |

Simple Factory không nằm trong 23 mẫu của GoF, hai biến thể còn lại thì có.

### 1.3 Áp dụng trong `product.service.ts`

Code hiện tại là **Simple Factory** kết hợp kế thừa:

```
ProductFactory.createProduct(type, payload)
        │
        ├── 'Clothing'    → new Clothing(payload).createProduct()
        └── 'Electronics' → new Electronics(payload).createProduct()

Product              (field chung, lưu vào Products)
 ├── Clothing        (lưu attributes vào clothes, rồi gọi super.createProduct())
 └── Electronics     (lưu attributes vào electronics, rồi gọi super.createProduct())
```

- `ProductFactory`: chọn class theo `type`.
- `Product`: phần dùng chung.
- Class con: ghi đè `createProduct()` (đa hình).

### 1.4 Ưu và nhược điểm

**Ưu:** nơi gọi không phụ thuộc class cụ thể; logic tạo nằm một chỗ; mỗi loại sản phẩm tách riêng, dễ test.

**Nhược:** thêm nhiều class; với `switch`, thêm loại mới vẫn phải sửa factory (chưa đúng Open/Closed).

**Không nên dùng** khi chỉ có một loại object, hoặc các loại chỉ khác nhau vài giá trị dữ liệu.

### 1.5 Nâng cấp: đăng ký bằng map thay cho `switch`

```ts
// đặt sau khi đã khai báo Clothing và Electronics
const registry: Record<string, new (data: ProductData) => Product> = {
  Clothing,
  Electronics,
};

export class ProductFactory {
  static async createProduct(type: string, payload: ProductData) {
    const ProductClass = Object.hasOwn(registry, type) ? registry[type] : undefined;
    if (!ProductClass) throw new BadRequestError(`Invalid Product Types ${type}`);
    return new ProductClass(payload).createProduct();
  }
}
```

Thêm loại mới chỉ cần viết class và thêm một dòng vào `registry`. `Object.hasOwn` chặn các `type` như `toString`.

### 1.6 Cần sửa trong code hiện tại

1. **`Furniture`** có trong enum của schema nhưng factory chưa hỗ trợ.
2. **Không có transaction**: nếu tạo product lỗi, document attributes bị mồ côi.
3. `brand: { require: true }` phải là `required: true`, hiện `brand` không bắt buộc.
4. `product_shop` đang `ref: 'User'`, nhưng model shop được đăng ký với tên `'shop'`, nên `populate` sẽ không lấy được shop.
5. `payload: any` nên đổi thành `ProductData`.

### 1.7. Câu hỏi phỏng vấn

**Factory pattern giải quyết vấn đề gì?**
Tách việc tạo object khỏi nơi sử dụng, để nơi gọi không phụ thuộc vào class cụ thể.

**Simple Factory khác Factory Method thế nào?**
Simple Factory dùng một hàm `switch`/map để chọn class. Factory Method để class con ghi đè method tạo object.

**Factory Method khác Abstract Factory thế nào?**
Factory Method tạo một loại sản phẩm. Abstract Factory tạo cả một họ sản phẩm phải đi cùng nhau.

**Factory liên quan gì đến Open/Closed Principle?**
Code nên mở để mở rộng, đóng để sửa đổi. Với `switch`, thêm loại mới phải sửa factory; dùng registry thì chỉ cần đăng ký thêm class.

**Khi nào không nên dùng?**
Khi chỉ có một loại object, hoặc các loại chỉ khác nhau về dữ liệu.
