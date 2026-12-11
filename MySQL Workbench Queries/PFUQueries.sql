CREATE DATABASE pfu_system;

use pfu_system;

CREATE TABLE users (
	id INT AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(50) NOT NULL, 
    last_name VARCHAR(50) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    acc_role ENUM('admin', 'staff') NOT NULL DEFAULT 'staff',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login_at TIMESTAMP NULL DEFAULT NULL
);

CREATE TABLE categories (
	id INT AUTO_INCREMENT PRIMARY KEY,
    category_name VARCHAR(80) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE products (
	id INT AUTO_INCREMENT PRIMARY KEY,
    product_name VARCHAR(150) NOT NULL,
    category_id INT,
    product_description TEXT,
    image_url VARCHAR(255),
    price DECIMAL(10.2) NOT NULL,
    sizes JSON,
    colors JSON,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

CREATE TABLE product_variants (
	id INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    sku VARCHAR(50) NOT NULL UNIQUE,
    size VARCHAR(30) NOT NULL,
    color VARCHAR(30) NOT NULL,
    stock INT NOT NULL DEFAULT 0,
    low_stock_threshold INT NOT NULL DEFAULT 5,
    UNIQUE (product_id, size, color),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE customers (
	id INT AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    email VARCHAR(50) UNIQUE,
    phone VARCHAR(50),
    address TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE orders (
	id INT AUTO_INCREMENT PRIMARY KEY,
    customers_id INT NOT NULL,
    handled_by INT,
    status ENUM('pending', 'paid', 'packed', 'shipped', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
    total_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
    shipping_address TEXT NOT NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customers_id) REFERENCES customers(id) ON DELETE RESTRICT,
    FOREIGN KEY (handled_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE order_items (
	id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
	variant_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE RESTRICT
);

SELECT o.id, c.first_name AS customer, o.status, o.total_amount
FROM orders o
JOIN customers c ON c.id = o.customers_id;		



ALTER TABLE products
MODIFY COLUMN product_name VARCHAR(150) NOT NULL UNIQUE;

SELECT * FROM order_items;
SELECT * FROM users;

SELECT * FROM products;

ALTER TABLE customers ADD COLUMN city VARCHAR(80) AFTER address;
ALTER TABLE customers ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE customers ADD COLUMN password_hash VARCHAR(255) NULL;

INSERT INTO customers (first_name, last_name, email, phone, address, city)
VALUES ('Maria', 'Santos', 'maria@email.com', '09171234567', '12 Rizal St.', 'Las Piñas');

SELECT * FROM customers;


INSERT INTO orders (customers_id, handled_by, shipping_address)
VALUES 
(4, 2, 'Las Pinas'),
(5, 2, 'San Pedro'),
(6, 2, 'Binan'),
(7, 2, 'Santa Rosa'),
(8, 2, 'Muntinlupa'),
(9, 2, 'Bacoor'),
(10, 2, 'Calamba'),
(11, 2, 'Paranaque');



INSERT INTO order_items(order_id, variant_id, quantity, unit_price)
VALUES
(4, 42, 2, 899),
(5, 52, 5, 999),
(6, 54, 4, 99),
(7, 58, 1, 120),
(8, 62, 6, 99),
(9, 75, 1, 1599),
(10, 73, 2, 1599),
(11, 47, 3, 899); 	

	INSERT INTO orders (customers_id, handled_by, shipping_address)
VALUES 
(12, 2, 'Caloocan');

ALTER TABLE customers
  ADD COLUMN password_hash VARCHAR(255) NULL,
  ADD COLUMN email_verified_at DATETIME NULL,
  ADD COLUMN last_login_at DATETIME NULL,
  ADD COLUMN marketing_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN deleted_at DATETIME NULL;
  
SELECT * FROM categories;


CREATE TABLE activity_log (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  action VARCHAR(40) NOT NULL,
  entity_type VARCHAR(30) NOT NULL,
  entity_id INT NULL,
  summary VARCHAR(255) NOT NULL,
  details JSON NULL,
  ip_address VARCHAR(45) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_activity_entity (entity_type, entity_id),
  INDEX idx_activity_user (user_id),
  INDEX idx_activity_created (created_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

select * from users;

ALTER TABLE orders ADD COLUMN paid_by INT NULL;
ALTER TABLE orders
  ADD CONSTRAINT fk_orders_paid_by FOREIGN KEY (paid_by) REFERENCES users(id) ON DELETE SET NULL;

UPDATE orders
SET payment_status = 'paid', paid_at = COALESCE(paid_at, created_at)
WHERE status IN ('paid', 'packed', 'shipped', 'completed') AND payment_status <> 'paid';

ALTER TABLE orders MODIFY status
  ENUM('pending','paid','confirmed','packed','shipped','completed','cancelled') NOT NULL DEFAULT 'pending';
UPDATE orders SET status = 'confirmed' WHERE status = 'paid';
ALTER TABLE orders MODIFY status
  ENUM('pending','confirmed','packed','shipped','completed','cancelled') NOT NULL DEFAULT 'pending';
  
ALTER TABLE orders ADD COLUMN completed_at DATETIME NULL;
UPDATE orders SET completed_at = created_at WHERE status = 'completed' AND completed_at IS NULL;

ALTER TABLE orders ADD COLUMN refunded_amount DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE orders MODIFY payment_status
  ENUM('unpaid','awaiting_verification','paid','failed','refunded','partially_refunded') NOT NULL DEFAULT 'unpaid';
UPDATE orders SET refunded_amount = total_amount WHERE payment_status = 'refunded' AND refunded_amount = 0;

ALTER TABLE stock_movements MODIFY reason
  ENUM('order_placed','order_cancelled','manual_adjustment','restock','return_restock') NOT NULL;

-- Colour tag per product image, so the storefront can show the photos that match
-- the colour the customer picked (see backend/src/controllers/productImages.controller.js).
ALTER TABLE product_images ADD COLUMN color VARCHAR(50) NULL AFTER url;

CREATE TABLE order_returns (
  id INT AUTO_INCREMENT PRIMARY KEY,
  return_number VARCHAR(30) NULL UNIQUE,
  order_id INT NOT NULL,
  customer_id INT NOT NULL,
  status ENUM('requested','approved','received','completed','rejected','cancelled') NOT NULL DEFAULT 'requested',
  reason ENUM('damaged','wrong_item','wrong_size','not_as_described','other') NOT NULL,
  details TEXT NULL,
  resolution ENUM('refund','replacement') NULL,
  staff_note TEXT NULL,
  refund_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  refunded_at DATETIME NULL,
  handled_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_returns_order (order_id),
  INDEX idx_returns_status (status),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
  FOREIGN KEY (handled_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE order_return_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  return_id INT NOT NULL,
  order_item_id INT NOT NULL,
  variant_id INT NOT NULL,
  quantity INT NOT NULL,
  disposition ENUM('restock','discard') NULL,
  FOREIGN KEY (return_id) REFERENCES order_returns(id) ON DELETE CASCADE,
  FOREIGN KEY (order_item_id) REFERENCES order_items(id) ON DELETE RESTRICT,
  FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE RESTRICT
);

INSERT INTO store_settings (setting_key, setting_value) VALUES
  ('return_window_days', '7'),
  ('return_instructions', 'Pack the item(s) with their tags and the original packaging, write your return number on the parcel, and send it to: PFU Clothing Line, YOUR ADDRESS HERE.');

CREATE TABLE order_return_images (
  id INT AUTO_INCREMENT PRIMARY KEY,
  return_id INT NOT NULL,
  filename VARCHAR(120) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_return_images_return (return_id),
  FOREIGN KEY (return_id) REFERENCES order_returns(id) ON DELETE CASCADE
);

CREATE TABLE product_reviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  customer_id INT NOT NULL,
  rating TINYINT NOT NULL,
  title VARCHAR(120) NULL,
  body TEXT NULL,
  status ENUM('published','hidden') NOT NULL DEFAULT 'published',
  moderation_note VARCHAR(255) NULL,
  moderated_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_review_product_customer (product_id, customer_id),
  INDEX idx_reviews_product (product_id, status, created_at),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  FOREIGN KEY (moderated_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE product_review_images (
  id INT AUTO_INCREMENT PRIMARY KEY,
  review_id INT NOT NULL,
  url VARCHAR(255) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  INDEX idx_review_images_review (review_id),
  FOREIGN KEY (review_id) REFERENCES product_reviews(id) ON DELETE CASCADE
);

-- Storefront visit counter (one row per visit; a visitor is deduplicated for 30 minutes)
CREATE TABLE site_visits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  visitor_id VARCHAR(64) NOT NULL,
  page_path VARCHAR(255) NOT NULL DEFAULT '/',
  user_agent VARCHAR(255) NULL,
  visited_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_site_visits_visited_at (visited_at),
  INDEX idx_site_visits_visitor_time (visitor_id, visited_at)
);
