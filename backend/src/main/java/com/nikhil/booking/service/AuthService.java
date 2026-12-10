package com.nikhil.booking.service;

import com.nikhil.booking.dto.AuthResponse;
import com.nikhil.booking.dto.LoginRequest;
import com.nikhil.booking.dto.RegisterRequest;
import com.nikhil.booking.exception.BookingConflictException;
import com.nikhil.booking.exception.UnauthorizedException;
import com.nikhil.booking.model.CustomerAccount;
import com.nikhil.booking.repository.CustomerAccountRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Locale;

/**
 * Handles optional customer account registration, PBKDF2 password verification,
 * and stateless HMAC-SHA256 Bearer tokens for private reservation access.
 */
@Service
public class AuthService {

    private static final int PBKDF2_ITERATIONS = 65536;
    private static final int KEY_LENGTH_BITS = 256;
    private static final long TOKEN_TTL_SECONDS = 7 * 24 * 3600L; // 7 days

    private final CustomerAccountRepository accountRepository;
    private final SecureRandom secureRandom = new SecureRandom();
    private final byte[] hmacSecret;

    public AuthService(
        CustomerAccountRepository accountRepository,
        @Value("${app.auth.secret:}") String configuredSecret
    ) {
        this.accountRepository = accountRepository;
        if (configuredSecret != null && !configuredSecret.isBlank()) {
            this.hmacSecret = configuredSecret.getBytes(StandardCharsets.UTF_8);
        } else {
            byte[] randomKey = new byte[32];
            this.secureRandom.nextBytes(randomKey);
            this.hmacSecret = randomKey;
        }
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase(Locale.ROOT);
        if (accountRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new BookingConflictException("An account already exists with this email address.");
        }

        CustomerAccount account = new CustomerAccount();
        account.setFullName(req.fullName().trim());
        account.setEmail(normalizedEmail);
        account.setPhone(req.phone().trim());
        account.setPasswordHash(hashPassword(req.password()));

        CustomerAccount saved = accountRepository.saveAndFlush(account);
        return new AuthResponse(issueToken(saved), AuthResponse.AccountSummary.from(saved));
    }

    public AuthResponse login(LoginRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase(Locale.ROOT);
        CustomerAccount account = accountRepository.findByEmailIgnoreCase(normalizedEmail)
            .orElseThrow(() -> new UnauthorizedException("Invalid email or password."));

        if (!verifyPassword(req.password(), account.getPasswordHash())) {
            throw new UnauthorizedException("Invalid email or password.");
        }

        return new AuthResponse(issueToken(account), AuthResponse.AccountSummary.from(account));
    }

    public CustomerAccount requireUser(String authHeader) {
        CustomerAccount account = resolveOptionalUser(authHeader);
        if (account == null) {
            throw new UnauthorizedException("Please sign in to access your reservations.");
        }
        return account;
    }

    public CustomerAccount resolveOptionalUser(String authHeader) {
        if (authHeader == null || authHeader.isBlank()) {
            return null;
        }
        if (!authHeader.startsWith("Bearer ")) {
            throw new UnauthorizedException("Invalid authorization header format.");
        }
        String token = authHeader.substring(7).trim();
        if (token.isEmpty()) {
            return null;
        }

        String[] parts = token.split("\\.");
        if (parts.length != 2) {
            throw new UnauthorizedException("Session token is invalid or malformed.");
        }

        byte[] expectedSig = sign(parts[0]);
        byte[] actualSig;
        try {
            actualSig = Base64.getUrlDecoder().decode(parts[1]);
        } catch (IllegalArgumentException ex) {
            throw new UnauthorizedException("Session token is malformed.");
        }

        if (!MessageDigest.isEqual(expectedSig, actualSig)) {
            throw new UnauthorizedException("Session signature is invalid. Please sign in again.");
        }

        String payload;
        try {
            payload = new String(Base64.getUrlDecoder().decode(parts[0]), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException ex) {
            throw new UnauthorizedException("Session payload is invalid.");
        }

        String[] fields = payload.split(":");
        if (fields.length != 2) {
            throw new UnauthorizedException("Session payload is malformed.");
        }

        long accountId;
        long expiresAt;
        try {
            accountId = Long.parseLong(fields[0]);
            expiresAt = Long.parseLong(fields[1]);
        } catch (NumberFormatException ex) {
            throw new UnauthorizedException("Session claims are invalid.");
        }

        if (Instant.now().getEpochSecond() > expiresAt) {
            throw new UnauthorizedException("Your session has expired. Please sign in again.");
        }

        return accountRepository.findById(accountId)
            .orElseThrow(() -> new UnauthorizedException("Account no longer exists. Please sign in again."));
    }

    private String issueToken(CustomerAccount account) {
        long expiresAt = Instant.now().getEpochSecond() + TOKEN_TTL_SECONDS;
        String rawPayload = account.getId() + ":" + expiresAt;
        String encodedPayload = Base64.getUrlEncoder().withoutPadding()
            .encodeToString(rawPayload.getBytes(StandardCharsets.UTF_8));
        String encodedSig = Base64.getUrlEncoder().withoutPadding()
            .encodeToString(sign(encodedPayload));
        return encodedPayload + "." + encodedSig;
    }

    private byte[] sign(String payload) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(hmacSecret, "HmacSHA256"));
            return mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Unable to compute HMAC signature", ex);
        }
    }

    private String hashPassword(String rawPassword) {
        byte[] salt = new byte[16];
        secureRandom.nextBytes(salt);
        byte[] hash = pbkdf2(rawPassword.toCharArray(), salt);
        Base64.Encoder enc = Base64.getEncoder();
        return enc.encodeToString(salt) + ":" + enc.encodeToString(hash);
    }

    private boolean verifyPassword(String rawPassword, String storedHash) {
        String[] parts = storedHash.split(":");
        if (parts.length != 2) return false;
        try {
            byte[] salt = Base64.getDecoder().decode(parts[0]);
            byte[] expected = Base64.getDecoder().decode(parts[1]);
            byte[] actual = pbkdf2(rawPassword.toCharArray(), salt);
            return MessageDigest.isEqual(expected, actual);
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private byte[] pbkdf2(char[] password, byte[] salt) {
        try {
            PBEKeySpec spec = new PBEKeySpec(password, salt, PBKDF2_ITERATIONS, KEY_LENGTH_BITS);
            SecretKeyFactory skf = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256");
            return skf.generateSecret(spec).getEncoded();
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Password hashing unavailable", ex);
        }
    }
}
