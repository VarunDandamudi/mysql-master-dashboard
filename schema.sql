-- Clean up existing artifacts
/*---SPLIT---*/
DROP DATABASE IF EXISTS sql_master_demo;
/*---SPLIT---*/
CREATE DATABASE sql_master_demo;
/*---SPLIT---*/
USE sql_master_demo;

/*---SPLIT---*/
-- 1. Tables & Constraints (Foreign Keys, Unique, Check)
CREATE TABLE customers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    balance DECIMAL(10, 2) DEFAULT 1000.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

/*---SPLIT---*/
CREATE TABLE products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    stock INT DEFAULT 0,
    price DECIMAL(10, 2) NOT NULL
);

/*---SPLIT---*/
CREATE TABLE orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT,
    total_amount DECIMAL(10, 2) DEFAULT 0.00,
    status ENUM('PENDING', 'COMPLETED', 'CANCELLED') DEFAULT 'PENDING',
    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

/*---SPLIT---*/
CREATE TABLE order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT,
    product_id INT,
    quantity INT NOT NULL,
    price_at_purchase DECIMAL(10, 2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
);

/*---SPLIT---*/
CREATE TABLE audit_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    action_type VARCHAR(50),
    table_name VARCHAR(50),
    record_id INT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    details VARCHAR(255)
);

/*---SPLIT---*/
-- Seed Data
INSERT INTO products (name, stock, price) VALUES 
('Laptop', 50, 1200.00),
('Mouse', 200, 25.00),
('Keyboard', 150, 45.00),
('Monitor', 80, 300.00);

/*---SPLIT---*/
INSERT INTO customers (name, email, balance) VALUES 
('Varun Dandamudi', 'varun@example.com', 5000.00),
('Alice Smith', 'alice@example.com', 1500.00);

/*---SPLIT---*/
-- 2. Views
CREATE VIEW order_summary AS
SELECT 
    o.id AS order_id,
    c.name AS customer_name,
    o.total_amount,
    o.status,
    o.order_date
FROM orders o
JOIN customers c ON o.customer_id = c.id;

/*---SPLIT---*/
-- 3. Stored Procedures
CREATE PROCEDURE PlaceOrder(IN cust_id INT, IN prod_id INT, IN qty INT)
BEGIN
    DECLARE prod_price DECIMAL(10, 2);
    DECLARE total DECIMAL(10, 2);
    DECLARE current_stock INT;
    
    -- Check stock
    SELECT stock, price INTO current_stock, prod_price FROM products WHERE id = prod_id;
    
    IF current_stock >= qty THEN
        SET total = prod_price * qty;
        
        -- Start Transaction automatically handled by engine, but we show logic
        START TRANSACTION;
        
        -- Deduct Stock
        UPDATE products SET stock = stock - qty WHERE id = prod_id;
        
        -- Create Order
        INSERT INTO orders (customer_id, total_amount, status) VALUES (cust_id, total, 'COMPLETED');
        SET @last_order_id = LAST_INSERT_ID();
        
        -- Create Order Item
        INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) 
        VALUES (@last_order_id, prod_id, qty, prod_price);
        
        -- Update Customer Balance
        UPDATE customers SET balance = balance - total WHERE id = cust_id;
        
        COMMIT;
    ELSE
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient Stock';
    END IF;
END

/*---SPLIT---*/
-- 4. Triggers
CREATE TRIGGER after_customer_update
AFTER UPDATE ON customers
FOR EACH ROW
BEGIN
    IF OLD.balance != NEW.balance THEN
        INSERT INTO audit_logs (action_type, table_name, record_id, details)
        VALUES ('UPDATE', 'customers', OLD.id, CONCAT('Balance changed from ', OLD.balance, ' to ', NEW.balance));
    END IF;
END
