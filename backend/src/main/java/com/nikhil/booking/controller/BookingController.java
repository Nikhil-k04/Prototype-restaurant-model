package com.nikhil.booking.controller;

import com.nikhil.booking.dto.BookingRequest;
import com.nikhil.booking.dto.BookingResponse;
import com.nikhil.booking.model.CustomerAccount;
import com.nikhil.booking.model.RestaurantTable;
import com.nikhil.booking.service.AuthService;
import com.nikhil.booking.service.BookingService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*", allowedHeaders = "*")
public class BookingController {

    private final BookingService bookingService;
    private final AuthService authService;

    public BookingController(BookingService bookingService, AuthService authService) {
        this.bookingService = bookingService;
        this.authService = authService;
    }

    @GetMapping("/tables")
    public List<RestaurantTable> getAllTables() {
        return bookingService.getAllTables();
    }

    @GetMapping("/tables/available")
    public List<RestaurantTable> getAvailableTables(
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
        @RequestParam String timeSlot,
        @RequestParam(defaultValue = "2") int partySize
    ) {
        return bookingService.getAvailableTables(date, timeSlot, partySize);
    }

    @PostMapping("/bookings")
    public ResponseEntity<BookingResponse> createBooking(
        @Valid @RequestBody BookingRequest request,
        @RequestHeader(value = "Authorization", required = false) String authorization
    ) {
        CustomerAccount account = authService.resolveOptionalUser(authorization);
        BookingResponse created = bookingService.createBooking(request, account);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/my/bookings")
    public List<BookingResponse> getMyBookings(
        @RequestHeader(value = "Authorization", required = false) String authorization
    ) {
        CustomerAccount account = authService.requireUser(authorization);
        return bookingService.getMyBookings(account.getId());
    }

    @DeleteMapping("/bookings/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancelBooking(
        @PathVariable Long id,
        @RequestHeader(value = "Authorization", required = false) String authorization
    ) {
        CustomerAccount account = authService.resolveOptionalUser(authorization);
        bookingService.cancelBooking(id, account);
    }
}
