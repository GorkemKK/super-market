package com.projem.super_market.controller;

import java.security.Principal;
import java.util.NoSuchElementException;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.projem.super_market.dto.UserProfileDTO;
import com.projem.super_market.model.User;
import com.projem.super_market.service.UserService;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/profile")
    public ResponseEntity<UserProfileDTO> getCurrentUserProfile(Principal principal) {
        User user = userService.findByEmail(principal.getName())
                .orElseThrow(() -> new NoSuchElementException("Kullanıcı bulunamadı"));
        return ResponseEntity.ok(new UserProfileDTO(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getRole()
        ));
    }
}
