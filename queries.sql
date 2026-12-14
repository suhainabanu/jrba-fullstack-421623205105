-- Q1: List all active courts by price, highest first.
SELECT id, name, sport, price_per_hour
FROM courts
WHERE is_active = 1
ORDER BY price_per_hour DESC, id ASC;

-- Q2: Show booked reservations on 12 December 2026.
SELECT b.id AS booking_id, c.name AS court_name,
       u.name AS customer_name, b.start_hour, b.hours
FROM bookings b
JOIN courts c ON b.court_id = c.id
JOIN users u ON b.user_id = u.id
WHERE b.play_date = '2026-12-12'
  AND b.status = 'booked'
ORDER BY c.id, b.start_hour;

-- Q3: Show booking count and total amount for every active court.
SELECT c.id, c.name,
       COUNT(b.id) AS booking_count,
       COALESCE(SUM(b.amount), 0) AS total_amount
FROM courts c
LEFT JOIN bookings b
  ON c.id = b.court_id AND b.status = 'booked'
WHERE c.is_active = 1
GROUP BY c.id, c.name
ORDER BY c.id;

-- Q4: Show each customer's booked reservation count and spending.
SELECT u.id, u.name,
       COUNT(b.id) AS booking_count,
       COALESCE(SUM(b.amount), 0) AS total_spent
FROM users u
LEFT JOIN bookings b
  ON u.id = b.user_id AND b.status = 'booked'
WHERE u.role = 'customer'
GROUP BY u.id, u.name
ORDER BY total_spent DESC, u.id;

-- Q5: Find bookings overlapping 19:00 to 21:00 on court 1.
SELECT id, user_id, court_id, start_hour, hours, status
FROM bookings
WHERE court_id = 1
  AND play_date = '2026-12-12'
  AND status = 'booked'
  AND start_hour < 21
  AND start_hour + hours > 19;
