package com.nikhil.booking;

import com.nikhil.booking.model.RestaurantTable;
import com.nikhil.booking.repository.BookingRepository;
import com.nikhil.booking.repository.CustomerAccountRepository;
import com.nikhil.booking.repository.RestaurantTableRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.time.LocalDate;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
class BookingApiIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private BookingRepository bookingRepository;

    @Autowired
    private CustomerAccountRepository accountRepository;

    @Autowired
    private RestaurantTableRepository tableRepository;

    private MockMvc mockMvc;
    private Long twoSeatTableId;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
        bookingRepository.deleteAll();
        accountRepository.deleteAll();
        RestaurantTable smallTable = tableRepository.findAllByOrderByTableNumberAsc()
            .stream()
            .filter(t -> t.getCapacity() == 2)
            .findFirst()
            .orElseThrow();
        twoSeatTableId = smallTable.getId();
    }

    @Test
    void shouldSeedTablesAndListThem() throws Exception {
        mockMvc.perform(get("/api/tables"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(6)));
    }

    @Test
    void shouldCreateBookingAndPreventDoubleBookingAndAllowRebookingAfterCancel() throws Exception {
        String date = LocalDate.now().plusDays(1).toString();
        String payload = """
            {
              "tableId": %d,
              "customerName": "Nikhil Kumar",
              "customerEmail": "nikhil@example.com",
              "customerPhone": "9109451421",
              "partySize": 2,
              "bookingDate": "%s",
              "timeSlot": "20:00",
              "occasion": "anniversary",
              "notes": "Window seat please"
            }
            """.formatted(twoSeatTableId, date);

        // 1. Create booking -> 201 Created
        String responseJson = mockMvc.perform(post("/api/bookings")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.customerName").value("Nikhil Kumar"))
            .andExpect(jsonPath("$.tableId").value(twoSeatTableId))
            .andExpect(jsonPath("$.occasion").value("anniversary"))
            .andReturn()
            .getResponse()
            .getContentAsString();

        // Extract created ID
        Long bookingId = Long.parseLong(
            responseJson.replaceAll(".*\"id\":(\\d+).*", "$1")
        );

        // 2. Duplicate booking for same table + date + slot -> 409 Conflict
        mockMvc.perform(post("/api/bookings")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.status").value(409));

        // 3. Available tables should exclude the booked table
        mockMvc.perform(get("/api/tables/available")
                .param("date", date)
                .param("timeSlot", "20:00")
                .param("partySize", "2"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].id", not(hasItem(twoSeatTableId.intValue()))));

        // 4. Cancel booking -> 204 No Content
        mockMvc.perform(delete("/api/bookings/{id}", bookingId))
            .andExpect(status().isNoContent());

        // 5. Same slot can now be booked again -> 201 Created
        mockMvc.perform(post("/api/bookings")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isCreated());
    }

    @Test
    void shouldRejectInvalidPayloadAndOversizedParty() throws Exception {
        String date = LocalDate.now().plusDays(1).toString();

        // Invalid email and blank name -> 400 Bad Request with fieldErrors
        String invalidPayload = """
            {
              "tableId": %d,
              "customerName": "",
              "customerEmail": "not-an-email",
              "customerPhone": "123",
              "partySize": 2,
              "bookingDate": "%s",
              "timeSlot": "99:99"
            }
            """.formatted(twoSeatTableId, date);

        mockMvc.perform(post("/api/bookings")
                .contentType(MediaType.APPLICATION_JSON)
                .content(invalidPayload))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.fieldErrors.customerName").exists())
            .andExpect(jsonPath("$.fieldErrors.customerEmail").exists());

        // Party size 6 for 2-seat table -> 400 Bad Request
        String oversizedPayload = """
            {
              "tableId": %d,
              "customerName": "Nikhil Kumar",
              "customerEmail": "nikhil@example.com",
              "customerPhone": "9109451421",
              "partySize": 6,
              "bookingDate": "%s",
              "timeSlot": "19:00"
            }
            """.formatted(twoSeatTableId, date);

        mockMvc.perform(post("/api/bookings")
                .contentType(MediaType.APPLICATION_JSON)
                .content(oversizedPayload))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message", containsString("exceeds")));
    }

    @Test
    void shouldKeepAccountReservationsStrictlyPrivatePerUser() throws Exception {
        String date = LocalDate.now().plusDays(2).toString();

        // 1. Public list is removed and unauthenticated /api/my/bookings is rejected
        mockMvc.perform(get("/api/bookings"))
            .andExpect(status().is4xxClientError());
        mockMvc.perform(get("/api/my/bookings"))
            .andExpect(status().isUnauthorized());

        // 2. Register User A
        String regA = """
            {
              "fullName": "Aria Chen",
              "email": "aria@example.com",
              "phone": "2125550101",
              "password": "password123"
            }
            """;
        String resA = mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(regA))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.token").exists())
            .andReturn().getResponse().getContentAsString();
        String tokenA = resA.replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");

        // 3. Register User B
        String regB = """
            {
              "fullName": "Marco Renaldi",
              "email": "marco@example.com",
              "phone": "2125550102",
              "password": "password456"
            }
            """;
        String resB = mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(regB))
            .andExpect(status().isCreated())
            .andReturn().getResponse().getContentAsString();
        String tokenB = resB.replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");

        // 4. User A creates a reservation with her token
        String bookingPayloadA = """
            {
              "tableId": %d,
              "customerName": "Aria Chen",
              "customerEmail": "aria@example.com",
              "customerPhone": "2125550101",
              "partySize": 2,
              "bookingDate": "%s",
              "timeSlot": "19:30",
              "occasion": "date",
              "notes": "Corner seat"
            }
            """.formatted(twoSeatTableId, date);
        String createdJson = mockMvc.perform(post("/api/bookings")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(bookingPayloadA))
            .andExpect(status().isCreated())
            .andReturn().getResponse().getContentAsString();
        Long bookingAId = Long.parseLong(createdJson.replaceAll(".*\"id\":(\\d+).*", "$1"));

        // 5. User A sees her booking; User B sees empty list and cannot cancel User A's booking
        mockMvc.perform(get("/api/my/bookings")
                .header("Authorization", "Bearer " + tokenA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].id").value(bookingAId));

        mockMvc.perform(get("/api/my/bookings")
                .header("Authorization", "Bearer " + tokenB))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(0)));

        mockMvc.perform(delete("/api/bookings/{id}", bookingAId)
                .header("Authorization", "Bearer " + tokenB))
            .andExpect(status().isForbidden());

        // 6. User A can cancel her own booking
        mockMvc.perform(delete("/api/bookings/{id}", bookingAId)
                .header("Authorization", "Bearer " + tokenA))
            .andExpect(status().isNoContent());
    }
}
