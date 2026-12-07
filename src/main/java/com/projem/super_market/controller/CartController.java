package com.projem.super_market.controller;

import java.security.Principal;
import java.util.List;
import java.util.NoSuchElementException;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.projem.super_market.dto.AddToCartRequest;
import com.projem.super_market.dto.CartItemDTO;
import com.projem.super_market.dto.UpdateCartItemDTO;
import com.projem.super_market.model.User;
import com.projem.super_market.service.CartService;
import com.projem.super_market.service.UserService;

@RestController
@RequestMapping("/api/cart")
public class CartController {

    private final CartService cartService;
    private final UserService userService;

    public CartController(CartService cartService, UserService userService) {
        this.cartService = cartService;
        this.userService = userService;
    }

    private User getAuthenticatedUser(Principal principal) {
        return userService.findByEmail(principal.getName())
                .orElseThrow(() -> new NoSuchElementException("Kullanıcı bulunamadı: " + principal.getName()));
    }

    @GetMapping
    public ResponseEntity<List<CartItemDTO>> getCartItems(Principal principal) {
        User user = getAuthenticatedUser(principal);
        List<CartItemDTO> cartItems = cartService.getCartItems(user.getId());
        return ResponseEntity.ok(cartItems);
    }

    @PostMapping("/add")
    public ResponseEntity<CartItemDTO> addProductToCart(@RequestBody AddToCartRequest request, Principal principal) {
        User user = getAuthenticatedUser(principal);
        CartItemDTO cartItem = cartService.addProductToCart(user.getId(), request.getProductId(), request.getQuantity());
        return ResponseEntity.ok(cartItem);
    }

    @PostMapping("/update")
    public ResponseEntity<CartItemDTO> updateCartItem(@RequestBody UpdateCartItemDTO request, Principal principal) {
        User user = getAuthenticatedUser(principal);
        CartItemDTO updatedItem = cartService.updateItemQuantity(user.getId(), request.getProductId(), request.getQuantity());
        if (updatedItem == null) {
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.ok(updatedItem);
    }

    @DeleteMapping("/remove/{productId}")
    public ResponseEntity<Void> removeCartItem(@PathVariable Long productId, Principal principal) {
        User user = getAuthenticatedUser(principal);
        cartService.removeItemFromCart(user.getId(), productId);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }
}
