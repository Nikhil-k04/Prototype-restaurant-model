package com.nikhil.booking.repository;

import com.nikhil.booking.model.Booking;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    boolean existsByTableIdAndBookingDateAndTimeSlot(Long tableId, LocalDate bookingDate, String timeSlot);

    List<Booking> findByAccountIdOrderByBookingDateAscTimeSlotAsc(Long accountId);

    List<Booking> findByBookingDateOrderByTimeSlotAsc(LocalDate bookingDate);

    List<Booking> findAllByOrderByBookingDateAscTimeSlotAsc();
}
