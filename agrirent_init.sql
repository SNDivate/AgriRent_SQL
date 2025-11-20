-- create DB
CREATE DATABASE IF NOT EXISTS agrirent;
USE agrirent;

-- farmers table
CREATE TABLE IF NOT EXISTS farmers (
  farmer_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100),
  phone VARCHAR(30),
  location VARCHAR(100)
);

-- equipment table
CREATE TABLE IF NOT EXISTS equipment (
  equipment_id INT AUTO_INCREMENT PRIMARY KEY,
  farmer_id INT,
  name VARCHAR(150),
  description TEXT,
  condition_status ENUM('Excellent','Good','Average','Poor') DEFAULT 'Good',
  price_per_day DECIMAL(10,2),
  available TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (farmer_id) REFERENCES farmers(farmer_id) ON DELETE SET NULL
);

-- rentals table
CREATE TABLE IF NOT EXISTS rentals (
  rental_id INT AUTO_INCREMENT PRIMARY KEY,
  equipment_id INT,
  renter_id INT,
  start_date DATE,
  end_date DATE,
  total_cost DECIMAL(12,2),
  status ENUM('Booked','Completed','Cancelled') DEFAULT 'Booked',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (equipment_id) REFERENCES equipment(equipment_id) ON DELETE SET NULL,
  FOREIGN KEY (renter_id) REFERENCES farmers(farmer_id) ON DELETE SET NULL
);

-- payments table
CREATE TABLE IF NOT EXISTS payments (
  payment_id INT AUTO_INCREMENT PRIMARY KEY,
  rental_id INT,
  amount DECIMAL(12,2),
  payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  payment_mode VARCHAR(50),
  FOREIGN KEY (rental_id) REFERENCES rentals(rental_id) ON DELETE CASCADE
);

-- feedback (optional)
CREATE TABLE IF NOT EXISTS feedback (
  feedback_id INT AUTO_INCREMENT PRIMARY KEY,
  rental_id INT,
  farmer_id INT,
  rating TINYINT,
  comments TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- seed farmers (based on your screenshot)
INSERT INTO farmers (farmer_id, full_name, phone, location) VALUES
(1,'Test Farmer','9999999999','TestTown'),
(2,'Ramesh Patil','9876543210','Pune'),
(3,'Sunita Deshmukh','9823456789','Nashik'),
(4,'Ajay Pawar','9811122233','Nagpur'),
(5,'Priya Jadhav','9898989898','Kolhapur');

-- seed equipment (matching screenshot)
INSERT INTO equipment (equipment_id, farmer_id, name, description, condition_status, price_per_day, available, created_at) VALUES
(1,1,'Tractor Mahindra 475','75 HP tractor suitable for ploughing and hauling','Good',1500.00,1,'2025-10-31 10:41:41'),
(2,1,'Rotavator','Used for soil preparation','Excellent',800.00,1,'2025-10-31 10:41:41'),
(3,2,'Harvester','Crops harvester machine','Good',2000.00,1,'2025-10-31 10:41:41'),
(4,3,'Sprayer Machine','Pesticide spraying equipment','Average',500.00,1,'2025-10-31 10:41:41');

-- seed rentals
INSERT INTO rentals (rental_id, equipment_id, renter_id, start_date, end_date, total_cost, status, created_at) VALUES
(1,1,2,'2025-10-01','2025-10-03',4500.00,'Completed','2025-10-31 10:41:56'),
(2,2,1,'2025-10-05','2025-10-07',1600.00,'Completed','2025-10-31 10:41:56'),
(3,3,1,'2025-10-10','2025-10-12',6000.00,'Booked','2025-10-31 10:41:56');

-- seed payments
INSERT INTO payments (payment_id, rental_id, amount, payment_date, payment_mode) VALUES
(1,1,4500.00,'2025-10-31 10:43:11','UPI'),
(2,2,1600.00,'2025-10-31 10:43:11','Cash'),
(3,3,3000.00,'2025-10-31 10:43:11','Online Transfer');

-- indexes
CREATE INDEX idx_equipment_name ON equipment(name);
CREATE INDEX idx_rentals_equipment ON rentals(equipment_id);


-- add email + password_hash if not present
ALTER TABLE farmers
  ADD COLUMN IF NOT EXISTS email VARCHAR(150) UNIQUE AFTER full_name,
  ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255) NULL AFTER email; 