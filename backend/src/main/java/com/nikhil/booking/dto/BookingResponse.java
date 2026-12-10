package com.nikhil.booking.dto;

import com.nikhil.booking.model.Booking;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record BookingResponse(
    Long id,
    Long tableId,
    Integer tableNumber,
    String tableLocation,
    Integer tableCapacity,
    String customerName,
    String customerEmail,
    String customerPhone,
    Integer partySize,
    LocalDate bookingDate,
    String timeSlot,
    String occasion,
    String notes,
    LocalDateTime createdAt
) {
    public static BookingResponse fromEntity(Booking b) {
        return new BookingResponse(
            b.getId(),
            b.getTable().getId(),
            b.getTable().getTableNumber(),
            b.getTable().getLocation(),
            b.getTable().getCapacity(),
            b.getCustomerName(),
            b.getCustomerEmail(),
            b.getCustomerPhone(),
            b.getPartySize(),
            b.getBookingDate(),
            b.getTimeSlot(),
            b.getOccasion(),
            b.getNotes(),
            b.getCreatedAt()
        );
    }
}
