package com.nikhil.booking.controller;

import com.nikhil.booking.dto.AuthResponse;
import com.nikhil.booking.dto.LoginRequest;
import com.nikhil.booking.dto.RegisterRequest;
import com.nikhil.booking.model.CustomerAccount;
import com.nikhil.booking.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*", allowedHeaders = "*")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @GetMapping("/me")
    public AuthResponse.AccountSummary me(
        @RequestHeader(value = "Authorization", required = false) String authorization
    ) {
        CustomerAccount account = authService.requireUser(authorization);
        return AuthResponse.AccountSummary.from(account);
    }
}
