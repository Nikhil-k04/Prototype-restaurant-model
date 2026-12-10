# Restaurant Booking REST API (Java + Spring Boot)

A beginner-friendly, production-structured REST API built with **Java 25, Spring Boot, Spring Data JPA, Bean Validation, and H2/MySQL**. Designed to back the **Restaurant Booking System** frontend and demonstrate backend engineering fundamentals in technical interviews.

## Features
- **3-Layer Architecture:** `BookingController` → `BookingService` → `BookingRepository` / `RestaurantTableRepository`
- **DTOs & Validation:** Uses Java `record` DTOs (`BookingRequest`, `BookingResponse`) with Jakarta Bean Validation (`@NotBlank`, `@Email`, `@Pattern`, `@FutureOrPresent`)
- **Double-Booking Prevention:** Prevents concurrent double-bookings with `@Transactional` checks plus a database `UNIQUE` constraint on `(table_id, booking_date, time_slot)`, returning `HTTP 409 Conflict`
- **Global Exception Handling:** Clean JSON errors via `@RestControllerAdvice` (`400`, `404`, `409`)
- **Zero-Setup Local Run + MySQL Ready:** Uses an embedded H2 database in MySQL mode out of the box, with `application-mysql.properties` included for MySQL

## Run Locally (100% Free)
In PowerShell inside this folder:
```powershell
.\mvnw.cmd spring-boot:run
```
Then open:
- **Live Demo UI:** `http://localhost:8080`
- **H2 SQL Console:** `http://localhost:8080/h2-console` (JDBC URL: `jdbc:h2:file:./data/bookingdb`, user: `sa`, password: empty)

### Switching to MySQL
When you install MySQL locally (or use a free cloud MySQL like **Aiven** or **TiDB Cloud**), run:
```powershell
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=mysql"
```

## REST Endpoints
| Method | Endpoint | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tables` | List all restaurant tables | `200` |
| `GET` | `/api/tables/available?date=2026-12-10&timeSlot=20:00&partySize=2` | Find available tables for a slot | `200`, `400` |
| `POST` | `/api/bookings` | Create a new table reservation | `201`, `400`, `404`, `409` |
| `GET` | `/api/bookings` | List all bookings (optional `?date=YYYY-MM-DD`) | `200` |
| `GET` | `/api/bookings/{id}` | Get booking by ID | `200`, `404` |
| `DELETE` | `/api/bookings/{id}` | Cancel/delete a booking | `204`, `404` |

### Sample `POST /api/bookings` JSON (for Postman)
```json
{
  "tableId": 1,
  "customerName": "Nikhil Kumar",
  "customerEmail": "nikhil@example.com",
  "customerPhone": "9109451421",
  "partySize": 2,
  "bookingDate": "2026-12-20",
  "timeSlot": "20:00"
}
```
