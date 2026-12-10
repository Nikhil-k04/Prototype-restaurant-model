package com.nikhil.booking.repository;

import com.nikhil.booking.model.CustomerAccount;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CustomerAccountRepository extends JpaRepository<CustomerAccount, Long> {
    boolean existsByEmailIgnoreCase(String email);
    Optional<CustomerAccount> findByEmailIgnoreCase(String email);
}
