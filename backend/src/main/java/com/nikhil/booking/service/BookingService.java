package com.nikhil.booking.service;

import com.nikhil.booking.dto.BookingRequest;
import com.nikhil.booking.dto.BookingResponse;
import com.nikhil.booking.exception.BadRequestException;
import com.nikhil.booking.exception.BookingConflictException;
import com.nikhil.booking.exception.ForbiddenException;
import com.nikhil.booking.exception.ResourceNotFoundException;
import com.nikhil.booking.exception.UnauthorizedException;
import com.nikhil.booking.model.Booking;
import com.nikhil.booking.model.CustomerAccount;
import com.nikhil.booking.model.RestaurantTable;
import com.nikhil.booking.repository.BookingRepository;
import com.nikhil.booking.repository.RestaurantTableRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

/**
 * Core business logic for querying table availability and managing bookings.
 */
@Service
public class BookingService {

    private final RestaurantTableRepository tableRepository;
    private final BookingRepository bookingRepository;

    public BookingService(RestaurantTableRepository tableRepository, BookingRepository bookingRepository) {
        this.tableRepository = tableRepository;
        this.bookingRepository = bookingRepository;
    }

    public List<RestaurantTable> getAllTables() {
        return tableRepository.findAllByOrderByTableNumberAsc();
    }

    public List<RestaurantTable> getAvailableTables(LocalDate date, String timeSlot, int partySize) {
        if (partySize < 1) {
            throw new BadRequestException("partySize must be at least 1");
        }
        return tableRepository.findAvailableTables(date, timeSlot, partySize);
    }

    @Transactional
    public BookingResponse createBooking(BookingRequest req, CustomerAccount account) {
        RestaurantTable table = tableRepository.findById(req.tableId())
            .orElseThrow(() -> new ResourceNotFoundException("Table not found with id: " + req.tableId()));

        if (req.partySize() > table.getCapacity()) {
            throw new BadRequestException(
                "Party size (" + req.partySize() + ") exceeds Table #" + table.getTableNumber()
                    + " capacity (" + table.getCapacity() + ")."
            );
        }

        if (bookingRepository.existsByTableIdAndBookingDateAndTimeSlot(
                table.getId(), req.bookingDate(), req.timeSlot())) {
            throw new BookingConflictException(
                "Table #" + table.getTableNumber() + " is already booked on "
                    + req.bookingDate() + " at " + req.timeSlot() + "."
            );
        }

        Booking booking = new Booking();
        booking.setTable(table);
        booking.setAccountId(account != null ? account.getId() : null);
        booking.setCustomerName(req.customerName().trim());
        booking.setCustomerEmail(req.customerEmail().trim());
        booking.setCustomerPhone(req.customerPhone().trim());
        booking.setPartySize(req.partySize());
        booking.setBookingDate(req.bookingDate());
        booking.setTimeSlot(req.timeSlot());
        booking.setOccasion(req.occasion() != null ? req.occasion().trim() : null);
        booking.setNotes(req.notes() != null ? req.notes().trim() : null);

        Booking saved = bookingRepository.saveAndFlush(booking);
        return BookingResponse.fromEntity(saved);
    }

    public List<BookingResponse> getMyBookings(Long accountId) {
        return bookingRepository.findByAccountIdOrderByBookingDateAscTimeSlotAsc(accountId)
            .stream()
            .map(BookingResponse::fromEntity)
            .toList();
    }

    @Transactional
    public void cancelBooking(Long id, CustomerAccount account) {
        Booking booking = bookingRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Booking not found with id: " + id));
        if (booking.getAccountId() != null) {
            if (account == null) {
                throw new UnauthorizedException("Please sign in to cancel your reservation.");
            }
            if (!booking.getAccountId().equals(account.getId())) {
                throw new ForbiddenException("You can only cancel your own reservations.");
            }
        }
        bookingRepository.deleteById(id);
    }
}
