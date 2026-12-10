package com.nikhil.booking.dto;

import com.nikhil.booking.model.CustomerAccount;

public record AuthResponse(
    String token,
    AccountSummary user
) {
    public record AccountSummary(
        Long id,
        String fullName,
        String email,
        String phone
    ) {
        public static AccountSummary from(CustomerAccount account) {
            return new AccountSummary(
                account.getId(),
                account.getFullName(),
                account.getEmail(),
                account.getPhone()
            );
        }
    }
}
