package com.nikhil.booking.repository;

import com.nikhil.booking.model.RestaurantTable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDate;
import java.util.List;

public interface RestaurantTableRepository extends JpaRepository<RestaurantTable, Long> {

    List<RestaurantTable> findAllByOrderByTableNumberAsc();

    @Query("""
        SELECT t FROM RestaurantTable t
        WHERE t.capacity >= :partySize
          AND t.id NOT IN (
              SELECT b.table.id FROM Booking b
              WHERE b.bookingDate = :bookingDate
                AND b.timeSlot = :timeSlot
          )
        ORDER BY t.capacity ASC, t.tableNumber ASC
        """)
    List<RestaurantTable> findAvailableTables(
        @Param("bookingDate") LocalDate bookingDate,
        @Param("timeSlot") String timeSlot,
        @Param("partySize") Integer partySize
    );
}
