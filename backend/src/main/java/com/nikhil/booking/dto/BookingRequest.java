package com.nikhil.booking.dto;

import jakarta.validation.constraints.*;
import java.time.LocalDate;

public record BookingRequest(
    @NotNull(message = "tableId is required")
    Long tableId,

    @NotBlank(message = "customerName is required")
    @Size(min = 2, max = 100, message = "customerName must be between 2 and 100 characters")
    String customerName,

    @NotBlank(message = "customerEmail is required")
    @Email(message = "customerEmail must be a valid email address")
    String customerEmail,

    @NotBlank(message = "customerPhone is required")
    @Pattern(regexp = "^[0-9+\\-\\s]{8,15}$", message = "customerPhone must be 8 to 15 digits")
    String customerPhone,

    @NotNull(message = "partySize is required")
    @Min(value = 1, message = "partySize must be at least 1")
    @Max(value = 20, message = "partySize cannot exceed 20")
    Integer partySize,

    @NotNull(message = "bookingDate is required")
    @FutureOrPresent(message = "bookingDate cannot be in the past")
    LocalDate bookingDate,

    @NotBlank(message = "timeSlot is required")
    @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "timeSlot must be in HH:mm format (e.g., 19:30)")
    String timeSlot,

    @Size(max = 50, message = "occasion must be under 50 characters")
    String occasion,

    @Size(max = 300, message = "notes must be under 300 characters")
    String notes
) {}
