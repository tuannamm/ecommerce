# Design Patterns: ghi chú học và ôn phỏng vấn

## Mục lục

1. Factory Pattern
2. Strategy Pattern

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

Code là **Simple Factory** dùng registry, kết hợp kế thừa:

```
ProductFactory.createProduct(type, payload)
        │
        └── productRegistry.get(type) → new ProductClass(payload).createProduct()

Product              (field chung, lưu vào products)
 ├── Clothing        (lưu attributes vào clothes)
 ├── Electronics     (lưu attributes vào electronics)
 └── Furniture       (lưu attributes và product_shop vào furnitures)
```

- `ProductFactory`: chọn class theo `type`.
- `Product`: phần dùng chung.
- Class con: ghi đè `createProduct()`, lưu attributes rồi gọi `super.createProduct(_id)`.

### 1.4 Ưu và nhược điểm

**Ưu:** nơi gọi không phụ thuộc class cụ thể; logic tạo nằm một chỗ; mỗi loại sản phẩm tách riêng, dễ test.

**Nhược:** thêm nhiều class; với `switch`, thêm loại mới vẫn phải sửa factory (chưa đúng Open/Closed).

**Không nên dùng** khi chỉ có một loại object, hoặc các loại chỉ khác nhau vài giá trị dữ liệu.

### 1.5 Từ `switch` sang registry

```ts
// Trước: thêm loại mới phải sửa thân createProduct
switch (type) {
  case 'Clothing': return new Clothing(payload).createProduct();
  // ...
}

// Sau: createProduct không đổi nữa, chỉ cần đăng ký thêm
ProductFactory.registerProductType('Furniture', Furniture);
```

Lệnh đăng ký phải đặt **sau** khai báo class, vì class không được hoisting. Dùng `Map` nên `type` như `toString` cũng bị từ chối đúng.

### 1.6 Cần sửa trong code hiện tại

1. **Không có transaction**: nếu tạo product lỗi, document attributes bị mồ côi.
2. `clothing` và `electronic`: `require: true` phải là `required: true`, hiện `brand` không bắt buộc (`furniture` đã đúng).
3. `productSchema.product_shop` đang `ref: 'User'`, phải là `'shop'` (`furniture` đã đúng).
4. Chỉ `Furniture` lưu `product_shop` vào collection attributes; `Clothing` và `Electronics` thì chưa.

### 1.7 Câu hỏi phỏng vấn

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

---

## 2. Strategy Pattern

### 2.1 Là gì?

Mẫu thiết kế **hành vi** (behavioral): tách nhiều cách làm cùng một việc thành các đối tượng riêng, cùng một interface, rồi chọn cách cần dùng lúc runtime.

Ba thành phần:
- **Strategy**: interface chung.
- **Concrete Strategy**: từng cách làm cụ thể.
- **Context**: giữ hoặc chọn strategy và gọi nó qua interface.

### 2.2 Áp dụng trong `product.service.ts`

| Thành phần | Trong code |
|---|---|
| Strategy | `ProductClass` (có `createProduct()`) |
| Concrete Strategy | `Clothing`, `Electronics`, `Furniture` |
| Context | `ProductFactory.createProduct` |
| Chọn strategy | `productRegistry.get(type)` |

```ts
type ProductClass = new (data: ProductData) => { createProduct(): Promise<object> };
private static productRegistry = new Map<string, ProductClass>();
```

**Lưu ý khi phỏng vấn:** đoạn code này vẫn là Factory (nó quyết định `new` class nào), đồng thời mang ý tưởng Strategy (mỗi class là một cách tạo sản phẩm, được chọn theo `type`). Strategy "đúng sách" thường tiêm strategy vào context:

```ts
class Checkout {
  constructor(private discount: (total: number) => number) {}
  total(amount: number) { return this.discount(amount); }
}

new Checkout((t) => t * 0.9).total(100); // 90
```

### 2.3 Factory và Strategy khác nhau thế nào?

| | Factory | Strategy |
|---|---|---|
| Nhóm | Creational | Behavioral |
| Trả lời câu hỏi | **Tạo** object nào? | **Làm** theo cách nào? |
| Kết quả | Một object | Một hành vi được thực thi |

### 2.4 Ưu và nhược điểm

**Ưu:** bỏ được chuỗi `if/switch`; thêm cách làm mới không sửa context; test riêng từng strategy.

**Nhược:** thêm class; người gọi hoặc registry phải biết có những strategy nào.

**Không nên dùng** khi chỉ có một hai cách làm và hiếm khi đổi.

### 2.5 Câu hỏi phỏng vấn

**Strategy pattern giải quyết vấn đề gì?**
Thay chuỗi điều kiện chọn thuật toán bằng các strategy cùng interface, thay thế được cho nhau.

**Strategy có bắt buộc dùng class không?**
Không. Trong JavaScript/TypeScript, một hàm hoặc một object chứa các hàm là đủ.

**Strategy thể hiện nguyên tắc SOLID nào?**
Chủ yếu Open/Closed. Context phụ thuộc vào interface nên còn thể hiện Dependency Inversion.

**Ví dụ thực tế?**
Phương thức thanh toán, cách tính giảm giá, cách tính phí vận chuyển, strategy đăng nhập trong Passport.js.
