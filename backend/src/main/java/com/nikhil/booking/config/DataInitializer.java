package com.nikhil.booking.config;

import com.nikhil.booking.model.RestaurantTable;
import com.nikhil.booking.repository.RestaurantTableRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

/**
 * Seeds sample restaurant tables on initial startup when the table list is empty.
 */
@Configuration
public class DataInitializer {

    @Bean
    CommandLineRunner seedTables(RestaurantTableRepository tableRepository) {
        return args -> {
            if (tableRepository.count() == 0) {
                tableRepository.saveAll(List.of(
                    new RestaurantTable(1, 2, "Window"),
                    new RestaurantTable(2, 2, "Patio"),
                    new RestaurantTable(3, 4, "Main Hall"),
                    new RestaurantTable(4, 4, "Window"),
                    new RestaurantTable(5, 6, "Main Hall"),
                    new RestaurantTable(6, 8, "Private Lounge")
                ));
            }
        };
    }
}
