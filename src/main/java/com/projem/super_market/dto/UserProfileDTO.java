package com.projem.super_market.dto;

public class UserProfileDTO {
    private Long id;
    private String username;
    private String email;
    private String role;

    public UserProfileDTO(Long id, String username, String email, String role) {
        this.id = id;
        this.username = username;
        this.email = email;
        this.role = role;
    }

    public Long getId() { return id; }
    public String getUsername() { return username; }
    public String getEmail() { return email; }
    public String getRole() { return role; }
}
